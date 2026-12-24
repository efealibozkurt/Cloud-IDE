import { promises as fs } from 'fs'
import { join } from 'path'
import { fqbnSecenekleriniAyir, fqbnSecenekleriyle } from '@shared/boardFqbn'

/**
 * Kart kimlik kartı: seçili kartın GERÇEK pin adlarını, dahili donanımını ve çekirdek
 * API'sini, kullanıcının makinesinde kurulu kart paketinden (boards.txt + variants/<v>/pins_arduino.h
 * + çekirdek başlıkları + gömülü kütüphaneler) okur.
 *
 * Elle yazılmış profiller ezberden yazılır ve eskir (ör. hiç var olmayan `D_RGB` makrosu); bu kart
 * ise derleyicinin göreceği tanımların aynısıdır. Okunamazsa null döner ve ajan eski profille devam eder.
 */

export interface PinDegeri {
  /** Fiziksel GPIO / pin numarası; çözülemediyse null */
  gpio: number | null
  /** ESP32 "sanal" pini (SOC_GPIO_PIN_COUNT + n): adreslenebilir RGB LED'i işaret eder */
  sanal: boolean
}

export interface KutuphaneOzeti {
  ad: string
  basliklar: string[]
  siniflar: string[]
  /** Sınıfların öne çıkan herkese açık metotları (kısaltılmış) */
  metotlar: string[]
}

export interface KartKimligi {
  fqbn: string
  kartAdi: string
  platform: string
  surum: string
  varyant: string
  mcu?: string
  /** Ad → çözülmüş değer (yalnızca sayıya çözülebilenler) */
  pinler: Map<string, PinDegeri>
  /** Takma ad → hedef ad (ör. RGB_BUILTIN → LED_BUILTIN) */
  takmaAdlar: Map<string, string>
  /** Çekirdekte bildirimi bulunan önemli fonksiyonlar */
  apiVar: string[]
  apiYok: string[]
  kutuphaneler: KutuphaneOzeti[]
  /** Ayrıntı verilmeyen diğer gömülü kütüphane adları */
  digerKutuphaneler: string[]
  /** Çekirdeğin setup()'tan önce OUTPUT yaptığı pin adları (varyantın initVariant() fonksiyonu) */
  acilisPinleri?: string[]
  /** initVariant PSRAM hattını sürüyor ve PSRAM menüden kapatılabiliyor: açıkken bellek bozulur, Wi-Fi bağlanamaz */
  psramCakismasi?: PsramCakismasi
}

export interface PsramCakismasi {
  pin: string
  gpio: number
  /** Kart paketinde seçim yapılmazsa PSRAM açık mı (menünün ilk değeri) */
  varsayilanAcik: boolean
}

/** Çip ailesine göre PSRAM'in CS ve CLK pinleri (ESP-IDF varsayılanları) */
const PSRAM_PINLERI: Record<string, number[]> = { esp32: [16, 17], esp32s2: [26, 30], esp32s3: [26, 30] }

/** Çekirdekte varlığı denetlenen, modellerin sık karıştırdığı fonksiyonlar */
const DENETLENEN_API = [
  'neopixelWrite',
  'rgbLedWrite',
  'temperatureRead',
  'ledcSetup',
  'ledcAttachPin',
  'ledcAttach',
  'ledcWrite',
  'analogWrite',
  'touchRead',
  'hallRead',
  'dacWrite'
]

// ── ayrıştırma (saf fonksiyonlar) ──

export function yorumlariSil(metin: string): string {
  return metin.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '')
}

/** boards.txt içinden tek bir kartın anahtarlarını okur (`<kart>.a.b=değer` → `a.b`) */
export function boardsTxtOku(metin: string, kartId: string): Map<string, string> {
  const sonuc = new Map<string, string>()
  const onek = `${kartId}.`
  for (const satir of metin.split(/\r?\n/)) {
    const s = satir.trim()
    if (!s || s.startsWith('#') || !s.startsWith(onek)) continue
    const esit = s.indexOf('=')
    if (esit < 0) continue
    const anahtar = s.slice(onek.length, esit).trim()
    if (!sonuc.has(anahtar)) sonuc.set(anahtar, s.slice(esit + 1).trim())
  }
  return sonuc
}

/** pins_arduino.h içindeki `static const ... AD = ifade;` ve `#define AD ifade` tanımlarını toplar (ilk tanım geçerli) */
export function pinTanimlariniTopla(baslik: string): Map<string, string> {
  const tanimlar = new Map<string, string>()
  const temiz = yorumlariSil(baslik)
  for (const satir of temiz.split(/\r?\n/)) {
    const sabit = satir.match(/^\s*(?:static\s+)?(?:const\s+)?(?:constexpr\s+)?(?:uint8_t|int|unsigned|uint16_t|uint32_t|int8_t)\s+(?:const\s+)?([A-Za-z_]\w*)\s*=\s*([^;]+);/)
    if (sabit) {
      if (!tanimlar.has(sabit[1])) tanimlar.set(sabit[1], sabit[2].trim())
      continue
    }
    const tanim = satir.match(/^\s*#\s*define\s+([A-Za-z_]\w*)(?![\w(])\s+(.+?)\s*$/)
    if (tanim && tanim[1] !== tanim[2].trim() && !tanimlar.has(tanim[1])) tanimlar.set(tanim[1], tanim[2].trim())
  }
  return tanimlar
}

function ifadeyiSadelestir(ifade: string): string {
  let s = ifade.trim()
  // (uint8_t)(18) gibi tür dönüşümlerini ve dış parantezleri at
  s = s.replace(/\(\s*(?:uint8_t|int|unsigned|uint16_t|uint32_t|int8_t)\s*\)/g, '')
  while (/^\(.*\)$/.test(s)) s = s.slice(1, -1).trim()
  return s
}

/** Tanım tablosundaki bir adı sayıya çözer; takma ad zincirlerini izler */
export function pinCoz(ad: string, tanimlar: Map<string, string>, derinlik = 0): PinDegeri | null {
  if (derinlik > 8) return null
  const ham = tanimlar.get(ad)
  if (ham === undefined) return null
  const s = ifadeyiSadelestir(ham)
  if (/^\d+$/.test(s)) return { gpio: Number(s), sanal: false }
  const sanal = s.match(/^SOC_GPIO_PIN_COUNT\s*\+\s*\(?\s*(\d+)\s*\)?$/)
  if (sanal) return { gpio: Number(sanal[1]), sanal: true }
  if (/^[A-Za-z_]\w*$/.test(s)) return pinCoz(s, tanimlar, derinlik + 1)
  return null
}

/**
 * Varyant .cpp kaynağındaki initVariant() fonksiyonunun OUTPUT yaptığı pinleri bulur: doğrudan
 * `pinMode(AD, OUTPUT)` ya da bir pin dizisi üzerinde döngüyle `pinMode(DIZI[i], OUTPUT)`.
 */
export function acilistaSurulenPinAdlari(kaynak: string): string[] {
  const temiz = yorumlariSil(kaynak)
  const bas = /\binitVariant\s*\([^)]*\)\s*\{/.exec(temiz)
  if (!bas) return []
  let derinlik = 1
  let i = bas.index + bas[0].length
  const govdeBasi = i
  for (; i < temiz.length && derinlik > 0; i++) {
    if (temiz[i] === '{') derinlik++
    else if (temiz[i] === '}') derinlik--
  }
  const govde = temiz.slice(govdeBasi, i)
  const adlar = new Set<string>()
  for (const m of govde.matchAll(/\bpinMode\s*\(\s*(\w+)\s*(\[[^\]]*\])?\s*,\s*OUTPUT\s*\)/g)) {
    if (!m[2]) {
      adlar.add(m[1])
      continue
    }
    const dizi = temiz.match(new RegExp(`\\b${m[1]}\\s*\\[[^\\]]*\\]\\s*=\\s*\\{([^}]*)\\}`))
    for (const oge of dizi?.[1].split(',') ?? []) if (oge.trim()) adlar.add(oge.trim())
  }
  return [...adlar]
}

const GURULTU =/^(USB_|ARDUINO_|NUM_|EXTERNAL_|SOC_|Pins_Arduino|digitalPin|analogInput|portOutput|portInput|portMode|NOT_|PIN_WIRE|PIN_SPI|PIN_A\d|RGB_BRIGHTNESS|LED_BUILTIN_RX|LED_BUILTIN_TX|SERIAL_PORT|PIN_SERIAL|WIRE_|SPI_INTERFACES|TOUCH_)/

export function pinleriAyikla(tanimlar: Map<string, string>): { pinler: Map<string, PinDegeri>; takmaAdlar: Map<string, string> } {
  const pinler = new Map<string, PinDegeri>()
  const takmaAdlar = new Map<string, string>()
  for (const [ad, ham] of tanimlar) {
    if (GURULTU.test(ad)) continue
    const deger = pinCoz(ad, tanimlar)
    if (!deger) continue
    const s = ifadeyiSadelestir(ham)
    if (/^[A-Za-z_]\w*$/.test(s) && !GURULTU.test(s) && tanimlar.has(s)) takmaAdlar.set(ad, s)
    else pinler.set(ad, deger)
  }
  return { pinler, takmaAdlar }
}

const METOT_DESENI =
  /^\s*(?:virtual\s+)?(?:static\s+)?[A-Za-z_][\w:<>*&\s]*?\s+\**&?\s*((?:begin|read|get|set|write|calc|update|start|stop|init|available|enable|disable|measure)\w*)\s*\(/gm

/** X/Y/Z ekseni gibi yalnızca son harfi değişen adları birleştirir: readAccelX, readAccelY → readAccelX/Y */
function eksenleriBirlestir(adlar: string[]): string[] {
  const sonuc: string[] = []
  const gruplar = new Map<string, string[]>()
  for (const ad of adlar) {
    const m = ad.match(/^(.*[a-z])([XYZ])$/)
    if (m) {
      if (!gruplar.has(m[1])) {
        gruplar.set(m[1], [])
        sonuc.push(`\u0000${m[1]}`)
      }
      gruplar.get(m[1])!.push(m[2])
    } else sonuc.push(ad)
  }
  return sonuc.map((s) => (s.startsWith('\u0000') ? `${s.slice(1)}${gruplar.get(s.slice(1))!.join('/')}` : s))
}

/**
 * Başlık metninden `class Ad` ve herkese açık metot adlarını çıkarır. Aynı başlıktaki başka bir
 * sınıfın türetildiği temel sınıfın (ör. LSM6DSMCore) alt düzey metotları atlanır.
 */
export function sinifVeMetotlar(baslik: string): { siniflar: string[]; metotlar: string[] } {
  const temiz = yorumlariSil(baslik)
  const govdeler: Array<{ ad: string; tabanlar: string[]; govde: string }> = []
  for (const m of temiz.matchAll(/^\s*class\s+([A-Za-z_]\w*)\s*(?::([^{;]*))?\{/gm)) {
    const bas = (m.index ?? 0) + m[0].length
    let derinlik = 1
    let i = bas
    for (; i < temiz.length && derinlik > 0; i++) {
      if (temiz[i] === '{') derinlik++
      else if (temiz[i] === '}') derinlik--
    }
    const tabanlar = (m[2] ?? '')
      .split(',')
      .map((t) => t.replace(/\b(public|private|protected|virtual)\b/g, '').trim())
      .filter(Boolean)
    govdeler.push({ ad: m[1], tabanlar, govde: temiz.slice(bas, i) })
  }
  const tabanSiniflar = new Set(govdeler.flatMap((g) => g.tabanlar))
  const metotlar = new Set<string>()
  for (const g of govdeler) {
    if (tabanSiniflar.has(g.ad)) continue
    for (const m of g.govde.matchAll(METOT_DESENI)) metotlar.add(m[1])
  }
  return { siniflar: govdeler.filter((g) => !tabanSiniflar.has(g.ad)).map((g) => g.ad), metotlar: eksenleriBirlestir([...metotlar]) }
}

function surumKarsilastir(a: string, b: string): number {
  const pa = a.split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0)
  const pb = b.split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const f = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (f !== 0) return f
  }
  return 0
}

// ── dosya sisteminden okuma ──

async function oku(yol: string): Promise<string | null> {
  try {
    return await fs.readFile(yol, 'utf-8')
  } catch {
    return null
  }
}

async function klasorler(yol: string): Promise<string[]> {
  try {
    return (await fs.readdir(yol, { withFileTypes: true })).filter((g) => g.isDirectory()).map((g) => g.name)
  } catch {
    return []
  }
}

async function baslikDosyalari(yol: string): Promise<string[]> {
  try {
    return (await fs.readdir(yol, { withFileTypes: true }))
      .filter((g) => g.isFile() && /\.(h|hpp)$/i.test(g.name))
      .map((g) => g.name)
  } catch {
    return []
  }
}

async function kutuphaneleriOku(
  kutuphaneKlasoru: string,
  saglayici: string
): Promise<{ ayrintili: KutuphaneOzeti[]; diger: string[] }> {
  const ayrintili: KutuphaneOzeti[] = []
  const diger: string[] = []
  for (const ad of (await klasorler(kutuphaneKlasoru)).sort((a, b) => a.localeCompare(b))) {
    // Yalnızca kart üreticisine özgü kütüphaneler ayrıntılandırılır (WiFi, Wire gibi standartları model zaten bilir)
    if (!ad.toLowerCase().includes(saglayici.toLowerCase())) {
      diger.push(ad)
      continue
    }
    const kok = join(kutuphaneKlasoru, ad)
    const srcBasliklar = await baslikDosyalari(join(kok, 'src'))
    const basliklar = srcBasliklar.length > 0 ? srcBasliklar : await baslikDosyalari(kok)
    const siniflar: string[] = []
    const metotlar: string[] = []
    for (const b of basliklar) {
      const metin = (await oku(join(kok, srcBasliklar.length > 0 ? 'src' : '', b))) ?? ''
      const r = sinifVeMetotlar(metin)
      siniflar.push(...r.siniflar)
      metotlar.push(...r.metotlar)
    }
    // Sınıfı/metodu olmayan (ör. tamamı yorum satırı) kütüphane ayrıntıya değmez
    if (siniflar.length === 0 && metotlar.length === 0) diger.push(ad)
    else ayrintili.push({ ad, basliklar, siniflar, metotlar: [...new Set(metotlar)] })
  }
  return { ayrintili, diger }
}

async function cekirdekApisiniDenetle(cekirdekKlasoru: string): Promise<{ var: string[]; yok: string[] }> {
  const dosyalar = await baslikDosyalari(cekirdekKlasoru)
  let hepsi = ''
  for (const d of dosyalar) hepsi += yorumlariSil((await oku(join(cekirdekKlasoru, d))) ?? '') + '\n'
  const varOlan: string[] = []
  const yok: string[] = []
  for (const f of DENETLENEN_API) {
    if (new RegExp(`\\b${f}\\s*\\(`).test(hepsi)) varOlan.push(f)
    else yok.push(f)
  }
  return { var: varOlan, yok }
}

const onbellek = new Map<string, Promise<KartKimligi | null>>()

/**
 * Kurulu çekirdekten kart kimliğini okur. `dataDir` arduino-cli'nin veri klasörüdür
 * (`packages/<sağlayıcı>/hardware/<mimari>/<sürüm>`). Bulunamazsa null.
 */
export async function kartKimligiOku(dataDir: string, fqbn: string): Promise<KartKimligi | null> {
  const [saglayici, mimari, kartId] = (fqbn || '').split(':')
  if (!saglayici || !mimari || !kartId) return null
  const platformKoku = join(dataDir, 'packages', saglayici, 'hardware', mimari)
  const surumler = (await klasorler(platformKoku)).sort(surumKarsilastir)
  const surum = surumler[surumler.length - 1]
  if (!surum) return null
  const anahtar = `${platformKoku}|${surum}|${kartId}`
  let p = onbellek.get(anahtar)
  if (!p) {
    p = kimligiOlustur(join(platformKoku, surum), `${saglayici}:${mimari}:${kartId}`, saglayici, surum).catch(() => null)
    onbellek.set(anahtar, p)
  }
  return p
}

/** Testler ve çekirdek kurulum/güncellemesi sonrası için */
export function kartKimligiOnbelleginiTemizle(): void {
  onbellek.clear()
}

async function kimligiOlustur(
  platformKlasoru: string,
  fqbn: string,
  saglayici: string,
  surum: string
): Promise<KartKimligi | null> {
  const kartId = fqbn.split(':')[2]
  const boards = await oku(join(platformKlasoru, 'boards.txt'))
  if (!boards) return null
  const ozellik = boardsTxtOku(boards, kartId)
  const varyant = ozellik.get('build.variant')
  if (!varyant) return null
  const pinBasligi = await oku(join(platformKlasoru, 'variants', varyant, 'pins_arduino.h'))
  if (!pinBasligi) return null
  const tanimlar = pinTanimlariniTopla(pinBasligi)
  const { pinler, takmaAdlar } = pinleriAyikla(tanimlar)
  const { acilisPinleri, psramCakismasi } = await acilisPinleriniOku(join(platformKlasoru, 'variants', varyant), tanimlar, ozellik)
  const api = await cekirdekApisiniDenetle(join(platformKlasoru, 'cores', ozellik.get('build.core') || 'arduino'))
  const kut = await kutuphaneleriOku(join(platformKlasoru, 'libraries'), saglayici)
  return {
    fqbn,
    kartAdi: ozellik.get('name') ?? kartId,
    platform: fqbn.split(':').slice(0, 2).join(':'),
    surum,
    varyant,
    mcu: ozellik.get('build.mcu'),
    pinler,
    takmaAdlar,
    apiVar: api.var,
    apiYok: api.yok,
    kutuphaneler: kut.ayrintili,
    digerKutuphaneler: kut.diger,
    acilisPinleri,
    psramCakismasi
  }
}

/** Varyantın initVariant()'ta sürdüğü pinleri ve bunların PSRAM hattıyla çakışıp çakışmadığını okur */
async function acilisPinleriniOku(
  varyantKlasoru: string,
  tanimlar: Map<string, string>,
  ozellik: Map<string, string>
): Promise<{ acilisPinleri?: string[]; psramCakismasi?: PsramCakismasi }> {
  const dosyalar = await fs.readdir(varyantKlasoru).catch(() => [] as string[])
  const adlar: string[] = []
  for (const d of dosyalar.filter((x) => /\.(cpp|c)$/i.test(x))) {
    adlar.push(...acilistaSurulenPinAdlari((await oku(join(varyantKlasoru, d))) ?? ''))
  }
  if (adlar.length === 0) return {}
  // PSRAM'i menüden kapatılamayan kartta yapılacak bir şey yok
  if (!ozellik.has('menu.PSRAM.disabled')) return { acilisPinleri: adlar }
  const psram = PSRAM_PINLERI[ozellik.get('build.mcu') ?? ''] ?? []
  for (const ad of adlar) {
    const g = /^\d+$/.test(ad) ? Number(ad) : (pinCoz(ad, tanimlar)?.gpio ?? null)
    if (g !== null && psram.includes(g)) {
      const ilkSecenek = [...ozellik.keys()].find((a) => /^menu\.PSRAM\.[^.]+$/.test(a))
      return { acilisPinleri: adlar, psramCakismasi: { pin: ad, gpio: g, varsayilanAcik: ilkSecenek !== 'menu.PSRAM.disabled' } }
    }
  }
  return { acilisPinleri: adlar }
}

/**
 * PSRAM çakışması olan kartta derleme/yükleme FQBN'si. Seçenek verilmemiş ve paket PSRAM'i açık getiriyorsa `PSRAM=disabled` eklenir;
 * kullanıcının açık seçimi korunur, yalnızca uyarılır. `not` derleme günlüğüne yazılır.
 */
export async function psramGuvenliFqbn(dataDir: string, fqbn: string): Promise<{ fqbn: string; not?: string }> {
  const k = await kartKimligiOku(dataDir, fqbn)
  if (!k?.psramCakismasi) return { fqbn }
  const secenekler = fqbnSecenekleriniAyir(fqbn)
  const neden = `${k.kartAdi} (çekirdek ${k.surum}) açılışta PSRAM hattını (GPIO ${k.psramCakismasi.gpio}) sürüyor; PSRAM açıkken Wi-Fi bağlanmaz`
  if (!secenekler.PSRAM) {
    if (!k.psramCakismasi.varsayilanAcik) return { fqbn }
    return {
      fqbn: fqbnSecenekleriyle(fqbn, { ...secenekler, PSRAM: 'disabled' }),
      not: `Not: ${neden}. Bu yüzden PSRAM kapalı derleniyor (Kart ayarlarından değiştirilebilir).`
    }
  }
  if (secenekler.PSRAM === 'disabled') return { fqbn }
  return { fqbn, not: `UYARI: ${neden}. Kart ayarlarından PSRAM'i "Disabled" yapın.` }
}

// ── metne dökme ──

/** Bir adı ve onu işaret eden tüm takma adları "AD (= A, B)" biçiminde verir */
function adVeTakmaAdlar(k: KartKimligi, ad: string): string {
  const takma = [...k.takmaAdlar].filter(([, hedef]) => hedef === ad).map(([a]) => a)
  // İkinci derece takma adlar (BOOT → GPKEY → ...) da dahil
  for (const t of [...takma]) {
    for (const [a, hedef] of k.takmaAdlar) if (hedef === t && !takma.includes(a)) takma.push(a)
  }
  return takma.length > 0 ? `${ad} (= ${takma.join(', ')})` : ad
}

/** Ad bir takma adsa hedefini de gösterir: "LEDB (= LED_BUILTIN)" */
function adGosterimi(k: KartKimligi, ad: string): string {
  const hedef = k.takmaAdlar.get(ad)
  return hedef ? `${ad} (= ${hedef})` : adVeTakmaAdlar(k, ad)
}

function gpio(k: KartKimligi, ad: string): number | null {
  const hedef = k.takmaAdlar.get(ad) ?? ad
  return k.pinler.get(hedef)?.gpio ?? k.pinler.get(ad)?.gpio ?? null
}

function adlar(k: KartKimligi): Set<string> {
  return new Set([...k.pinler.keys(), ...k.takmaAdlar.keys()])
}

export interface McuPinKisitlari {
  flash: ReadonlySet<number>
  sadeceGiris: ReadonlySet<number>
  strapping: ReadonlySet<number>
  usb: ReadonlySet<number>
}

export interface KartPinAnalizi {
  /** Kartta tanımlı numaralı dijital makrolar (D0..Dn; yoksa PA* veya GP*) */
  dijitalMakrolar: Array<{ ad: string; gpio: number }>
  /** Harici modüller (CS, RST, DIO0, UART) için önerilen çakışmasız pin adları (en fazla 6) */
  guvenliPinler: string[]
  /** Kartta dışarı çıkarılmış ama yalnızca giriş (output/CS/RST yapılamaz) olan pinler */
  sadeceGirisPinler: string[]
  /** ESP32 ailesinde standart VSPI (MOSI=23, MISO=19, SCK=18) dışında özel SPI pinleri var mı */
  ozelSpi: boolean
}

const BOS_KUME: ReadonlySet<number> = new Set()

/** Çip ailesine göre flash, yalnızca giriş, strapping ve yerel USB pin kısıtlarını döner */
export function mcuPinKisitlari(mcu?: string): McuPinKisitlari {
  const m = (mcu ?? '').toLowerCase().trim()
  if (m === 'esp32') {
    return {
      flash: new Set([6, 7, 8, 9, 10, 11]),
      sadeceGiris: new Set([34, 35, 36, 37, 38, 39]),
      strapping: new Set([0, 2, 5, 12, 15]),
      usb: BOS_KUME
    }
  }
  if (m === 'esp32s2') {
    return {
      flash: new Set([26, 27, 28, 29, 30, 31, 32]),
      sadeceGiris: new Set([46]),
      strapping: new Set([0, 45, 46]),
      usb: new Set([19, 20])
    }
  }
  if (m === 'esp32s3') {
    return {
      flash: new Set([26, 27, 28, 29, 30, 31, 32]),
      sadeceGiris: BOS_KUME,
      strapping: new Set([0, 3, 45, 46]),
      usb: new Set([19, 20])
    }
  }
  if (m === 'esp32c3') {
    return {
      flash: new Set([12, 13, 14, 15, 16, 17]),
      sadeceGiris: BOS_KUME,
      strapping: new Set([2, 8, 9]),
      usb: new Set([18, 19])
    }
  }
  if (m === 'esp8266') {
    return {
      flash: new Set([6, 7, 8, 9, 10, 11]),
      sadeceGiris: BOS_KUME,
      strapping: new Set([0, 2, 15]),
      usb: BOS_KUME
    }
  }
  return { flash: BOS_KUME, sadeceGiris: BOS_KUME, strapping: BOS_KUME, usb: BOS_KUME }
}

/** Verilen GPIO numarası için kart üstü etiketi (D*, A*, PA* veya GP*) bulur */
export function gpioIcinKartEtiketi(k: KartKimligi, gpioNo: number): string | null {
  const adaylar = [...k.pinler.entries()]
    .filter(([, v]) => !v.sanal && v.gpio === gpioNo)
    .map(([ad]) => ad)
  if (adaylar.length === 0) return null

  const d = adaylar.filter((a) => /^D\d+$/.test(a)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
  if (d.length > 0) return d[0]

  const a = adaylar.filter((x) => /^A\d+$/.test(x)).sort((x, y) => Number(x.slice(1)) - Number(y.slice(1)))
  if (a.length > 0) return a[0]

  const diger = adaylar.filter((x) => /^(?:P[A-Z]\d+|GP\d+)$/.test(x)).sort((x, y) => x.localeCompare(y, undefined, { numeric: true }))
  return diger[0] ?? null
}

/** Kartın dijital makrolarını, güvenli boş pinlerini, yalnızca giriş pinlerini ve özel SPI durumunu analiz eder */
export function kartPinAnalizi(k: KartKimligi): KartPinAnalizi {
  const dPinler = [...k.pinler.entries()]
    .filter(([ad, v]) => !v.sanal && v.gpio !== null && /^D\d+$/.test(ad))
    .sort(([a], [b]) => Number(a.slice(1)) - Number(b.slice(1)))
    .map(([ad, v]) => ({ ad, gpio: v.gpio as number }))

  const dijitalMakrolar =
    dPinler.length > 0
      ? dPinler
      : [...k.pinler.entries()]
          .filter(([ad, v]) => !v.sanal && v.gpio !== null && /^(?:P[A-Z]\d+|GP\d+)$/.test(ad))
          .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
          .map(([ad, v]) => ({ ad, gpio: v.gpio as number }))

  const kisit = mcuPinKisitlari(k.mcu)
  const mesgulGpio = new Set<number>()
  const sabitMesgulAdlar = new Set([
    'LED_BUILTIN',
    'LEDR',
    'LEDG',
    'LEDB',
    'GPKEY',
    'KEY_BUILTIN',
    'BUILTIN_KEY',
    'USER_BTN',
    'BOOT',
    'TX',
    'RX',
    'SDA',
    'SCL',
    'MOSI',
    'MISO',
    'SCK',
    'SS'
  ])
  for (const [ad, v] of k.pinler) {
    if (v.gpio === null) continue
    if (sabitMesgulAdlar.has(ad) || /^(?:IMU|MIC|CAM|SD_)/.test(ad)) {
      mesgulGpio.add(v.gpio)
    }
  }
  for (const ad of sabitMesgulAdlar) {
    const g = gpio(k, ad)
    if (g !== null) mesgulGpio.add(g)
  }

  const guvenliPinler: string[] = []
  const gorulenGpio = new Set<number>()
  for (const p of dijitalMakrolar) {
    if (guvenliPinler.length >= 6) break
    if (gorulenGpio.has(p.gpio)) continue
    if (kisit.flash.has(p.gpio) || kisit.sadeceGiris.has(p.gpio) || kisit.usb.has(p.gpio) || kisit.strapping.has(p.gpio) || mesgulGpio.has(p.gpio)) {
      continue
    }
    gorulenGpio.add(p.gpio)
    guvenliPinler.push(p.ad)
  }

  if (guvenliPinler.length < 3) {
    for (const p of dijitalMakrolar) {
      if (guvenliPinler.length >= 6) break
      if (gorulenGpio.has(p.gpio)) continue
      if (p.gpio === 0 || kisit.flash.has(p.gpio) || kisit.sadeceGiris.has(p.gpio) || kisit.usb.has(p.gpio) || mesgulGpio.has(p.gpio)) {
        continue
      }
      gorulenGpio.add(p.gpio)
      guvenliPinler.push(p.ad)
    }
  }

  const sadeceGirisPinler: string[] = []
  const gorulenGiris = new Set<number>()
  for (const [, v] of k.pinler) {
    if (v.sanal || v.gpio === null || gorulenGiris.has(v.gpio) || !kisit.sadeceGiris.has(v.gpio)) continue
    gorulenGiris.add(v.gpio)
    const etiket = gpioIcinKartEtiketi(k, v.gpio)
    sadeceGirisPinler.push(etiket ? `${etiket} (GPIO ${v.gpio})` : `GPIO ${v.gpio}`)
  }

  const mosi = gpio(k, 'MOSI')
  const miso = gpio(k, 'MISO')
  const sck = gpio(k, 'SCK')
  const ozelSpi =
    k.platform.toLowerCase().includes('esp32') &&
    mosi !== null &&
    miso !== null &&
    sck !== null &&
    (mosi !== 23 || miso !== 19 || sck !== 18)

  return { dijitalMakrolar, guvenliPinler, sadeceGirisPinler, ozelSpi }
}

/**
 * Kart kimliğini sistem prompt'una girecek metne döker. `kisa`: küçük bağlamlı yerel modeller için
 * yalnızca LED, buton, hatlar, donanım ve API (pin listeleri ve standart kütüphaneler atlanır).
 */
export function kartKimligiMetni(k: KartKimligi, secenek: { kisa?: boolean } = {}): string {
  const kisa = secenek.kisa === true
  const s: string[] = []
  const tum = adlar(k)
  const analiz = kartPinAnalizi(k)
  s.push(
    `[KART KİMLİĞİ: ${k.kartAdi} (${k.fqbn}) — kurulu çekirdekten okundu: ${k.platform} ${k.surum}, varyant ${k.varyant}${k.mcu ? `, çip ${k.mcu}` : ''}]`
  )
  s.push(
    'Bu bilgiler derleyicinin göreceği tanımların aynısıdır ve aşağıdaki genel profille çelişirse BUNLAR geçerlidir. ' +
      'Burada geçmeyen bir pin/LED/buton makrosu bu kartta TANIMLI DEĞİLDİR; uydurma (ör. D_RGB yoktur).'
  )

  // En başta: kırpılan profilde de kalsın
  if (k.psramCakismasi) {
    const { pin, gpio: no } = k.psramCakismasi
    s.push(
      `- ⚠ PSRAM: bu çekirdek sürümü açılışta PSRAM hattını (${pin}, GPIO ${no}) sürüyor. PSRAM AÇIKKEN Wi-Fi bağlanmaz (kopma sebebi 15) ve bellek bozulabilir. ` +
        'IDE bu kartı varsayılan olarak PSRAM=disabled derler: açma, ps_malloc/psramFound kullanma. Aynı belirtide sorun kodda değil bu ayardadır.'
    )
  }

  // Dahili LED
  const led = k.pinler.get('LED_BUILTIN')
  const ayrikRgb = tum.has('LEDR') && tum.has('LEDG') && tum.has('LEDB')
  if (led?.sanal) {
    const fonk = k.apiVar.includes('rgbLedWrite') ? 'rgbLedWrite' : 'neopixelWrite'
    s.push(
      `- Dahili LED: ${adVeTakmaAdlar(k, 'LED_BUILTIN')} TEK bir adreslenebilir RGB LED'dir (WS2812 tipi), fiziksel GPIO ${led.gpio}; LED_BUILTIN "sanal" bir pindir (SOC_GPIO_PIN_COUNT + ${led.gpio}). ` +
        `Renk vermek için: ${fonk}(RGB_BUILTIN, kirmizi, yesil, mavi) (0-255). digitalWrite(LED_BUILTIN, HIGH/LOW) beyaz yakar/söndürür. ` +
        `Adafruit_NeoPixel kullanılacaksa pin olarak ${led.gpio} verilmeli, sanal pin DEĞİL.`
    )
  } else if (ayrikRgb) {
    s.push(
      `- Dahili LED: 3 ayrı renkli LED: kırmızı LEDR = GPIO ${gpio(k, 'LEDR')}, yeşil LEDG = GPIO ${gpio(k, 'LEDG')}, mavi ${adGosterimi(k, 'LEDB')} = GPIO ${gpio(k, 'LEDB')}. ` +
        'Her biri digitalWrite (aç/kapa) ya da PWM ile ayrı sürülür; adreslenebilir DEĞİLDİR, neopixelWrite/Adafruit_NeoPixel KULLANMA.'
    )
  } else if (led) {
    s.push(`- Dahili LED: ${adVeTakmaAdlar(k, 'LED_BUILTIN')} = pin ${led.gpio}.`)
  } else {
    s.push('- Dahili LED: varyant dosyasında LED_BUILTIN tanımlı değil.')
  }

  // Dahili buton
  const butonAdi = ['GPKEY', 'KEY_BUILTIN', 'BUILTIN_KEY', 'USER_BTN', 'BOOT'].find((a) => k.pinler.has(a))
  if (butonAdi) {
    s.push(
      `- Dahili buton: ${adVeTakmaAdlar(k, butonAdi)} = GPIO ${gpio(k, butonAdi)}. pinMode(${butonAdi}, INPUT_PULLUP); basılıyken LOW okunur.`
    )
  }

  // Haberleşme hatları
  const hat = (etiket: string, isimler: string[]): string | null => {
    const v = isimler
      .map((a) => ({ a, g: gpio(k, a) }))
      .filter((x): x is { a: string; g: number } => x.g !== null)
      .map(({ a, g }) => {
        const kartEtiket = gpioIcinKartEtiketi(k, g)
        return `${a} ${g}${kartEtiket && kartEtiket !== a ? ` (= ${kartEtiket})` : ''}`
      })
    return v.length > 0 ? `${etiket}: ${v.join(', ')}` : null
  }
  const hatlar = [
    hat('I2C', ['SDA', 'SCL']),
    hat('SPI', ['MOSI', 'MISO', 'SCK', 'SS']),
    hat('Seri', ['TX', 'RX'])
  ].filter(Boolean)
  if (hatlar.length > 0) s.push(`- ${hatlar.join(' | ')} (Wire.begin() bu varsayılan SDA/SCL'yi kullanır)`)
  if (analiz.ozelSpi) {
    s.push(
      "  * Bu kartın SPI pinleri standart ESP32'den farklıdır; SPI modüllerde (LoRa, SD, RF24 vb.) SPI.begin(SCK, MISO, MOSI, SS) ile kart pinlerini açıkça başlat."
    )
  }

  if (analiz.dijitalMakrolar.length >= 2) {
    s.push(
      `- Pin adı kuralı: Bu kartta kart üstü pin makroları (${analiz.dijitalMakrolar[0].ad}..${analiz.dijitalMakrolar[analiz.dijitalMakrolar.length - 1].ad}) tanımlıdır; kodda ham GPIO numarası (32, 33 vb.) yerine bu makroları (veya MOSI/MISO/SCK/SS/SDA/SCL) kullan.`
    )
  }
  if (analiz.guvenliPinler.length > 0) {
    s.push(`- Harici modül (CS/RST/DIO0/UART) için güvenli boş pinler: ${analiz.guvenliPinler.join(', ')}.`)
  }
  if (analiz.sadeceGirisPinler.length > 0) {
    s.push(`- Yalnızca giriş (çıkış/CS/RST/SPI yapılamaz): ${analiz.sadeceGirisPinler.join(', ')}.`)
  }

  // Numaralı pin grupları
  const grup = (desen: RegExp): string =>
    [...k.pinler]
      .filter(([a]) => desen.test(a))
      .sort(([a], [b]) => Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, '')))
      .map(([a, v]) => `${a}=${v.gpio}`)
      .join(' ')
  const dijital = grup(/^D\d+$/)
  const analog = grup(/^A\d+$/)
  if (dijital && !kisa) s.push(`- Dijital pin adları (ad=GPIO): ${dijital}`)
  if (analog && !kisa) s.push(`- Analog pin adları: ${analog}`)

  if (k.acilisPinleri?.length && !kisa) {
    s.push(
      `- Açılışta çekirdek (initVariant) setup()'tan önce şu pinleri OUTPUT LOW yapar: ${k.acilisPinleri.join(' ')}. Bunlardan birine sensör/buton bağlıysa setup()'ta pinMode ile yeniden ayarla.`
    )
  }

  // Dahili çevre birimleri (pin adlarından)
  const onekli = (on: string): string[] => [...k.pinler.keys()].filter((a) => a.startsWith(on))
  const cevre: string[] = []
  if (onekli('IMU').length > 0) cevre.push(`dahili IMU (${onekli('IMU').map((a) => `${a}=${gpio(k, a)}`).join(', ')}; I2C)`)
  if (onekli('MIC').length > 0) cevre.push(`dahili mikrofon (${onekli('MIC').map((a) => `${a}=${gpio(k, a)}`).join(', ')})`)
  if (onekli('CAM').length > 0) cevre.push(`kamera konnektörü (${onekli('CAM').length} CAM* pini)`)
  if (cevre.length > 0) s.push(`- Kart üzerindeki donanım: ${cevre.join('; ')}.`)

  const kullanildi = new Set<string>([
    'LED_BUILTIN', 'LEDR', 'LEDG', 'LEDB', 'SDA', 'SCL', 'MOSI', 'MISO', 'SCK', 'SS', 'TX', 'RX',
    ...(butonAdi ? [butonAdi] : [])
  ])
  const digerPinler = [...k.pinler]
    .filter(([a]) => !kullanildi.has(a) && !/^(D|A)\d+$/.test(a) && !a.startsWith('IMU') && !a.startsWith('MIC') && !a.startsWith('CAM'))
    .map(([a, v]) => `${a}=${v.gpio}`)
  if (digerPinler.length > 0 && !kisa) s.push(`- Diğer tanımlar: ${digerPinler.join(' ')}`)

  // Çekirdek API
  const apiNotlari: string[] = []
  if (k.apiVar.length > 0) apiNotlari.push(`VAR: ${k.apiVar.join(', ')}`)
  const onemliYok = k.apiYok.filter((f) => ['rgbLedWrite', 'neopixelWrite', 'ledcAttach', 'ledcSetup', 'analogWrite', 'temperatureRead'].includes(f))
  if (onemliYok.length > 0) apiNotlari.push(`YOK (çağırma, derlenmez): ${onemliYok.join(', ')}`)
  if (apiNotlari.length > 0) s.push(`- Çekirdek API (${k.platform} ${k.surum}): ${apiNotlari.join(' | ')}`)
  if (k.apiVar.includes('ledcSetup') && !k.apiVar.includes('ledcAttach')) {
    s.push('  * PWM eski (2.x) LEDC API ile: ledcSetup(kanal, frekans, çözünürlük); ledcAttachPin(pin, kanal); ledcWrite(kanal, değer).')
  } else if (k.apiVar.includes('ledcAttach') && !k.apiVar.includes('ledcSetup')) {
    s.push('  * PWM yeni (3.x) LEDC API ile: ledcAttach(pin, frekans, çözünürlük); ledcWrite(pin, değer).')
  }
  if (k.apiVar.includes('temperatureRead')) {
    s.push('  * temperatureRead() mikrodenetleyici ÇİPİNİN iç sıcaklığını verir; ortam/oda sıcaklığı ölçmez.')
  }

  // Gömülü kütüphaneler
  if (k.kutuphaneler.length > 0) {
    const satirlar = k.kutuphaneler.map((l) => {
      const inc = l.basliklar.map((b) => `#include "${b}"`).join(', ')
      const sinif = l.siniflar.length > 0 ? `; sınıf: ${l.siniflar.join(', ')}` : ''
      const metot = l.metotlar.length > 0 ? `; metotlar: ${l.metotlar.slice(0, 18).join(', ')}` : ''
      return `  * ${l.ad}: ${inc || '(başlık yok)'}${sinif}${metot}`
    })
    s.push(`- Kart paketiyle GELEN kütüphaneler (kurulum gerekmez):\n${satirlar.join('\n')}`)
  }
  if (k.digerKutuphaneler.length > 0 && !kisa) s.push(`- Diğer gömülü kütüphaneler: ${k.digerKutuphaneler.join(', ')}`)

  return s.join('\n')
}
