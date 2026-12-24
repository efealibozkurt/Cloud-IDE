import { createHash, randomBytes } from 'crypto'
import { createSocket } from 'dgram'
import { mkdtemp, readdir, readFile, rm, stat } from 'fs/promises'
import { request as httpRequest } from 'http'
import { createServer, type Socket } from 'net'
import { tmpdir } from 'os'
import { basename, join } from 'path'
import Bonjour from 'bonjour-service'
import { firmwareBinSec, otaHedefDogrula, ozelIpv4Mu } from '@shared/otaTespit'
import type { OtaDevice, OtaProgressEvent, OtaResult, OtaStartParams, OtaTargetType } from '@shared/types'
import type { ArduinoCliService } from './ArduinoCliService'
import type { SecretsService } from './SecretsService'

const MAKS_BIN_BOYUTU = 16 * 1024 * 1024 // 16 MB
const PARCA_BOYUTU = 1460
const OTA_CMD_FLASH = 0
const OTA_CMD_SPIFFS = 100
const OTA_CMD_AUTH = 200

class OtaIptalHatasi extends Error {
  constructor() {
    super('OTA yüklemesi iptal edildi')
    this.name = 'OtaIptalHatasi'
  }
}

export interface OtaSecenekleri {
  /** Yalnızca otomatik birim testlerinde loopback (127.0.0.1) izin vermek için true yapılır. */
  allowLoopback?: boolean
}

function md5(veri: string | Buffer): string {
  return createHash('md5').update(veri).digest('hex')
}

function portDogrula(port: number): number {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Geçersiz OTA portu (1–65535).')
  }
  return port
}

/**
 * Ağdaki ArduinoOTA / HTTP OTA cihazlarını mDNS (`bonjour-service`) ile bulur
 * ve Python gerektirmeden doğrudan Node.js ile `.bin` dosyası yükler.
 */
export class OtaService {
  private aktifIslemler = new Map<string, AbortController>()

  constructor(
    private arduino?: ArduinoCliService,
    private secrets?: SecretsService,
    private secenekler?: OtaSecenekleri
  ) {}

  cancel(operationId: string): boolean {
    const ac = this.aktifIslemler.get(operationId)
    if (!ac) return false
    ac.abort()
    return true
  }

  /** Yerel ağda `_arduino._tcp` (ArduinoOTA) ve `_http._tcp` cihazlarını tarar. */
  async discover(timeoutMs = 2800): Promise<OtaDevice[]> {
    const sure = Math.min(8000, Math.max(800, timeoutMs))
    const bulunan = new Map<string, OtaDevice>()

    await new Promise<void>((resolve) => {
      let bonjour: Bonjour | null = null
      let bitti = false
      const tamamla = (): void => {
        if (bitti) return
        bitti = true
        try {
          bonjour?.destroy()
        } catch {
          // yoksay
        }
        resolve()
      }

      try {
        bonjour = new Bonjour()
        const ekle = (srv: {
          name?: string
          host?: string
          port?: number
          addresses?: string[]
          txt?: Record<string, unknown>
        }, protocol: 'arduino-ota' | 'http-update'): void => {
          const ipv4 = (srv.addresses ?? []).find((a) => ozelIpv4Mu(a))
          const host = ipv4 ?? (srv.host ? srv.host.replace(/\.$/, '') : '')
          if (!host || !srv.port) return
          const dogrulama = otaHedefDogrula(host)
          if (!dogrulama.ok) return
          const txt = srv.txt ?? {}
          const board = typeof txt.board === 'string' ? txt.board : undefined
          const authRaw = typeof txt.auth_upload === 'string' ? txt.auth_upload.toLowerCase() : undefined
          const authRequired = authRaw === 'yes' || authRaw === 'true' || authRaw === '1'
          const id = `${protocol}:${dogrulama.host}:${srv.port}`
          bulunan.set(id, {
            id,
            name: (srv.name || host).trim(),
            host: dogrulama.host,
            port: srv.port,
            protocol,
            ...(board ? { board } : {}),
            ...(authRequired !== undefined ? { authRequired } : {})
          })
        }

        const arduinoBrowser = bonjour.find({ type: 'arduino', protocol: 'tcp' })
        arduinoBrowser.on('up', (srv) => ekle(srv, 'arduino-ota'))

        // HTTP OTA servisleri genellikle _http._tcp olarak duyurulur
        const httpBrowser = bonjour.find({ type: 'http', protocol: 'tcp' })
        httpBrowser.on('up', (srv) => {
          const txt = (srv.txt ?? {}) as Record<string, unknown>
          const ad = String(srv.name ?? '').toLowerCase()
          const otaIpuclari =
            ad.includes('ota') ||
            ad.includes('esp') ||
            ad.includes('deneyap') ||
            ad.includes('arduino') ||
            typeof txt.board === 'string'
          if (otaIpuclari) ekle(srv, 'http-update')
        })
      } catch (err) {
        console.warn('[OtaService] mDNS taraması başlatılamadı:', err)
        tamamla()
        return
      }

      setTimeout(tamamla, sure)
    })

    return [...bulunan.values()].sort((a, b) => {
      if (a.protocol !== b.protocol) return a.protocol === 'arduino-ota' ? -1 : 1
      return a.name.localeCompare(b.name, 'tr')
    })
  }

  /**
   * Derleme veya hazır `.bin` dosyasıyla OTA yüklemesini yürütür.
   * Parola asla günlüğe veya hata metnine yazılmaz.
   */
  async start(params: OtaStartParams, onProgress?: (event: OtaProgressEvent) => void): Promise<OtaResult> {
    const baslangic = Date.now()
    const opId = params.operationId
    const bildir = (p: Omit<OtaProgressEvent, 'operationId'>): void => {
      onProgress?.({ operationId: opId, ...p })
    }

    const hedefSonuc = otaHedefDogrula(params.host, this.secenekler?.allowLoopback === true)
    if (!hedefSonuc.ok) {
      bildir({ phase: 'error', progress: 0, message: hedefSonuc.hata })
      return { success: false, error: hedefSonuc.hata }
    }
    const host = hedefSonuc.host
    const port = portDogrula(params.port)
    const target: OtaTargetType = params.target === 'filesystem' ? 'filesystem' : 'firmware'

    if (this.aktifIslemler.has(opId)) {
      const hata = 'Bu OTA işlemi zaten çalışıyor.'
      bildir({ phase: 'error', progress: 0, message: hata })
      return { success: false, error: hata }
    }

    const ac = new AbortController()
    this.aktifIslemler.set(opId, ac)
    let geciciKlasor: string | null = null

    try {
      // Parola çözümleme (kullanıcı yazdıysa önceliklidir; yoksa ve useSavedPassword ise safeStorage'tan okunur)
      let parola = params.password?.trim() ?? ''
      if (parola && params.rememberPassword && this.secrets) {
        this.secrets.setOtaPassword(host, parola)
      } else if (!parola && params.useSavedPassword && this.secrets) {
        parola = this.secrets.getDecryptedOtaPassword(host) ?? ''
      }

      let binYolu = params.binPath?.trim() || ''
      if (!binYolu) {
        if (!this.arduino || !params.sketchPath || !params.fqbn) {
          throw new Error('Gönderilecek hazır .bin dosyası veya derlenecek proje + kart seçilmelidir.')
        }
        bildir({ phase: 'compiling', progress: 5, message: 'Proje OTA için derleniyor…' })
        geciciKlasor = await mkdtemp(join(tmpdir(), 'cloud-ide-ota-'))
        const derleme = await this.arduino.compile(params.sketchPath, params.fqbn, opId, undefined, geciciKlasor)
        if (ac.signal.aborted) throw new OtaIptalHatasi()
        if (!derleme.success) {
          throw new Error(derleme.topLevelError || derleme.errors[0]?.mesaj || 'Derleme başarısız oldu; OTA başlatılmadı.')
        }
        const dosyalar = await readdir(geciciKlasor)
        const secilen = firmwareBinSec(dosyalar, basename(params.sketchPath), target)
        if (!secilen) {
          throw new Error(
            target === 'filesystem'
              ? 'Derleme çıktısında dosya sistemi (LittleFS/SPIFFS) .bin dosyası bulunamadı.'
              : 'Derleme çıktısında uygun uygulama .bin dosyası bulunamadı.'
          )
        }
        binYolu = join(geciciKlasor, secilen)
      }

      if (!binYolu.toLowerCase().endsWith('.bin')) {
        throw new Error('Yalnızca .bin uzantılı firmware dosyaları gönderilebilir.')
      }
      const bilgi = await stat(binYolu)
      if (!bilgi.isFile() || bilgi.size === 0) throw new Error('Seçilen .bin dosyası boş veya geçersiz.')
      if (bilgi.size > MAKS_BIN_BOYUTU) throw new Error('Dosya boyutu 16 MB güvenlik sınırını aşıyor.')

      const veri = await readFile(binYolu)
      if (ac.signal.aborted) throw new OtaIptalHatasi()

      if (params.protocol === 'http-update') {
        await this.httpOtaGonder({
          host,
          port,
          httpPath: params.httpPath,
          target,
          dosyaAdi: basename(binYolu),
          veri,
          parola,
          signal: ac.signal,
          bildir
        })
      } else {
        await this.arduinoOtaGonder({
          host,
          port,
          target,
          veri,
          parola,
          signal: ac.signal,
          bildir
        })
      }

      bildir({
        phase: 'done',
        progress: 100,
        sentBytes: veri.length,
        totalBytes: veri.length,
        message: 'OTA yüklemesi tamamlandı. Cihaz yeniden başlatılıyor.'
      })
      return { success: true, bytesSent: veri.length, durationMs: Date.now() - baslangic }
    } catch (err) {
      if (err instanceof OtaIptalHatasi || ac.signal.aborted) {
        bildir({ phase: 'cancelled', progress: 0, message: 'OTA yüklemesi iptal edildi.' })
        return { success: false, cancelled: true, error: 'İptal edildi' }
      }
      const mesaj = err instanceof Error ? err.message : String(err)
      bildir({ phase: 'error', progress: 0, message: mesaj })
      return { success: false, error: mesaj }
    } finally {
      this.aktifIslemler.delete(opId)
      if (geciciKlasor) await rm(geciciKlasor, { recursive: true, force: true }).catch(() => undefined)
    }
  }

  /**
   * ArduinoOTA (espota) istemcisi: UDP davet → isteğe bağlı MD5 AUTH → yerel TCP sunucusuna
   * cihazın geri bağlanması → .bin akışı → `OK` onayı. Python gerekmez.
   */
  private async arduinoOtaGonder(opts: {
    host: string
    port: number
    target: OtaTargetType
    veri: Buffer
    parola: string
    signal: AbortSignal
    bildir: (p: Omit<OtaProgressEvent, 'operationId'>) => void
  }): Promise<void> {
    const { host, port, target, veri, parola, signal, bildir } = opts
    const toplam = veri.length
    const dosyaMd5 = md5(veri)
    const cmd = target === 'filesystem' ? OTA_CMD_SPIFFS : OTA_CMD_FLASH

    bildir({ phase: 'connecting', progress: 10, message: `Cihaza bağlanılıyor (${host}:${port})…` })

    const tcpServer = createServer()
    const udp = createSocket('udp4')
    let aktifSocket: Socket | null = null
    let bitti = false

    const temizle = (): void => {
      if (bitti) return
      bitti = true
      try {
        aktifSocket?.destroy()
      } catch {
        // yoksay
      }
      try {
        tcpServer.close()
      } catch {
        // yoksay
      }
      try {
        udp.close()
      } catch {
        // yoksay
      }
    }

    try {
      await new Promise<void>((resolve, reject) => {
        tcpServer.once('error', reject)
        tcpServer.listen(0, '0.0.0.0', () => resolve())
      })
      const adres = tcpServer.address()
      const localPort = typeof adres === 'object' && adres ? adres.port : 0
      if (!localPort) throw new Error('Yerel OTA TCP portu açılamadı.')

      const onAbort = (): void => temizle()
      signal.addEventListener('abort', onAbort, { once: true })

      const tcpBaglantiSozu = new Promise<Socket>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(
            new Error(
              'Cihaz yerel bilgisayara geri bağlanamadı (zaman aşımı). Windows Güvenlik Duvarı bağlantıyı engellemiş olabilir.'
            )
          )
        }, 15_000)
        tcpServer.once('connection', (sock) => {
          clearTimeout(timer)
          aktifSocket = sock
          resolve(sock)
        })
        signal.addEventListener(
          'abort',
          () => {
            clearTimeout(timer)
            reject(new OtaIptalHatasi())
          },
          { once: true }
        )
      })
      // Unhandled rejection önlemek için hemen yakalayıcı bağla
      tcpBaglantiSozu.catch(() => undefined)

      // UDP davet + AUTH
      const davet = Buffer.from(`${cmd} ${localPort} ${toplam} ${dosyaMd5}\n`)
      const yanit = await this.udpGonderVeYanitAl(udp, host, port, davet, 5000, signal)
      if (yanit.startsWith('AUTH ')) {
        if (!parola) {
          throw new Error('Cihaz OTA parolası istiyor. Parola alanını doldurup tekrar deneyin.')
        }
        bildir({ phase: 'authenticating', progress: 15, message: 'OTA parolası doğrulanıyor…' })
        const nonce = yanit.slice(5).trim()
        const cnonce = md5(randomBytes(16))
        const passMd5 = md5(parola)
        const response = md5(`${passMd5}:${nonce}:${cnonce}`)
        const authPaket = Buffer.from(`${OTA_CMD_AUTH} ${cnonce} ${response}\n`)
        const authYanit = await this.udpGonderVeYanitAl(udp, host, port, authPaket, 5000, signal)
        if (!authYanit.startsWith('OK')) {
          throw new Error(authYanit ? `Kimlik doğrulama reddedildi: ${authYanit}` : 'OTA parolası hatalı.')
        }
      } else if (!yanit.startsWith('OK')) {
        throw new Error(yanit ? `Cihaz OTA isteğini reddetti: ${yanit}` : 'Cihazdan geçersiz OTA yanıtı alındı.')
      }

      // Cihazın TCP bağlantısını bekle ve .bin akıt
      const sock = await tcpBaglantiSozu
      if (signal.aborted) throw new OtaIptalHatasi()

      const baslangic = Date.now()
      let gonderilen = 0
      let sonRapor = 0
      let gelenSonuc = ''

      await new Promise<void>((resolve, reject) => {
        let sonTimer: NodeJS.Timeout | null = null
        const bitir = (err?: Error): void => {
          if (sonTimer) clearTimeout(sonTimer)
          if (err) reject(err)
          else resolve()
        }

        sock.on('error', (err) => bitir(new Error(`OTA TCP hatası: ${err.message}`)))
        sock.on('data', (parca) => {
          const metin = parca.toString('utf8')
          gelenSonuc += metin
          if (/OK/i.test(gelenSonuc) && gonderilen >= toplam) {
            bitir()
          } else if (/ERROR/i.test(gelenSonuc)) {
            bitir(new Error(`Cihaz yükleme hatası bildirdi: ${gelenSonuc.trim()}`))
          }
        })
        sock.on('close', () => {
          if (gonderilen >= toplam && /OK/i.test(gelenSonuc)) bitir()
          else if (gonderilen >= toplam && !gelenSonuc.trim()) bitir(new Error('Bağlantı cihazdan OK onayı gelmeden kapandı.'))
          else if (gonderilen < toplam) bitir(new Error('Bağlantı dosya aktarımı bitmeden koptu.'))
        })

        const sonrakiParca = (): void => {
          if (signal.aborted) return bitir(new OtaIptalHatasi())
          if (gonderilen >= toplam) {
            bildir({ phase: 'uploading', progress: 98, sentBytes: toplam, totalBytes: toplam, message: 'Cihaz onayı bekleniyor…' })
            sonTimer = setTimeout(() => {
              if (/OK/i.test(gelenSonuc)) bitir()
              else bitir(new Error('Cihazdan son onay (OK) zamanında gelmedi.'))
            }, 15_000)
            return
          }
          const bitis = Math.min(toplam, gonderilen + PARCA_BOYUTU)
          const dilim = veri.subarray(gonderilen, bitis)
          const devam = sock.write(dilim)
          gonderilen = bitis

          const simdi = Date.now()
          if (simdi - sonRapor > 100 || gonderilen === toplam) {
            sonRapor = simdi
            const sureSn = Math.max(0.05, (simdi - baslangic) / 1000)
            const yuzde = Math.min(97, 18 + Math.round((gonderilen / toplam) * 79))
            bildir({
              phase: 'uploading',
              progress: yuzde,
              sentBytes: gonderilen,
              totalBytes: toplam,
              speedBps: Math.round(gonderilen / sureSn),
              message: `Gönderiliyor: %${Math.round((gonderilen / toplam) * 100)}`
            })
          }

          if (devam) setImmediate(sonrakiParca)
          else sock.once('drain', sonrakiParca)
        }

        sonrakiParca()
      })
    } finally {
      temizle()
    }
  }

  private udpGonderVeYanitAl(
    udp: ReturnType<typeof createSocket>,
    host: string,
    port: number,
    paket: Buffer,
    timeoutMs: number,
    signal: AbortSignal
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(new OtaIptalHatasi())
      const timer = setTimeout(() => {
        udp.removeListener('message', onMsg)
        reject(new Error(`Cihazdan yanıt alınamadı (${host}:${port}). Cihazın açık ve aynı Wi-Fi ağında olduğundan emin olun.`))
      }, timeoutMs)
      const onAbort = (): void => {
        clearTimeout(timer)
        udp.removeListener('message', onMsg)
        reject(new OtaIptalHatasi())
      }
      const onMsg = (msg: Buffer): void => {
        clearTimeout(timer)
        signal.removeEventListener('abort', onAbort)
        resolve(msg.toString('utf8').trim())
      }
      udp.once('message', onMsg)
      signal.addEventListener('abort', onAbort, { once: true })
      udp.send(paket, port, host, (err) => {
        if (err) {
          clearTimeout(timer)
          signal.removeEventListener('abort', onAbort)
          udp.removeListener('message', onMsg)
          reject(new Error(`UDP gönderim hatası: ${err.message}`))
        }
      })
    })
  }

  /** ElegantOTA / ESP8266HTTPUpdateServer uyumlu multipart `POST /update` göndericisi. */
  private async httpOtaGonder(opts: {
    host: string
    port: number
    httpPath?: string
    target: OtaTargetType
    dosyaAdi: string
    veri: Buffer
    parola: string
    signal: AbortSignal
    bildir: (p: Omit<OtaProgressEvent, 'operationId'>) => void
  }): Promise<void> {
    const { host, port, target, dosyaAdi, veri, parola, signal, bildir } = opts
    const yol = opts.httpPath?.startsWith('/') ? opts.httpPath : '/update'
    const boundary = `----CloudIdeOta${randomBytes(12).toString('hex')}`
    const alanAdi = target === 'filesystem' ? 'filesystem' : 'firmware'
    const temizDosya = dosyaAdi.replace(/["\r\n]/g, '_')

    const bas = Buffer.from(
      `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="${alanAdi}"; filename="${temizDosya}"\r\n` +
        `Content-Type: application/octet-stream\r\n\r\n`
    )
    const son = Buffer.from(`\r\n--${boundary}--\r\n`)
    const toplamGovde = bas.length + veri.length + son.length

    bildir({ phase: 'connecting', progress: 12, message: `HTTP yüklemesi başlatılıyor (http://${host}:${port}${yol})…` })

    const headers: Record<string, string | number> = {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': toplamGovde
    }
    if (parola) {
      // Kullanıcı adı belirtilmediğinde yaygın HTTPUpdateServer/ElegantOTA varsayılanı: "admin"
      const kimlik = parola.includes(':') ? parola : `admin:${parola}`
      headers.Authorization = `Basic ${Buffer.from(kimlik, 'utf8').toString('base64')}`
    }

    await new Promise<void>((resolve, reject) => {
      const req = httpRequest(
        { host, port, path: yol, method: 'POST', headers, timeout: 60_000 },
        (res) => {
          let govde = ''
          res.setEncoding('utf8')
          res.on('data', (parca) => {
            if (govde.length < 2000) govde += parca
          })
          res.on('end', () => {
            const kod = res.statusCode ?? 0
            if (kod >= 200 && kod < 300) resolve()
            else if (kod === 401 || kod === 403) reject(new Error('HTTP OTA kimlik doğrulaması başarısız (parolayı kontrol edin).'))
            else reject(new Error(`HTTP OTA hatası (HTTP ${kod}): ${govde.slice(0, 200) || 'Cihaz isteği reddetti.'}`))
          })
        }
      )

      const onAbort = (): void => {
        req.destroy()
        reject(new OtaIptalHatasi())
      }
      signal.addEventListener('abort', onAbort, { once: true })

      req.once('timeout', () => {
        req.destroy()
        reject(new Error('HTTP OTA isteği zaman aşımına uğradı.'))
      })
      req.once('error', (err) => {
        signal.removeEventListener('abort', onAbort)
        if (signal.aborted) reject(new OtaIptalHatasi())
        else reject(new Error(`HTTP OTA bağlantı hatası: ${err.message}`))
      })

      req.write(bas)
      const baslangic = Date.now()
      let offset = 0
      let sonRapor = 0
      const yaz = (): void => {
        if (signal.aborted) return
        if (offset >= veri.length) {
          req.write(son)
          req.end()
          bildir({ phase: 'uploading', progress: 98, sentBytes: veri.length, totalBytes: veri.length, message: 'Cihaz yanıtı bekleniyor…' })
          return
        }
        const bitis = Math.min(veri.length, offset + 16384)
        const ok = req.write(veri.subarray(offset, bitis))
        offset = bitis
        const simdi = Date.now()
        if (simdi - sonRapor > 100 || offset === veri.length) {
          sonRapor = simdi
          const sureSn = Math.max(0.05, (simdi - baslangic) / 1000)
          bildir({
            phase: 'uploading',
            progress: Math.min(97, 15 + Math.round((offset / veri.length) * 82)),
            sentBytes: offset,
            totalBytes: veri.length,
            speedBps: Math.round(offset / sureSn),
            message: `Gönderiliyor: %${Math.round((offset / veri.length) * 100)}`
          })
        }
        if (ok) setImmediate(yaz)
        else req.once('drain', yaz)
      }
      yaz()
    })
  }
}
