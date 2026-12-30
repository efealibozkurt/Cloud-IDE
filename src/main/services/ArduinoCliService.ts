import { ChildProcess, execFile, spawn } from 'child_process'
import { stm32Mi, stm32ProfilFqbn } from '@shared/stm32'
import { UYGULAMA_DEMOLARI } from '@shared/demolar'
import { existsSync, type Dirent } from 'fs'
import { access, copyFile, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { basename, join } from 'path'
import {
  ArduinoCliStatus,
  BoardOption,
  CompileResult,
  DetectedPort,
  ExampleGroup,
  ExampleItem,
  LibraryInfo,
  LibrarySearchResult,
  BoardConfigOption,
  LibrarySuggestionResult,
  LibraryUpdateInfo,
  PlatformSearchResult,
  PlatformSummary,
  KartTanimaSonucu,
  SimulasyonDerlemeSonucu,
  UploadResult,
  Stm32Yedek
} from '@shared/types'
import { imzadanKart } from '@shared/kartImza'
import { kartKimligiOku, psramGuvenliFqbn } from './kartKimligi'
import type { PinKimlikBilgisi } from '@shared/pinCheck'
import { kartTestiKodu } from '@shared/kartTesti'
import { derlemeOzellikleri, dosyaSistemiBolumu } from '@shared/dosyaSistemi'
import { addr2lineCiktisi, cokmeAdresleri, derlemeAraclari, type CokmeCozumu } from '@shared/cokme'
import { resolveArduinoCliPath } from '../utils/cliPath'
import { seriIzinIpucu } from '../utils/seriPortIzni'
import { ArduinoCliOrtami, arduinoCliOrtamiHazirla } from '../utils/arduinoCliConfig'
import { baslikEksikligiDeseniMi, tumToolchainBaslikYollariniOnar } from '../utils/toolchainHeaderFix'
import { SettingsService } from './SettingsService'
import { GCC_HATA_DESENI, boyutuAyikla, stderrdenHatalariCikar } from './compileInfo'
import { BILINEN_BASLIKLAR, KART_PAKETI_BASLIKLARI } from './headerLibraries'

function execFileBekle(dosya: string, args: string[], timeoutMs: number): Promise<{ stdout: string; stderr: string }> {
  return new Promise((cozum, red) => {
    execFile(dosya, args, { timeout: timeoutMs, windowsHide: true }, (hata, stdout, stderr) => {
      if (hata) red(hata)
      else cozum({ stdout: String(stdout), stderr: String(stderr) })
    })
  })
}

/** Kullanıcı bir işlemi iptal ettiğinde fırlatılan özel hata türü */
export class OperationCancelledError extends Error {
  constructor(operationId: string) {
    super(`İşlem iptal edildi: ${operationId}`)
    this.name = 'OperationCancelledError'
  }
}

/** Bir metnin ilk (boş olmayan) satırını döner; kısa hata özeti çıkarmak için kullanılır */
function ilkSatir(metin: string): string {
  return (
    metin
      .trim()
      .split(/\r?\n/)
      .find((satir) => satir.trim().length > 0)
      ?.trim() ?? ''
  )
}

/**
 * Sürüm dizelerini ("1.8.8", "2.0.0-alpha" gibi) sayısal parça parça
 * karşılaştırır. Object anahtarlarının doğal string sıralaması
 * "1.10.0" değerini "1.9.0"dan önce koyacağı için düz string sort
 * kullanılamaz.
 */
function surumKarsilastir(a: string, b: string): number {
  const pa = a.split(/[.-]/).map((p) => parseInt(p, 10))
  const pb = b.split(/[.-]/).map((p) => parseInt(p, 10))
  const uzunluk = Math.max(pa.length, pb.length)
  for (let i = 0; i < uzunluk; i++) {
    const x = pa[i]
    const y = pb[i]
    if (Number.isNaN(x) || Number.isNaN(y)) continue
    if (x !== y) return x - y
  }
  return 0
}

/** Terminal renklendirme kodları (arduino-cli'nin "Used library/platform" tablosunda kullanılır) */
const ANSI_KODU_DESENI = /\x1b\[[0-9;]*m/g

/** Bir metindeki tüm ANSI renk kodlarını temizler (düz metin panelinde anlamsız kaçış dizileri kalmasın) */
function ansiTemizle(metin: string): string {
  return metin.replace(ANSI_KODU_DESENI, '')
}

/** STM32 yedek dosya adı için yerel zaman damgası: YYYYMMDD-HHMMSS */
function yedekZamanDamgasi(t: Date = new Date()): string {
  const iki = (n: number): string => String(n).padStart(2, '0')
  return `${t.getFullYear()}${iki(t.getMonth() + 1)}${iki(t.getDate())}-${iki(t.getHours())}${iki(t.getMinutes())}${iki(t.getSeconds())}`
}

const STM32_YEDEK_ADI_DESENI = /^stm32[a-z0-9]+-yedek-\d{8}-\d{6}(?:-\d+)?\.bin$/
const STM32_FLASH_ADRES = '0x08000000'

/**
 * Çıktı panelinde CANLI gösterilecek satırları süzer. `compile`/`upload`
 * `--verbose` ile çalıştığında gcc/g++ çağrılarının TAM komut satırı
 * (onlarca -I/-D/-l bayrağıyla, binlerce karakter) ham çıktıya karışır;
 * bunlar kullanıcı için anlamsız gürültüdür. Gerçek bir derleyici
 * hatası/uyarısı ise (GCC_HATA_DESENI ile eşleşiyorsa) uzunluğuna
 * bakılmaksızın her zaman gösterilir. Not: bu süzgeç yalnızca CANLI
 * gösterimi etkiler; hata ayrıştırma (stderrdenHatalariCikar) her zaman
 * süzülmemiş tam metin üzerinde çalışır.
 */
const CANLI_GURULTU_UZUNLUK_SINIRI = 300
function canliGunlukIcinSuz(satir: string): string | null {
  const temiz = ansiTemizle(satir).trimEnd()
  if (!temiz.trim()) return null
  if (temiz.length > CANLI_GURULTU_UZUNLUK_SINIRI && !GCC_HATA_DESENI.test(temiz)) return null
  return temiz
}

/** Bir dosya/klasörün var olup olmadığını hatasız kontrol eder */
async function yolVarMi(yol: string): Promise<boolean> {
  try {
    await access(yol)
    return true
  } catch {
    return false
  }
}

/**
 * Bir kütüphane klasöründeki `examples/` alt klasörünü tarar. İki yaygın
 * yapıyı da tanır: düz ("examples/Blink/Blink.ino") ve tek seviye
 * kategorili ("examples/ADC/AnalogOkuma/AnalogOkuma.ino" — ör. Deneyap
 * kütüphanesi). Sketch kuralına uyarak, klasörle aynı isimde bir .ino
 * dosyası olmayan alt klasörler örnek sayılmaz.
 */
async function kutuphaneOrnekleriniTara(kutuphaneKlasoru: string): Promise<ExampleItem[]> {
  const ornekKlasoru = join(kutuphaneKlasoru, 'examples')
  let girdiler: Dirent[]
  try {
    girdiler = await readdir(ornekKlasoru, { withFileTypes: true })
  } catch {
    return []
  }

  const sonuc: ExampleItem[] = []
  for (const girdi of girdiler) {
    if (!girdi.isDirectory()) continue
    const altKlasor = join(ornekKlasoru, girdi.name)
    if (await yolVarMi(join(altKlasor, `${girdi.name}.ino`))) {
      sonuc.push({ name: girdi.name, folderPath: altKlasor })
      continue
    }
    // Doğrudan bir sketch değilse, bir kategori klasörü olabilir; bir
    // seviye daha içine bak.
    try {
      const altGirdiler = await readdir(altKlasor, { withFileTypes: true })
      for (const altGirdi of altGirdiler) {
        if (!altGirdi.isDirectory()) continue
        const derinKlasor = join(altKlasor, altGirdi.name)
        if (await yolVarMi(join(derinKlasor, `${altGirdi.name}.ino`))) {
          sonuc.push({ name: `${girdi.name}/${altGirdi.name}`, folderPath: derinKlasor })
        }
      }
    } catch {
      // Kategori klasörü de değilse yoksay
    }
  }
  return sonuc.sort((a, b) => a.name.localeCompare(b.name, 'tr'))
}

/**
 * Kurulu bir kart platformunun (core) gömülü kütüphanelerinin bulunduğu
 * klasörleri bulur. arduino-cli'nin standart veri dizini yerleşimine göre:
 * `packages/<vendor>/hardware/<mimari>/<sürüm>/libraries/*`.
 */
async function cekirdekKutuphaneKlasorleriniBul(
  dataDir: string,
  platformId: string,
  installedVersion: string
): Promise<string[]> {
  const parcalar = platformId.split(':')
  if (parcalar.length !== 2) return []
  const [saglayici, mimari] = parcalar
  const kutuphanelerKlasoru = join(dataDir, 'packages', saglayici, 'hardware', mimari, installedVersion, 'libraries')
  try {
    const girdiler = await readdir(kutuphanelerKlasoru, { withFileTypes: true })
    return girdiler.filter((g) => g.isDirectory()).map((g) => join(kutuphanelerKlasoru, g.name))
  } catch {
    return []
  }
}

// ── arduino-cli --format json ham çıktı şekilleri (sürüm 1.5.x ile doğrulandı) ──

interface HamPort {
  address: string
  label: string
  protocol: string
  protocol_label: string
  hardware_id?: string
}
interface HamEslesenKart {
  name: string
  fqbn?: string
}
interface HamBoardList {
  detected_ports?: Array<{ port: HamPort; matching_boards?: HamEslesenKart[] }>
}

interface HamListAllKart {
  name: string
  fqbn: string
  platform: { metadata: { id: string }; release: { name: string } }
}
interface HamBoardListAll {
  boards?: HamListAllKart[]
}

interface HamRelease {
  name?: string
  version: string
  boards?: Array<{ name: string; fqbn?: string }>
}
interface HamPlatform {
  id: string
  maintainer?: string
  releases: Record<string, HamRelease>
  installed_version?: string | null
  latest_version?: string | null
}
interface HamCoreList {
  platforms?: HamPlatform[]
}

interface HamLibSearchGirdi {
  name: string
  releases: Record<string, { author?: string; sentence?: string; version: string }>
  latest: { author?: string; sentence?: string; version: string }
  available_versions?: string[]
}
interface HamLibSearch {
  libraries?: HamLibSearchGirdi[]
}

/**
 * arduino-cli süreçlerini yöneten servis sınıfı. IPC'den tamamen
 * bağımsızdır: ileride v0.2'de AI agent bu sınıfı doğrudan bir "tool"
 * olarak çağırabilir. Ham stdout asla olduğu gibi arayüze basılmaz; her
 * zaman ayrıştırılıp tipli bir yapıya çevrilir. Çoğu komut `--format json`
 * ile çalışır. **İstisna: `compile`/`upload`.** Ölçülerek doğrulandı ki
 * arduino-cli `--format json` modunda TÜM çıktıyı işlem bitene kadar
 * arabelleğe alır (satır satır akış YOKTUR, bkz. CONTEXT.md);
 * bu yüzden bu iki komut düz metin + `--verbose` ile çalıştırılır (gerçek
 * anlık akış için), hata ayrıştırması JSON yerine `stderrdenHatalariCikar`
 * regex yoluyla yapılır, başarı durumu çıkış koduyla belirlenir.
 */
export class ArduinoCliService {
  private cliPath: string | null = null
  private ortam: ArduinoCliOrtami | null = null
  /** İptal edilebilmesi için çalışan süreçlerin operationId -> ChildProcess eşlemesi */
  private surecler = new Map<string, ChildProcess>()
  /** Çökme adreslerini çözmek için son başarılı derlemenin ELF dosyası ve aracı */
  private sonDerleme: { elf: string; addr2line: string } | null = null

  constructor(
    private readonly userDataDir: string,
    private readonly settings: SettingsService
  ) {}

  /** Uygulama açılışında bir kez çağrılır: izole veri dizinini/yaml'ı hazırlar ve durumu döner */
  async initialize(): Promise<ArduinoCliStatus> {
    await this.ortamiYenile()
    return this.getStatus()
  }

  /** Kullanıcının mevcut Arduino kurulumunu bozmayan izole config'i (yeniden) yazar */
  private async ortamiYenile(): Promise<void> {
    this.ortam = await arduinoCliOrtamiHazirla(this.userDataDir, this.settings.get('boardManagerUrls'))
  }

  /** arduino-cli'nin izole veri klasörü (`packages/...`); ortam hazırlanmadıysa null */
  getDataDir(): string | null {
    return this.ortam?.dataDir ?? null
  }

  async getStatus(): Promise<ArduinoCliStatus> {
    const yol = await resolveArduinoCliPath(this.settings.get('arduinoCliPath'))
    if (!yol) {
      this.cliPath = null
      return {
        found: false,
        path: null,
        version: null,
        message:
          process.platform === 'win32'
            ? 'arduino-cli bulunamadı. Ayarlardan arduino-cli.exe dosyasının yolunu seçebilir ya da resmi siteden indirebilirsiniz.'
            : 'arduino-cli bulunamadı. Paket yöneticinizle ya da resmi kurulum betiğiyle kurun veya ayarlardan arduino-cli dosyasının yolunu seçin.'
      }
    }
    this.cliPath = yol
    try {
      const surum = await this.runJson<{ VersionString: string }>(['version'])
      return { found: true, path: yol, version: surum.VersionString ?? null }
    } catch {
      return {
        found: false,
        path: yol,
        version: null,
        message: 'arduino-cli bulundu ama çalıştırılamadı. Dosyanın bozuk olmadığından emin olun.'
      }
    }
  }

  async setCliPath(path: string): Promise<ArduinoCliStatus> {
    this.settings.set('arduinoCliPath', path)
    return this.getStatus()
  }

  getBoardManagerUrls(): string[] {
    return this.settings.get('boardManagerUrls')
  }

  async addBoardManagerUrl(url: string): Promise<string[]> {
    const mevcut = this.settings.get('boardManagerUrls')
    if (!mevcut.includes(url)) {
      this.settings.set('boardManagerUrls', [...mevcut, url])
      await this.ortamiYenile()
    }
    return this.settings.get('boardManagerUrls')
  }

  async removeBoardManagerUrl(url: string): Promise<string[]> {
    const guncellenmis = this.settings.get('boardManagerUrls').filter((u) => u !== url)
    this.settings.set('boardManagerUrls', guncellenmis)
    await this.ortamiYenile()
    return guncellenmis
  }

  // ── Doğrulama yardımcıları ──

  private ensureReady(): void {
    if (!this.cliPath) {
      throw new Error('arduino-cli bulunamadı; önce ayarlardan yolunu belirtin')
    }
    if (!this.ortam) {
      throw new Error('arduino-cli çalışma ortamı henüz hazırlanmadı')
    }
  }

  /**
   * Tek seferde sonuç dönen (streaming gerektirmeyen) komutlar için genel
   * çalıştırıcı. stdout'u JSON olarak ayrıştırır; boş çıktıyı (bazı
   * komutlar başarı durumunda hiçbir şey yazmaz) hata saymaz.
   */
  private runJson<T>(args: string[]): Promise<T> {
    this.ensureReady()
    return new Promise((resolve, reject) => {
      const tamArgs = [...args, '--config-file', this.ortam!.configPath, '--format', 'json']
      const surec = spawn(this.cliPath as string, tamArgs, { windowsHide: true })
      let stdout = ''
      let stderr = ''
      surec.stdout.on('data', (parca) => (stdout += parca.toString()))
      surec.stderr.on('data', (parca) => (stderr += parca.toString()))
      surec.on('error', (hata) => reject(new Error(`arduino-cli çalıştırılamadı: ${hata.message}`)))
      surec.on('close', (kod) => {
        if (kod !== 0) {
          reject(new Error(ilkSatir(stderr) || ilkSatir(stdout) || `arduino-cli işlemi ${kod} koduyla başarısız oldu`))
          return
        }
        if (!stdout.trim()) {
          resolve({} as T)
          return
        }
        try {
          resolve(JSON.parse(stdout) as T)
        } catch {
          reject(new Error('arduino-cli çıktısı ayrıştırılamadı'))
        }
      })
    })
  }

  /**
   * İptal edilebilir, uzun süren komutlar için çalıştırıcı. Süreç referansı
   * `operationId` ile saklanır ki `cancelOperation` onu sonlandırabilsin.
   * `jsonFormat=false` verilirse `--format json` eklenmez (bkz. compile/
   * upload'ın neden düz metne geçtiğine dair sınıf başındaki not); bu
   * durumda gerçek zamanlı satır akışı sağlanır.
   *
   * Her akış (stdout/stderr) kendi tamponunda satır tamamlanana kadar
   * birikir; bir veri parçası (özellikle --verbose modundaki onlarca KB'lık
   * tek bir derleyici komut satırında) bir satırın ortasında kesilebilir,
   * bu yüzden yalnızca tamamlanmış satırlar `onLog`'a iletilir.
   */
  private calistirVeIzle(
    args: string[],
    operationId: string,
    onLog?: (satir: string) => void,
    jsonFormat: boolean = true,
    ekOrtam?: Record<string, string>
  ): Promise<{ stdout: string; stderr: string; kod: number | null }> {
    this.ensureReady()
    const tamArgs = jsonFormat
      ? [...args, '--config-file', this.ortam!.configPath, '--format', 'json']
      : [...args, '--config-file', this.ortam!.configPath]
    return this.surecIzle(this.cliPath as string, tamArgs, operationId, onLog, ekOrtam)
  }

  /** Uzun süren bir aracı satır satır izleyerek çalıştırır; `cancelOperation` ile durdurulabilir */
  private surecIzle(
    komut: string,
    args: string[],
    operationId: string,
    onLog?: (satir: string) => void,
    ekOrtam?: Record<string, string>
  ): Promise<{ stdout: string; stderr: string; kod: number | null }> {
    return new Promise((resolve, reject) => {
      const surec = spawn(komut, args, { windowsHide: true, env: { ...process.env, ...ekOrtam } })
      this.surecler.set(operationId, surec)

      let stdout = ''
      let stderr = ''
      let stdoutTamponu = ''
      let stderrTamponu = ''

      const tamamlananSatirlariYayinla = (birikmisMetin: string, sonKez: boolean): string => {
        const parcalar = birikmisMetin.split(/\r\n|\r|\n/)
        const kalan = sonKez ? '' : parcalar.pop() ?? ''
        parcalar.filter((satir) => satir.trim().length > 0).forEach((satir) => onLog?.(satir))
        return kalan
      }

      surec.stdout.on('data', (parca) => {
        const metin = parca.toString()
        stdout += metin
        stdoutTamponu = tamamlananSatirlariYayinla(stdoutTamponu + metin, false)
      })
      surec.stderr.on('data', (parca) => {
        const metin = parca.toString()
        stderr += metin
        stderrTamponu = tamamlananSatirlariYayinla(stderrTamponu + metin, false)
      })
      surec.on('error', (hata) => {
        this.surecler.delete(operationId)
        reject(new Error(`${basename(komut)} çalıştırılamadı: ${hata.message}`))
      })
      surec.on('close', (kod, sinyal) => {
        this.surecler.delete(operationId)
        tamamlananSatirlariYayinla(stdoutTamponu, true)
        tamamlananSatirlariYayinla(stderrTamponu, true)
        if (sinyal === 'SIGTERM' || sinyal === 'SIGKILL') {
          reject(new OperationCancelledError(operationId))
          return
        }
        resolve({ stdout, stderr, kod })
      })
    })
  }

  /** Çalışan bir işlemi (installCore/installLibrary/compile/upload) iptal eder */
  cancelOperation(operationId: string): boolean {
    const surec = this.surecler.get(operationId)
    if (!surec) return false
    surec.kill()
    return true
  }

  // ── Çekirdek (core / board) yönetimi ──

  async updateIndex(): Promise<void> {
    await this.runJson(['core', 'update-index'])
    await this.runJson(['lib', 'update-index'])
  }

  async listCores(): Promise<PlatformSummary[]> {
    const veri = await this.runJson<HamCoreList>(['core', 'list'])
    return (veri.platforms ?? []).map((p) => {
      const kuruluRelease = p.installed_version ? p.releases[p.installed_version] : undefined
      const platformAdi = kuruluRelease?.name ?? p.id
      return {
        id: p.id,
        name: platformAdi,
        maintainer: p.maintainer,
        installedVersion: p.installed_version ?? null,
        latestVersion: p.latest_version ?? null,
        boards: (kuruluRelease?.boards ?? [])
          .filter((b): b is { name: string; fqbn: string } => Boolean(b.fqbn))
          .map((b) => ({ name: b.name, fqbn: b.fqbn, platformId: p.id, platformName: platformAdi }))
      }
    })
  }

  async searchCores(query: string): Promise<PlatformSearchResult[]> {
    const args = query.trim() ? ['core', 'search', query.trim()] : ['core', 'search']
    const veri = await this.runJson<HamCoreList>(args)
    return (veri.platforms ?? []).map((p) => {
      const versiyonlar = Object.keys(p.releases).sort(surumKarsilastir)
      const enSonSurum = p.latest_version ?? versiyonlar[versiyonlar.length - 1]
      const enSonRelease = p.releases[enSonSurum]
      return {
        id: p.id,
        name: enSonRelease?.name ?? p.id,
        maintainer: p.maintainer,
        installed: Boolean(p.installed_version),
        installedVersion: p.installed_version ?? null,
        latestVersion: enSonSurum,
        availableVersions: versiyonlar,
        boardNames: (enSonRelease?.boards ?? []).map((b) => b.name)
      }
    })
  }

  async installCore(id: string, operationId: string, onLog?: (satir: string) => void): Promise<void> {
    // Metin biçiminde çalıştırılır: --format json indirme satırlarını gizlediği için kullanıcı
    // dakikalarca hiçbir ilerleme göremiyordu
    const { stdout, stderr, kod } = await this.calistirVeIzle(['core', 'install', id], operationId, onLog, false)
    if (kod !== 0) {
      const hamSonuc = bunuJsonYap<{ error?: string }>(stdout)
      throw new Error(hamSonuc?.error || ilkSatir(stderr) || ilkSatir(stdout) || `${id} kurulamadı`)
    }
    // Windows'ta bazı xtensa/GCC tabanlı toolchain'lerde (deneyap, esp32 vb.)
    // bilinen bir başlık dosyası çözümleme sorununu otomatik onar; bkz.
    // toolchainHeaderFix.ts. Bu adım en iyi çaba niteliğindedir, kurulumun
    // başarısını etkilemez.
    if (this.ortam) {
      try {
        const onarilan = await tumToolchainBaslikYollariniOnar(this.ortam.dataDir)
        if (onarilan > 0) onLog?.(`Bilinen bir toolchain başlık sorunu önceden onarıldı (${onarilan} dosya).`)
      } catch {
        // Onarım denemesi başarısız olsa bile kurulum başarılı sayılır
      }
    }
  }

  async uninstallCore(id: string): Promise<void> {
    await this.runJson(['core', 'uninstall', id])
  }

  async listPorts(): Promise<DetectedPort[]> {
    const veri = await this.runJson<HamBoardList>(['board', 'list'])
    return (veri.detected_ports ?? []).map((girdi) => ({
      address: girdi.port.address,
      label: girdi.port.label,
      protocol: girdi.port.protocol,
      protocolLabel: girdi.port.protocol_label,
      hardwareId: girdi.port.hardware_id,
      matchingBoards: (girdi.matching_boards ?? []).map((k) => ({ name: k.name, fqbn: k.fqbn }))
    }))
  }

  async listAllBoards(): Promise<BoardOption[]> {
    const veri = await this.runJson<HamBoardListAll>(['board', 'listall'])
    return (veri.boards ?? []).map((k) => ({
      name: k.name,
      fqbn: k.fqbn,
      platformId: k.platform.metadata.id,
      platformName: k.platform.release.name
    }))
  }

  /** İzole arduino-cli veri dizinindeki avrdude ikilisini bulur */
  private async avrdudeBul(): Promise<string | null> {
    const veri = this.ortam?.dataDir
    if (!veri) return null
    const ad = process.platform === 'win32' ? 'avrdude.exe' : 'avrdude'
    try {
      const kok = join(veri, 'packages', 'arduino', 'tools', 'avrdude')
      const surumler = await readdir(kok, { withFileTypes: true })
      for (const s of surumler) {
        if (!s.isDirectory()) continue
        const aday = join(kok, s.name, 'bin', ad)
        if (existsSync(aday)) return aday
      }
    } catch {
      // avrdude yoksa tak-tanı sessizce devre dışı kalır
    }
    return null
  }

  /**
   * Seri porttaki AVR bootloader imzasını avrdude ile okur (yalnız imza okur, yazma yapmaz).
   * Mega 2560 STK500v2 ("wiring") kullanır; CH340 klonlarında kart modeli USB'den
   * anlaşılamadığı için bu yolla ATmega2560 olduğu doğrulanır.
   */
  /** ST-Link üzerinden hedef MCU'yu resetler (st-flash reset) */
  async resetTarget(): Promise<{ basarili: boolean; mesaj?: string }> {
    try {
      const { stdout, stderr } = await execFileBekle('st-flash', ['reset'], 8000)
      const log = ansiTemizle([stdout, stderr].filter(Boolean).join('\n'))
      return { basarili: true, mesaj: log }
    } catch (hata) {
      return { basarili: false, mesaj: hata instanceof Error ? hata.message : String(hata) }
    }
  }

  /** Yükleme öncesi STM32 Flash yedeklerinin klasörü */
  private stm32YedekKlasoru(): string {
    return join(this.userDataDir, 'stm32-yedek')
  }

  /** Kayıtlı STM32 Flash yedeklerini en yeni önce döner */
  async stm32Yedekleri(): Promise<Stm32Yedek[]> {
    const klasor = this.stm32YedekKlasoru()
    let adlar: string[]
    try {
      adlar = await readdir(klasor)
    } catch {
      return []
    }
    const yedekler: Stm32Yedek[] = []
    for (const dosya of adlar) {
      if (!STM32_YEDEK_ADI_DESENI.test(dosya)) continue
      try {
        const bilgi = await stat(join(klasor, dosya))
        if (bilgi.isFile()) {
          yedekler.push({ dosya, yol: join(klasor, dosya), olusturma: bilgi.mtimeMs, boyut: bilgi.size })
        }
      } catch {
        // silinmiş/erişilemeyen dosyayı atla
      }
    }
    return yedekler.sort((a, b) => b.olusturma - a.olusturma)
  }

  /** Karta yazmadan önce mevcut Flash'ın tamamını (1 MB) yedek dosyasına okur */
  private async stm32YedekAl(
    operationId: string,
    profilId: string,
    flashKb: number
  ): Promise<{ basarili: boolean; yol?: string; hata?: string }> {
    const klasor = this.stm32YedekKlasoru()
    try {
      await mkdir(klasor, { recursive: true })
      const temel = `${profilId}-yedek-${yedekZamanDamgasi()}`
      let dosya = `${temel}.bin`
      let sira = 1
      while (await yolVarMi(join(klasor, dosya))) dosya = `${temel}-${sira++}.bin`
      const hedef = join(klasor, dosya)
      const flashBayt = flashKb * 1024
      const { stdout, stderr, kod } = await this.surecIzle(
        'st-flash',
        ['read', hedef, STM32_FLASH_ADRES, `0x${flashBayt.toString(16)}`],
        operationId
      )
      const log = ansiTemizle([stdout, stderr].filter(Boolean).join('\n')).trim()
      const bilgi = await stat(hedef).catch(() => null)
      if (kod !== 0 || !bilgi || bilgi.size < flashBayt) {
        await rm(hedef, { force: true }).catch(() => {})
        return { basarili: false, hata: log || 'st-flash read başarısız oldu' }
      }
      return { basarili: true, yol: hedef }
    } catch (hata) {
      if (hata instanceof OperationCancelledError) throw hata
      const mesaj = hata instanceof Error ? hata.message : String(hata)
      return { basarili: false, hata: mesaj.includes('ENOENT') ? 'st-flash bulunamadı (dnf install stlink)' : mesaj }
    }
  }

  /** Bir STM32 Flash yedeğini karta geri yazar (verilmezse en yeni yedek) */
  async stm32YedekGeriYukle(
    operationId: string,
    dosyaAdi?: string,
    onLog?: (satir: string) => void
  ): Promise<UploadResult> {
    const yedekler = await this.stm32Yedekleri()
    const yedek = dosyaAdi
      ? yedekler.find((y) => y.dosya === dosyaAdi)
      : yedekler[0]
    if (!yedek) {
      return {
        success: false,
        log: dosyaAdi ? `STM32 yedeği bulunamadı: ${dosyaAdi}` : 'Henüz STM32 Flash yedeği yok; önce bir yükleme yapın.',
        topLevelError: 'STM32 yedeği bulunamadı.'
      }
    }
    try {
      onLog?.(`Flash yedeği geri yükleniyor: ${yedek.yol} (${Math.round(yedek.boyut / 1024)} KB)`)
      const { stdout, stderr, kod } = await this.surecIzle(
        'st-flash',
        ['--reset', 'write', yedek.yol, STM32_FLASH_ADRES],
        operationId,
        onLog
      )
      const log = ansiTemizle([stdout, stderr].filter(Boolean).join('\n'))
      if (kod === 0) return { success: true, log: `${log}\nGeri yüklenen yedek: ${yedek.yol}` }
      return {
        success: false,
        log,
        topLevelError: ilkSatir(stderr) || ilkSatir(stdout) || 'Yedek geri yüklenemedi'
      }
    } catch (hata) {
      if (hata instanceof OperationCancelledError) throw hata
      const mesaj = hata instanceof Error ? hata.message : String(hata)
      return {
        success: false,
        log: `st-flash çalıştırılamadı: ${mesaj}`,
        topLevelError: 'st-flash çalıştırılamadı; Fedora’da `sudo dnf install stlink` kurulu olmalı.'
      }
    }
  }

  async probeBoard(port: string): Promise<KartTanimaSonucu | null> {
    const avrdude = await this.avrdudeBul()
    if (!avrdude) return null
    const denemeler = [
      { protokol: 'wiring', mcu: 'm2560', hiz: '115200' },
      { protokol: 'stk500v2', mcu: 'm2560', hiz: '115200' }
    ]
    for (const d of denemeler) {
      const gecici = await mkdtemp(join(tmpdir(), 'cloudide-probe-'))
      const dosya = join(gecici, 'sig.hex')
      try {
        await execFileBekle(
          avrdude,
          ['-c', d.protokol, '-p', d.mcu, '-P', port, '-b', d.hiz, '-U', `signature:r:${dosya}:h`],
          6000
        )
        const icerik = await readFile(dosya, 'utf8')
        const kart = imzadanKart(icerik)
        if (kart) return kart
      } catch {
        // bu protokol cevap vermediyse sonraki denemeye geç
      } finally {
        await rm(gecici, { recursive: true, force: true }).catch(() => undefined)
      }
    }
    return null
  }

  // ── Kütüphane yönetimi ──

  private kuruluKutuphanelerOnbellegi: LibraryInfo[] | null = null
  private kuruluKutuphanelerOnbellekZamani = 0
  private readonly KUTUPHANE_ONBELLEK_SURESI_MS = 60_000 // 60 saniye
  private aramaSonuclariOnbellegi = new Map<string, { zaman: number; sonuclar: LibrarySearchResult[] }>()

  async listLibraries(force = false): Promise<LibraryInfo[]> {
    if (!force && this.kuruluKutuphanelerOnbellegi && Date.now() - this.kuruluKutuphanelerOnbellekZamani < this.KUTUPHANE_ONBELLEK_SURESI_MS) {
      return this.kuruluKutuphanelerOnbellegi
    }
    try {
      const veri = await this.runJson<any>(['lib', 'list'])
      const hamDizi: any[] = Array.isArray(veri)
        ? veri
        : (veri?.installed_libraries ?? veri?.libraries ?? [])

      const sonuc: LibraryInfo[] = []
      for (const g of hamDizi) {
        const l = g?.library ?? g
        if (l && l.name) {
          sonuc.push({
            name: l.name,
            version: l.version ?? l.installed_version ?? '',
            author: l.author ?? l.maintainer ?? l.latest?.author ?? undefined,
            sentence: l.sentence ?? l.paragraph ?? l.latest?.sentence ?? undefined,
            installDir: l.install_dir ?? l.path ?? ''
          })
        }
      }
      this.kuruluKutuphanelerOnbellegi = sonuc
      this.kuruluKutuphanelerOnbellekZamani = Date.now()
      return sonuc
    } catch (err) {
      console.warn('[ArduinoCliService] listLibraries başarısız:', err)
      return this.kuruluKutuphanelerOnbellegi ?? []
    }
  }

  private kartSecenekOnbellegi = new Map<string, BoardConfigOption[]>()

  /** Kurulu kart paketindeki pin adları (bağlantı kılavuzu D4 gibi adları bununla çözer); paket yoksa null */
  async pinKimligi(fqbn: string): Promise<PinKimlikBilgisi | null> {
    const dataDir = this.getDataDir()
    if (!dataDir) return null
    const k = await kartKimligiOku(dataDir, fqbn).catch(() => null)
    return k ? { kartAdi: k.kartAdi, mcu: k.mcu, pinler: k.pinler, takmaAdlar: k.takmaAdlar } : null
  }

  /** Kartın ayarlanabilir seçenekleri. Kart paketi kurulu değilse ya da kartın seçeneği yoksa boş liste döner. */
  async kartSecenekleri(fqbn: string): Promise<BoardConfigOption[]> {
    if (!/^[A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+(:[A-Za-z0-9_.,=-]+)?$/.test(fqbn)) throw new Error('Geçersiz kart adı')
    const temel = fqbn.split(':').slice(0, 3).join(':')
    const onbellek = this.kartSecenekOnbellegi.get(temel)
    if (onbellek) return onbellek
    try {
      const veri = await this.runJson<any>(['board', 'details', '-b', temel])
      let liste: BoardConfigOption[] = (veri?.config_options ?? []).map((o: any) => ({
        option: String(o.option),
        label: String(o.option_label ?? o.option),
        values: (o.values ?? []).map((v: any) => ({ value: String(v.value), label: String(v.value_label ?? v.value) })),
        varsayilan: String((o.values ?? []).find((v: any) => v.selected)?.value ?? o.values?.[0]?.value ?? '')
      }))
      // Derlemede uygulanan varsayılan (bkz. psramGuvenliFqbn) menüde de görünsün
      if (this.ortam && (await kartKimligiOku(this.ortam.dataDir, temel))?.psramCakismasi) {
        liste = liste.map((o) =>
          o.option === 'PSRAM' ? { ...o, varsayilan: 'disabled', uyari: PSRAM_UYARISI } : o
        )
      }
      this.kartSecenekOnbellegi.set(temel, liste)
      return liste
    } catch {
      return []
    }
  }

  private guncellenebilirOnbellek: { zaman: number; liste: LibraryUpdateInfo[] } | null = null

  /** Kurulu olup daha yeni sürümü çıkmış kütüphaneler. Ağ/dizin hatasında boş liste döner; 15 dk önbelleklenir. */
  async guncellenebilirKutuphaneler(force = false): Promise<LibraryUpdateInfo[]> {
    if (!force && this.guncellenebilirOnbellek && Date.now() - this.guncellenebilirOnbellek.zaman < 15 * 60_000) {
      return this.guncellenebilirOnbellek.liste
    }
    try {
      const veri = await this.runJson<any>(['lib', 'list', '--updatable'])
      const dizi: any[] = Array.isArray(veri) ? veri : (veri?.installed_libraries ?? [])
      const liste: LibraryUpdateInfo[] = []
      for (const g of dizi) {
        const ad = g?.library?.name
        const kurulu = g?.library?.version
        const son = g?.release?.version
        if (ad && kurulu && son && kurulu !== son) liste.push({ name: ad, installed: kurulu, latest: son })
      }
      liste.sort((a, b) => a.name.localeCompare(b.name, 'tr'))
      this.guncellenebilirOnbellek = { zaman: Date.now(), liste }
      return liste
    } catch {
      return []
    }
  }

  /** Eksik bir başlık dosyası için kurulabilecek kütüphaneleri bulur (bilinen tablo, yoksa `provides:` araması). */
  async kutuphaneOner(header: string): Promise<LibrarySuggestionResult> {
    const h = header.trim()
    if (!/^[A-Za-z0-9_+.-]{1,80}\.(h|hpp|hh)$/.test(h)) throw new Error('Geçersiz başlık adı')
    if (KART_PAKETI_BASLIKLARI.has(h) && !BILINEN_BASLIKLAR[h]) return { header: h, adaylar: [], kartPaketiBasligi: true }
    const bilinen = BILINEN_BASLIKLAR[h]
    if (bilinen) {
      const sonuc = await this.searchLibraries(bilinen)
      const tam = sonuc.find((s) => s.name === bilinen)
      if (tam) return { header: h, adaylar: [tam, ...sonuc.filter((s) => s !== tam).slice(0, 2)], kartPaketiBasligi: false }
    }
    const sonuc = await this.searchLibraries(`provides:${h}`)
    // Adı başlığa en çok benzeyenler öne
    const taban = h.replace(/\.(h|hpp|hh)$/, '').toLowerCase().replace(/[^a-z0-9]/g, '')
    const sirali = [...sonuc].sort((a, b) => {
      const puan = (x: LibrarySearchResult): number => {
        const ad = x.name.toLowerCase().replace(/[^a-z0-9]/g, '')
        return ad === taban ? 0 : ad.includes(taban) || taban.includes(ad) ? 1 : 2
      }
      return puan(a) - puan(b)
    })
    return { header: h, adaylar: sirali.slice(0, 4), kartPaketiBasligi: false }
  }

  async searchLibraries(query: string): Promise<LibrarySearchResult[]> {
    const q = query.trim()
    const onbellekGirdisi = this.aramaSonuclariOnbellegi.get(q)
    if (onbellekGirdisi && Date.now() - onbellekGirdisi.zaman < this.KUTUPHANE_ONBELLEK_SURESI_MS) {
      const kurulular = await this.listLibraries()
      const kuruluMap = new Map(kurulular.map((l) => [l.name, l]))
      return onbellekGirdisi.sonuclar.map((lib) => {
        const kurulu = kuruluMap.get(lib.name)
        return {
          ...lib,
          installed: Boolean(kurulu),
          installedVersion: kurulu?.version ?? null
        }
      })
    }

    const [kurulular, veri] = await Promise.all([
      this.listLibraries(),
      this.runJson<HamLibSearch>(q ? ['lib', 'search', q] : ['lib', 'search']).catch(() => ({ libraries: [] }))
    ])
    const kuruluMap = new Map(kurulular.map((l) => [l.name, l]))
    const sonuclar = (veri.libraries ?? []).map((lib: any) => {
      const kurulu = kuruluMap.get(lib.name)
      const author =
        lib.latest?.author ||
        (lib.releases ? Object.values(lib.releases as Record<string, any>).find((r: any) => r?.author)?.author : undefined) ||
        lib.author ||
        lib.maintainer ||
        kurulu?.author ||
        undefined

      const sentence =
        lib.latest?.sentence ||
        lib.sentence ||
        lib.latest?.paragraph ||
        lib.paragraph ||
        kurulu?.sentence ||
        undefined

      const surumler = (lib.available_versions ?? (lib.releases ? Object.keys(lib.releases) : [])).sort(surumKarsilastir)

      return {
        name: lib.name,
        latestVersion: lib.latest?.version || (surumler.length > 0 ? surumler[surumler.length - 1] : ''),
        availableVersions: surumler,
        author,
        sentence,
        installed: Boolean(kurulu),
        installedVersion: kurulu?.version ?? null
      }
    })

    this.aramaSonuclariOnbellegi.set(q, {
      zaman: Date.now(),
      sonuclar
    })

    if (this.aramaSonuclariOnbellegi.size > 30) {
      const ilkAnahtar = this.aramaSonuclariOnbellegi.keys().next().value
      if (ilkAnahtar !== undefined) this.aramaSonuclariOnbellegi.delete(ilkAnahtar)
    }

    return sonuclar
  }

  async installLibrary(
    name: string,
    version: string | undefined,
    operationId: string,
    onLog?: (satir: string) => void
  ): Promise<void> {
    const hedef = version ? `${name}@${version}` : name
    const { stdout, stderr, kod } = await this.calistirVeIzle(['lib', 'install', hedef], operationId, onLog)
    if (kod !== 0) {
      const hamSonuc = bunuJsonYap<{ error?: string }>(stdout)
      throw new Error(hamSonuc?.error || ilkSatir(stderr) || ilkSatir(stdout) || `${name} kurulamadı`)
    }
    // Kurulum sonrası önbellekleri geçersiz kıl
    this.kuruluKutuphanelerOnbellegi = null
    this.aramaSonuclariOnbellegi.clear()
  }

  /** Arduino IDE'deki ".ZIP Kitaplığı Ekle". CLI bunu yalnızca açıkça izin verilince yapar. */
  async installZipLibrary(zipPath: string, operationId: string, onLog?: (satir: string) => void): Promise<void> {
    const { stdout, stderr, kod } = await this.calistirVeIzle(['lib', 'install', '--zip-path', zipPath], operationId, onLog, false, {
      ARDUINO_LIBRARY_ENABLE_UNSAFE_INSTALL: 'true'
    })
    if (kod !== 0) throw new Error(ilkSatir(stderr) || ilkSatir(stdout) || 'Kütüphane kurulamadı')
    this.kuruluKutuphanelerOnbellegi = null
    this.aramaSonuclariOnbellegi.clear()
  }

  /** Derler ve karta elle yüklenebilecek .bin/.hex dosyalarını `<hedef>/<sketch>_bin` içine kopyalar */
  async ikiliDosyaAktar(sketchPath: string, fqbn: string, hedef: string, operationId: string, onLog?: (satir: string) => void): Promise<string> {
    const gecici = await mkdtemp(join(tmpdir(), 'cloudide-bin-'))
    try {
      const sonuc = await this.compile(sketchPath, fqbn, operationId, onLog, gecici)
      if (!sonuc.success) throw new Error(sonuc.topLevelError || 'Derleme başarısız oldu')
      const dosyalar = (await readdir(gecici)).filter((d) => /\.(bin|hex)$/i.test(d))
      const klasor = join(hedef, `${basename(sketchPath)}_bin`)
      await mkdir(klasor, { recursive: true })
      for (const d of dosyalar) await copyFile(join(gecici, d), join(klasor, d))
      return klasor
    } finally {
      await rm(gecici, { recursive: true, force: true })
    }
  }

  /** Kart simülasyonu için derler ve Intel HEX içeriğini döner (geçici klasör temizlenir) */
  async simulasyonHex(
    sketchPath: string,
    fqbn: string,
    operationId: string,
    onLog?: (satir: string) => void
  ): Promise<SimulasyonDerlemeSonucu> {
    const gecici = await mkdtemp(join(tmpdir(), 'cloudide-sim-'))
    try {
      const sonuc = await this.compile(sketchPath, fqbn, operationId, onLog, gecici)
      if (!sonuc.success) {
        const ilkHata = sonuc.errors.find((h) => h.tur === 'error') ?? sonuc.errors[0]
        return {
          success: false,
          error:
            sonuc.topLevelError ||
            (ilkHata ? `${ilkHata.dosya}:${ilkHata.satir}:${ilkHata.sutun}: ${ilkHata.mesaj}` : 'Derleme başarısız oldu'),
          errors: sonuc.errors,
          log: sonuc.log
        }
      }
      const dosyalar = await readdir(gecici)
      const hexDosyasi = dosyalar.find((d) => d.toLowerCase().endsWith('.hex'))
      if (!hexDosyasi) {
        return { success: false, error: 'Derleme çıktısında .hex dosyası bulunamadı', errors: [], log: sonuc.log }
      }
      return { success: true, hex: await readFile(join(gecici, hexDosyasi), 'utf8'), log: sonuc.log }
    } finally {
      await rm(gecici, { recursive: true, force: true })
    }
  }

  /** Sketch'in `data` klasörünü LittleFS görüntüsü yapıp karttaki dosya sistemi bölümüne yazar (ESP32) */
  async dosyaSistemiYukle(
    sketchPath: string,
    fqbn: string,
    port: string,
    operationId: string,
    onLog?: (satir: string) => void
  ): Promise<void> {
    if (fqbn.split(':')[1] !== 'esp32') throw new Error('Dosya yükleme şimdilik yalnızca ESP32 ve Deneyap kartlarında destekleniyor.')
    const veri = join(sketchPath, 'data')
    if (!existsSync(veri) || !(await readdir(veri)).length) {
      throw new Error('Sketch klasöründe "data" adlı bir klasör oluşturup web dosyalarınızı içine koyun.')
    }
    const etkin = await this.etkinFqbn(fqbn)
    const cikti = await this.calistirVeIzle(['compile', '--fqbn', etkin.fqbn, '--show-properties', sketchPath], operationId, undefined, false)
    const oz = derlemeOzellikleri(cikti.stdout)
    const kendiTablosu = join(sketchPath, 'partitions.csv')
    const tablo = existsSync(kendiTablosu)
      ? kendiTablosu
      : join(oz['runtime.platform.path'] ?? '', 'tools', 'partitions', `${oz['build.partitions']}.csv`)
    const bolum = existsSync(tablo) ? dosyaSistemiBolumu(await readFile(tablo, 'utf8')) : null
    if (!bolum) throw new Error('Kartın bölüm tablosunda dosya sistemi bölümü yok. Kart ayarlarından dosya sistemi içeren bir bölüm düzeni seçin.')

    const uzanti = process.platform === 'win32' ? '.exe' : ''
    const mklittlefs = join(oz['runtime.tools.mklittlefs.path'] ?? '', `mklittlefs${uzanti}`)
    const esptool = join(oz['runtime.tools.esptool_py.path'] ?? '', oz['tools.esptool_py.cmd'] || `esptool${uzanti}`)
    if (!existsSync(mklittlefs) || !existsSync(esptool)) throw new Error('Dosya sistemi araçları bulunamadı. Kart paketini yeniden kurun.')

    const gecici = await mkdtemp(join(tmpdir(), 'cloudide-fs-'))
    try {
      const goruntu = join(gecici, 'littlefs.bin')
      const yapim = await this.surecIzle(mklittlefs, ['-c', veri, '-p', '256', '-b', '4096', '-s', String(bolum.boyut), goruntu], operationId, onLog)
      if (yapim.kod !== 0) throw new Error(`Dosyalar bölüme sığmadı ya da paketlenemedi: ${ilkSatir(yapim.stderr) || ilkSatir(yapim.stdout)}`)
      const yazim = await this.surecIzle(
        esptool,
        ['--chip', oz['build.mcu'] || 'esp32', '--port', port, '--baud', oz['upload.speed'] || '460800', '--before', 'default_reset',
          '--after', 'hard_reset', 'write_flash', '-z', `0x${bolum.ofset.toString(16)}`, goruntu],
        operationId,
        onLog
      )
      if (yazim.kod !== 0) {
        const log = `${yazim.stdout}\n${yazim.stderr}`
        throw new Error(log.split(/\r?\n/).find((s) => /error|failed|could not/i.test(s)) || 'Dosyalar karta yazılamadı.')
      }
    } finally {
      await rm(gecici, { recursive: true, force: true })
    }
  }

  async uninstallLibrary(name: string): Promise<void> {
    await this.runJson(['lib', 'uninstall', name])
    // Kaldırma sonrası önbellekleri geçersiz kıl
    this.kuruluKutuphanelerOnbellegi = null
    this.aramaSonuclariOnbellegi.clear()
  }

  // ── Örnekler (Examples) ──

  /**
   * Kurulu kütüphanelerin ve kurulu kart platformlarının (core) gömülü
   * kütüphanelerinin `examples/` klasörlerini tarar. Saf dosya sistemi
   * okumasıdır, arduino-cli süreci başlatmaz (yalnızca `listLibraries`/
   * `listCores` için birer JSON çağrısı yapılır); bu yüzden iptal
   * edilebilir bir operationId gerektirmez.
   */
  async listExamples(): Promise<ExampleGroup[]> {
    const gruplar: ExampleGroup[] = []

    // Uygulama demoları (ör. Demo_Flasor): kullanıcı verisi altına yazılır, düzenlenmiş dosya ezilmez
    const demoOrnekleri: ExampleItem[] = []
    for (const demo of UYGULAMA_DEMOLARI) {
      try {
        const klasor = join(this.userDataDir, 'demolar', demo.ad)
        await mkdir(klasor, { recursive: true })
        const dosya = join(klasor, `${demo.ad}.ino`)
        if (!existsSync(dosya)) await writeFile(dosya, demo.icerik, 'utf8')
        demoOrnekleri.push({
          name: demo.ad,
          folderPath: klasor,
          fqbn: demo.fqbn,
          boardOptions: demo.boardOptions,
          aciklama: demo.aciklama
        })
      } catch {
        // Demo hazırlanamazsa atla
      }
    }
    if (demoOrnekleri.length > 0) {
      gruplar.push({ ownerName: 'Cloud IDE', source: 'demo', examples: demoOrnekleri })
    }

    const kutuphaneler = await this.listLibraries()
    const kutuphaneOrnekleri = await Promise.all(kutuphaneler.map((lib) => kutuphaneOrnekleriniTara(lib.installDir)))
    kutuphaneler.forEach((lib, i) => {
      if (kutuphaneOrnekleri[i].length > 0) {
        gruplar.push({ ownerName: lib.name, source: 'library', examples: kutuphaneOrnekleri[i] })
      }
    })

    if (this.ortam) {
      const cekirdekler = await this.listCores()
      for (const c of cekirdekler) {
        if (!c.installedVersion) continue
        const kutuphaneKlasorleri = await cekirdekKutuphaneKlasorleriniBul(this.ortam.dataDir, c.id, c.installedVersion)
        const cekirdekOrnekleri = await Promise.all(kutuphaneKlasorleri.map((kk) => kutuphaneOrnekleriniTara(kk)))
        kutuphaneKlasorleri.forEach((kk, i) => {
          if (cekirdekOrnekleri[i].length > 0) {
            gruplar.push({ ownerName: basename(kk), source: 'core', coreName: c.name, examples: cekirdekOrnekleri[i] })
          }
        })
      }
    }

    return gruplar.sort((a, b) => a.ownerName.localeCompare(b.ownerName, 'tr'))
  }

  // ── Derleme ve yükleme (Aşama 4-5) ──

  async compile(
    sketchPath: string,
    fqbn: string,
    operationId: string,
    onLog?: (satir: string) => void,
    outputDir?: string
  ): Promise<CompileResult> {
    const etkin = await this.etkinFqbn(fqbn)
    if (etkin.not) onLog?.(etkin.not)
    // STM32'de .bin çıktısı st-flash ile yüklenmek üzere kalıcı bir dizine yazılır
    const stm32Dizini = stm32Mi(etkin.fqbn)
      ? (outputDir ?? this.stm32DerlemeDizini(sketchPath) ?? undefined)
      : undefined
    if (stm32Dizini) await mkdir(stm32Dizini, { recursive: true }).catch(() => {})
    const sonuc = await this.compileOnarimli(sketchPath, etkin.fqbn, operationId, onLog, stm32Dizini)
    if (sonuc.success) this.sonDerleme = derlemeAraclari(sonuc.log)
    return etkin.not ? { ...sonuc, log: `${etkin.not}\n${sonuc.log}` } : sonuc
  }

  /** STM32 derleme çıktılarının (.bin/.elf) kalıcı dizini */
  private stm32DerlemeDizini(sketchPath: string): string | null {
    return this.ortam ? join(this.ortam.dataDir, 'stm32-derleme', basename(sketchPath)) : null
  }

  /** STM32 .bin dosyasını ST-Link (st-flash) ile hedefe yazar */
  private async stm32Yukle(
    sketchPath: string,
    fqbn: string,
    operationId: string,
    onLog?: (satir: string) => void
  ): Promise<UploadResult> {
    const dizin = this.stm32DerlemeDizini(sketchPath)
    if (!dizin) return { success: false, log: 'STM32 derleme dizini hazır değil.', topLevelError: 'STM32 derleme dizini hazır değil.' }
    let dosyalar: string[]
    try {
      dosyalar = await readdir(dizin)
    } catch {
      return { success: false, log: `${dizin} okunamadı.`, topLevelError: 'Derlenmiş çıktı bulunamadı; önce Derle düğmesine basın.' }
    }
    const binAdi = dosyalar.find((f) => f.endsWith('.ino.bin')) ?? dosyalar.find((f) => f.endsWith('.bin'))
    if (!binAdi) return { success: false, log: 'Derlenmiş .bin dosyası yok.', topLevelError: 'Derlenmiş .bin bulunamadı; önce Derle düğmesine basın.' }
    const binYolu = join(dizin, binAdi)
    // Yazmadan önce mevcut Flash'ın tam yedeğini al; alınamazsa karta dokunma
    const profil = stm32ProfilFqbn(fqbn) ?? stm32ProfilFqbn('STMicroelectronics:stm32:GenF4')!
    const yedek = await this.stm32YedekAl(operationId, profil.id, profil.flashKb)
    if (!yedek.basarili || !yedek.yol) {
      const hata = yedek.hata ?? 'Bilinmeyen hata'
      const log = `Yükleme öncesi Flash yedeği alınamadı; karta yazılmadı.\n${hata}`
      onLog?.(log)
      return {
        success: false,
        log,
        topLevelError: 'Yükleme öncesi Flash yedeği alınamadı; karta yazılmadı.'
      }
    }
    onLog?.(`Yükleme öncesi Flash yedeği alındı: ${yedek.yol} (${profil.flashKb} KB)`)
    try {
      const { stdout, stderr, kod } = await this.surecIzle('st-flash', ['--reset', 'write', binYolu, STM32_FLASH_ADRES], operationId, onLog)
      const log = ansiTemizle([stdout, stderr].filter(Boolean).join('\n'))
      if (kod === 0) return { success: true, log }
      return {
        success: false,
        log,
        topLevelError: ilkSatir(stderr) || ilkSatir(stdout) || 'st-flash yüklemesi başarısız oldu'
      }
    } catch (hata) {
      if (hata instanceof OperationCancelledError) throw hata
      const mesaj = hata instanceof Error ? hata.message : String(hata)
      return {
        success: false,
        log: `st-flash çalıştırılamadı: ${mesaj}`,
        topLevelError: 'st-flash çalıştırılamadı; Fedora’da `sudo dnf install stlink` kurulu olmalı.'
      }
    }
  }

  /** STM32 DFU bootloader modunda (ST-Link yokken) dfu-util ile yükleme */
  private async dfuYukle(
    sketchPath: string,
    operationId: string,
    onLog?: (satir: string) => void
  ): Promise<UploadResult> {
    const dizin = this.stm32DerlemeDizini(sketchPath)
    if (!dizin) return { success: false, log: 'STM32 derleme dizini hazır değil.', topLevelError: 'STM32 derleme dizini hazır değil.' }
    let dosyalar: string[]
    try {
      dosyalar = await readdir(dizin)
    } catch {
      return { success: false, log: `${dizin} okunamadı.`, topLevelError: 'Derlenmiş çıktı bulunamadı; önce Derle düğmesine basın.' }
    }
    const binAdi = dosyalar.find((f) => f.endsWith('.ino.bin')) ?? dosyalar.find((f) => f.endsWith('.bin'))
    if (!binAdi) return { success: false, log: 'Derlenmiş .bin dosyası yok.', topLevelError: 'Derlenmiş .bin bulunamadı; önce Derle düğmesine basın.' }
    const binYolu = join(dizin, binAdi)
    onLog?.('DFU modu: dfu-util ile yükleniyor (ST-Link yokken otomatik Flash yedeği alınmaz).')
    try {
      const { stdout, stderr, kod } = await this.surecIzle(
        'dfu-util',
        ['-a', '0', '-s', '0x08000000:leave', '-D', binYolu],
        operationId,
        onLog
      )
      const log = ansiTemizle([stdout, stderr].filter(Boolean).join('\n'))
      if (kod === 0) return { success: true, log }
      return {
        success: false,
        log,
        topLevelError: ilkSatir(stderr) || ilkSatir(stdout) || 'DFU yükleme başarısız oldu'
      }
    } catch (hata) {
      if (hata instanceof OperationCancelledError) throw hata
      const mesaj = hata instanceof Error ? hata.message : String(hata)
      return {
        success: false,
        log: `dfu-util çalıştırılamadı: ${mesaj}`,
        topLevelError: mesaj.includes('ENOENT')
          ? 'dfu-util bulunamadı; Fedora’da `sudo dnf install dfu-util` kurun.'
          : mesaj
      }
    }
  }

  /** Test programını uygulama verisi altında bir sketch olarak yazar ve klasörünü döndürür */
  async kartTestiHazirla(fqbn: string): Promise<string> {
    const klasor = join(this.userDataDir, 'kart-testi', 'kart_testi')
    await mkdir(klasor, { recursive: true })
    await writeFile(join(klasor, 'kart_testi.ino'), kartTestiKodu(fqbn), 'utf8')
    return klasor
  }

  /** Seri çıktıdaki çökme adreslerini son derlemeye göre dosya ve satıra çevirir */
  async cokmeCoz(satirlar: string[]): Promise<CokmeCozumu> {
    const adresler = cokmeAdresleri(satirlar)
    if (!adresler.length) return { kareler: [], neden: 'Seri çıktıda çözülecek bir çökme adresi yok.' }
    const d = this.sonDerleme
    if (!d) return { kareler: [], neden: 'Önce projeyi derleyin ya da yükleyin; adresler o derlemeye göre çözülür.' }
    const cikti = await new Promise<string>((resolve) => {
      execFile(d.addr2line, ['-pfiaC', '-e', d.elf, ...adresler], { timeout: 20_000, windowsHide: true }, (hata, stdout) =>
        resolve(hata ? '' : stdout)
      )
    })
    const kareler = addr2lineCiktisi(cikti)
    return kareler.length
      ? { kareler }
      : { kareler, neden: 'Adresler bu derlemeyle eşleşmedi. Karttaki program farklı olabilir; yeniden yükleyin.' }
  }

  /** Kart paketindeki bilinen bir hataya karşı gerekiyorsa seçenek ekler; derleme ve yükleme aynısını kullanır */
  private async etkinFqbn(fqbn: string): Promise<{ fqbn: string; not?: string }> {
    return this.ortam ? psramGuvenliFqbn(this.ortam.dataDir, fqbn) : { fqbn }
  }

  private async compileOnarimli(
    sketchPath: string,
    fqbn: string,
    operationId: string,
    onLog?: (satir: string) => void,
    outputDir?: string
  ): Promise<CompileResult> {
    const ilkSonuc = await this.compileBirKez(sketchPath, fqbn, operationId, onLog, outputDir)
    // Bilinen "hedefe-özel bits/ başlığı bulunamadı" toolchain sorununa
    // (bkz. toolchainHeaderFix.ts) rastlanırsa: otomatik onar ve derlemeyi
    // bir kez daha dene. Kullanıcı hiçbir şey yapmadan sorun kendiliğinden
    // giderilmiş olur.
    const hataMetni = ilkSonuc.log + (ilkSonuc.topLevelError ?? '') + ilkSonuc.errors.map((h) => h.hamMetin).join('\n')
    if (!ilkSonuc.success && this.ortam && baslikEksikligiDeseniMi(hataMetni)) {
      const onarilan = await tumToolchainBaslikYollariniOnar(this.ortam.dataDir).catch(() => 0)
      if (onarilan > 0) {
        onLog?.(`Bilinen bir toolchain başlık sorunu tespit edildi, ${onarilan} dosya onarıldı; derleme tekrar deneniyor...`)
        return this.compileBirKez(sketchPath, fqbn, operationId, onLog, outputDir)
      }
    }
    return ilkSonuc
  }

  private async compileBirKez(
    sketchPath: string,
    fqbn: string,
    operationId: string,
    onLog?: (satir: string) => void,
    outputDir?: string
  ): Promise<CompileResult> {
    const args = ['compile', '--fqbn', fqbn, sketchPath, '--warnings', 'all', '--verbose']
    if (outputDir) args.push('--output-dir', outputDir)
    const { stdout, stderr, kod } = await this.calistirVeIzle(
      args,
      operationId,
      onLog && ((satir) => {
        const temiz = canliGunlukIcinSuz(satir)
        if (temiz) onLog(temiz)
      }),
      false
    )
    const hatalar = stderrdenHatalariCikar(stderr)
    const basarili = kod === 0
    const log = ansiTemizle([stdout, stderr].filter(Boolean).join('\n'))
    return {
      success: basarili,
      errors: hatalar,
      log,
      boyut: basarili ? boyutuAyikla(log) : undefined,
      topLevelError:
        !basarili && hatalar.length === 0 ? ilkSatir(stderr) || ilkSatir(stdout) || 'Derleme başarısız oldu' : undefined
    }
  }

  /**
   * Karta yükler (yalnızca flash adımı). **Not:** arduino-cli'nin `upload`
   * komutu kendi başına ASLA derlemez — yalnızca önceden derlenmiş
   * (önbellekteki) binary'i arar, bulamazsa "Compiled sketch not found"
   * hatasıyla başarısız olur (ölçülerek doğrulandı). Bu yüzden "Yükle"nin
   * her zaman taze bir derlemeyle başlaması gerekliliği bilerek burada
   * DEĞİL, çağıran katmanda (bkz. arduinoCliIpc.ts) sağlanır: böylece seri
   * port yalnızca bu kısa flash adımı için kapatılır, olası uzun süren
   * derleme adımı boyunca Seri Monitör kullanılabilir kalır.
   */
  async upload(
    sketchPath: string,
    fqbn: string,
    port: string,
    operationId: string,
    onLog?: (satir: string) => void
  ): Promise<UploadResult> {
    const etkin = await this.etkinFqbn(fqbn)
    if (stm32Mi(etkin.fqbn)) {
      if (/^dfu:/i.test(port)) return this.dfuYukle(sketchPath, operationId, onLog)
      return this.stm32Yukle(sketchPath, etkin.fqbn, operationId, onLog)
    }
    const { stdout, stderr, kod } = await this.calistirVeIzle(
      ['upload', '-p', port, '--fqbn', etkin.fqbn, sketchPath, '--verbose'],
      operationId,
      onLog && ((satir) => {
        const temiz = canliGunlukIcinSuz(satir)
        if (temiz) onLog(temiz)
      }),
      false
    )
    const basarili = kod === 0
    const log = ansiTemizle([stdout, stderr].filter(Boolean).join('\n'))
    // Linux'ta dialout grubunda olmayan kullanıcıya çözümü göster (izin hatası log'un içinde olabilir)
    const izinIpucu = !basarili ? seriIzinIpucu(log) : null
    const anaHata = ilkSatir(stderr) || ilkSatir(stdout) || 'Yükleme başarısız oldu'
    return {
      success: basarili,
      log: izinIpucu ? `${log}\n\n${izinIpucu}` : log,
      topLevelError: !basarili ? (izinIpucu ? `${anaHata}\n${izinIpucu}` : anaHata) : undefined
    }
  }
}

const PSRAM_UYARISI =
  'Bu kart paketinde PSRAM açıkken Wi-Fi bağlanmıyor ve kart kararsız çalışabiliyor; bu yüzden varsayılan olarak kapalıdır.'

/** JSON.parse'ı hata fırlatmadan dener; başarısız olursa null döner */
function bunuJsonYap<T>(metin: string): T | null {
  const aday = metin.trim()
  if (!aday) return null
  try {
    return JSON.parse(aday) as T
  } catch {
    return null
  }
}
