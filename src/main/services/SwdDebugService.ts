import { ChildProcess, spawn } from 'child_process'
import { EventEmitter } from 'events'
import net from 'net'
import { rspChecksum, rspPaket, swdAdresCoz, swdHexDokum, swdKayitlariCoz, type SwdKayit } from '@shared/swdProtokol'

export interface SwdDurum {
  bagli: boolean
  calisiyor: boolean
  port: number | null
}

export interface SwdDurduOlayi {
  sebep: string
  kayitlar: SwdKayit[]
}

interface Bekleyen {
  resolve: (payload: string) => void
  reject: (hata: Error) => void
  zamanlayici?: NodeJS.Timeout
}

/** Boş bir TCP portu bulur */
function bosPortBul(): Promise<number> {
  return new Promise((resolve, reject) => {
    const sunucu = net.createServer()
    sunucu.once('error', reject)
    sunucu.listen(0, '127.0.0.1', () => {
      const adres = sunucu.address()
      const port = typeof adres === 'object' && adres ? adres.port : 0
      sunucu.close(() => resolve(port))
    })
  })
}

function bekle(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Durma yanıtı mı? (S05, T05…, W00, X…, O… hariç) */
function durmaYanitiMi(payload: string): boolean {
  return /^[STWX]/.test(payload) && !payload.startsWith('OK')
}

/**
 * ST-Link üzerinden SWD hata ayıklama oturumu.
 * `st-util` GDB sunucusunu başlatır ve GDB RSP protokolüyle doğrudan konuşur:
 * kayıt okuma, bellek okuma, adımlama, devam/duraklat, donanım kesme noktaları.
 */
export class SwdDebugService extends EventEmitter {
  private surec: ChildProcess | null = null
  private soket: net.Socket | null = null
  private port: number | null = null
  private tampon = Buffer.alloc(0)
  private bekleyen: Bekleyen | null = null
  private calisiyor = false
  private kesmeler = new Set<number>()
  private kapaniyor = false

  durum(): SwdDurum {
    return { bagli: Boolean(this.soket && !this.soket.destroyed && this.surec && !this.surec.killed), calisiyor: this.calisiyor, port: this.port }
  }

  private eminOl(): void {
    if (!this.soket || !this.durum().bagli) throw new Error('SWD oturumu açık değil; önce bağlanın.')
  }

  async baslat(): Promise<{ durum: SwdDurum; kayitlar: SwdKayit[] }> {
    await this.kapat()
    const port = await bosPortBul()
    // st-util günlükleri stderr'e yazar; boru okunmazsa dolup süreci kilitleyebilir → yok say
    const surec = spawn('st-util', ['-p', String(port), '-n', '-m'], { stdio: ['ignore', 'ignore', 'ignore'] })
    this.surec = surec
    this.port = port
    this.kapaniyor = false
    try {
      await new Promise<void>((resolve, reject) => {
        surec.once('spawn', () => resolve())
        surec.once('error', (hata) => {
          reject(new Error(hata.message.includes('ENOENT') ? 'st-util bulunamadı; Fedora’da `sudo dnf install stlink` kurun.' : hata.message))
        })
      })
      surec.on('exit', () => {
        if (this.surec === surec) {
          this.soket?.destroy()
          this.soket = null
          this.surec = null
          this.durumaSonVer('st-util kapandı')
        }
      })
      await this.soketBagla(port)
      await bekle(150)
      // Hedefi durdur; kayıtları oku
      this.soket!.write(Buffer.from([3]))
      await bekle(150)
      try {
        await this.paketGonder('?', 1200)
      } catch {
        // bazı sürümler ? yanıtı vermez; kayıt okumayı yine dene
      }
      this.calisiyor = false
      const kayitlar = await this.kayitlariOku().catch(() => [])
      return { durum: this.durum(), kayitlar }
    } catch (hata) {
      await this.kapat()
      throw hata
    }
  }

  private soketBagla(port: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const baslangic = Date.now()
      const dene = (): void => {
        const soket = net.connect(port, '127.0.0.1')
        soket.setNoDelay(true)
        const hata = (e: Error): void => {
          soket.destroy()
          if (Date.now() - baslangic > 4000) reject(new Error(`st-util GDB sunucusuna bağlanılamadı: ${e.message}`))
          else setTimeout(dene, 120)
        }
        soket.once('error', hata)
        soket.once('connect', () => {
          soket.removeListener('error', hata)
          this.soket = soket
          this.tampon = Buffer.alloc(0)
          soket.on('data', (parca) => this.veriGeldi(parca))
          soket.on('close', () => {
            if (this.soket === soket) {
              this.soket = null
              this.durumaSonVer('SWD bağlantısı kapandı')
            }
          })
          resolve()
        })
      }
      dene()
    })
  }

  private durumaSonVer(mesaj: string): void {
    if (this.kapaniyor) return
    if (this.bekleyen) {
      clearTimeout(this.bekleyen.zamanlayici)
      const b = this.bekleyen
      this.bekleyen = null
      b.reject(new Error(mesaj))
    }
    this.calisiyor = false
    this.emit('kopuk', mesaj)
  }

  private veriGeldi(parca: Buffer): void {
    this.tampon = Buffer.concat([this.tampon, parca])
    let metin = this.tampon.toString('latin1')
    let eslesme: RegExpExecArray | null
    while ((eslesme = /\$([^#]*)#([0-9a-fA-F]{2})/.exec(metin))) {
      const tamPaket = eslesme[0]
      const icerik = eslesme[1]
      const saglama = eslesme[2].toLowerCase()
      metin = metin.slice(eslesme.index + tamPaket.length)
      if (rspChecksum(icerik) !== saglama) {
        this.soket?.write('-')
        continue
      }
      this.soket?.write('+')
      // 'O' paketleri hedefin konsol çıktısıdır; 'OK' ise başarılı komut yanıtıdır
      if (icerik !== 'OK' && /^O[0-9a-fA-F]+$/.test(icerik)) continue
      if (this.bekleyen) {
        const b = this.bekleyen
        this.bekleyen = null
        if (b.zamanlayici) clearTimeout(b.zamanlayici)
        b.resolve(icerik)
        continue
      }
      // Bekleyen komut yokken gelen durma paketi: devam/duraklat sonrası hedef durdu
      if (this.calisiyor && durmaYanitiMi(icerik)) {
        this.calisiyor = false
        void this.kayitlariOku()
          .catch(() => [] as SwdKayit[])
          .then((kayitlar) => {
            this.emit('durdu', { sebep: icerik, kayitlar } satisfies SwdDurduOlayi)
          })
      }
    }
    this.tampon = Buffer.from(metin, 'latin1')
  }

  private paketGonder(icerik: string, zamanAsimiMs: number | null = 4000): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!this.soket) return reject(new Error('SWD oturumu açık değil'))
      if (this.bekleyen) return reject(new Error('Önceki SWD komutu sürüyor'))
      const b: Bekleyen = { resolve, reject }
      if (zamanAsimiMs !== null) {
        b.zamanlayici = setTimeout(() => {
          if (this.bekleyen === b) {
            this.bekleyen = null
            reject(new Error('SWD komutu zaman aşımına uğradı'))
          }
        }, zamanAsimiMs)
      }
      this.bekleyen = b
      this.soket.write(rspPaket(icerik))
    })
  }

  /** `c` komutunu bekleyen olmadan gönderir; durma paketi olay olarak yayılır */
  private calistirGonder(): void {
    if (!this.soket) throw new Error('SWD oturumu açık değil')
    if (this.bekleyen) throw new Error('Önceki SWD komutu sürüyor')
    this.calisiyor = true
    this.soket.write(rspPaket('c'))
  }

  async kayitlariOku(): Promise<SwdKayit[]> {
    this.eminOl()
    if (this.calisiyor) throw new Error('Hedef çalışıyor; önce duraklatın.')
    const yanit = await this.paketGonder('g')
    return swdKayitlariCoz(yanit)
  }

  devam(): SwdDurum {
    this.eminOl()
    if (this.calisiyor) return this.durum()
    this.calistirGonder()
    return this.durum()
  }

  duraklat(): SwdDurum {
    this.eminOl()
    if (!this.calisiyor) return this.durum()
    this.soket!.write(Buffer.from([3]))
    return this.durum()
  }

  async adimla(): Promise<{ durum: SwdDurum; kayitlar: SwdKayit[] }> {
    this.eminOl()
    if (this.calisiyor) throw new Error('Hedef çalışıyor; önce duraklatın.')
    await this.paketGonder('s')
    this.calisiyor = false
    const kayitlar = await this.kayitlariOku().catch(() => [] as SwdKayit[])
    return { durum: this.durum(), kayitlar }
  }

  async bellekOku(adresMetni: string, uzunluk: number): Promise<{ adres: string; uzunluk: number; hex: string; dokum: string }> {
    this.eminOl()
    if (this.calisiyor) throw new Error('Hedef çalışıyor; önce duraklatın.')
    const adres = swdAdresCoz(adresMetni)
    if (adres === null) throw new Error('Geçersiz bellek adresi (ör. 0x08000000)')
    if (!Number.isInteger(uzunluk) || uzunluk < 1 || uzunluk > 4096) throw new Error('Uzunluk 1–4096 bayt olmalı')
    const yanit = await this.paketGonder(`m${adres.toString(16)},${uzunluk.toString(16)}`)
    if (yanit.startsWith('E')) throw new Error(`Bellek okunamadı (${yanit})`)
    return { adres: `0x${adres.toString(16).padStart(8, '0')}`, uzunluk, hex: yanit, dokum: swdHexDokum(adres, yanit) }
  }

  async kesmeEkle(adresMetni: string): Promise<string[]> {
    this.eminOl()
    if (this.calisiyor) throw new Error('Hedef çalışıyor; önce duraklatın.')
    const adres = swdAdresCoz(adresMetni)
    if (adres === null) throw new Error('Geçersiz kesme noktası adresi (ör. 0x08001234)')
    if (this.kesmeler.size >= 6) throw new Error('En fazla 6 donanım kesme noktası kullanılabilir')
    const yanit = await this.paketGonder(`Z1,${adres.toString(16)},2`)
    if (yanit !== 'OK') throw new Error(`Kesme noktası eklenemedi (${yanit || 'yanıt yok'})`)
    this.kesmeler.add(adres)
    return this.kesmeleriMetneCevir()
  }

  async kesmeSil(adresMetni: string): Promise<string[]> {
    this.eminOl()
    if (this.calisiyor) throw new Error('Hedef çalışıyor; önce duraklatın.')
    const adres = swdAdresCoz(adresMetni)
    if (adres === null) throw new Error('Geçersiz kesme noktası adresi')
    await this.paketGonder(`z1,${adres.toString(16)},2`)
    this.kesmeler.delete(adres)
    return this.kesmeleriMetneCevir()
  }

  kesmeleriMetneCevir(): string[] {
    return [...this.kesmeler].sort((a, b) => a - b).map((a) => `0x${a.toString(16).padStart(8, '0')}`)
  }

  async kapat(): Promise<void> {
    this.kapaniyor = true
    if (this.bekleyen) {
      clearTimeout(this.bekleyen.zamanlayici)
      const b = this.bekleyen
      this.bekleyen = null
      b.reject(new Error('SWD oturumu kapatıldı'))
    }
    try {
      // Hedef durmuşsa çalışır durumda bırakıp öyle ayrıl
      if (this.soket && !this.soket.destroyed && !this.calisiyor) {
        this.soket.write(rspPaket('c'))
        await bekle(80)
      }
    } catch {
      // yoksay
    }
    this.soket?.destroy()
    this.soket = null
    if (this.surec) {
      const surec = this.surec
      this.surec = null
      try {
        surec.kill()
      } catch {
        // yoksay
      }
    }
    this.port = null
    this.calisiyor = false
    this.kesmeler.clear()
    this.tampon = Buffer.alloc(0)
    this.kapaniyor = false
  }
}
