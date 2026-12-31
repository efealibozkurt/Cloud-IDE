import {
  AVRADC,
  AVREEPROM,
  AVRIOPort,
  AVRTimer,
  AVRTWI,
  AVRUSART,
  CPU,
  EEPROMMemoryBackend,
  PinState,
  adcConfig,
  eepromConfig,
  twiConfig,
  avrInstruction,
  portBConfig,
  portCConfig,
  portDConfig,
  timer0Config,
  timer1Config,
  timer2Config,
  usart0Config
} from 'avr8js'
import { intelHexCoz } from '@shared/avrHex'
import { Bme280Cihazi } from './Bme280Cihazi'
import { I2CVeriyolu } from './I2CVeriyolu'
import { Mpu6050Cihazi } from './Mpu6050Cihazi'
import { Hmc5883lCihazi, Qmc5883lCihazi } from './PusulaCihazlari'

/** Arduino Uno (ATmega328P) pin → port/bit eşlemesi */
export const UNO_PIN_ESLESMESI: Record<string, { port: 'B' | 'C' | 'D'; bit: number }> = {
  D0: { port: 'D', bit: 0 },
  D1: { port: 'D', bit: 1 },
  D2: { port: 'D', bit: 2 },
  D3: { port: 'D', bit: 3 },
  D4: { port: 'D', bit: 4 },
  D5: { port: 'D', bit: 5 },
  D6: { port: 'D', bit: 6 },
  D7: { port: 'D', bit: 7 },
  D8: { port: 'B', bit: 0 },
  D9: { port: 'B', bit: 1 },
  D10: { port: 'B', bit: 2 },
  D11: { port: 'B', bit: 3 },
  D12: { port: 'B', bit: 4 },
  D13: { port: 'B', bit: 5 },
  A0: { port: 'C', bit: 0 },
  A1: { port: 'C', bit: 1 },
  A2: { port: 'C', bit: 2 },
  A3: { port: 'C', bit: 3 },
  A4: { port: 'C', bit: 4 },
  A5: { port: 'C', bit: 5 }
}

const PORT_PINLERI: Record<'B' | 'C' | 'D', Record<number, string>> = { B: {}, C: {}, D: {} }
for (const [pin, eslesme] of Object.entries(UNO_PIN_ESLESMESI)) {
  PORT_PINLERI[eslesme.port][eslesme.bit] = pin
}

export interface UnoPinDurumu {
  /** Çıkış yüksek (veya PWM örneklemesinde o an yüksek) */
  yuksek: boolean
  /** Çıkış düşük */
  dusuk: boolean
  /** Pin çıkış olarak yapılandırılmış */
  cikis: boolean
  /** Pin giriş olarak yapılandırılmış */
  giris: boolean
}

export interface LcdDurumu {
  satirlar: string[]
  ekranAcik: boolean
  imlec: { satir: number; sutun: number } | null
}

export interface UnoSimulasyonAyari {
  lcdler?: Array<{ id: string; pinler: Record<string, string> }>
  hcsr04ler?: Array<{ id: string; trigPin: string; echoPin: string; mesafeCm: number }>
  analoglar?: Array<{ kanal: number; voltaj: number }>
  bme280ler?: Array<{ id?: string; sicaklik: number; nem: number; basinc: number }>
  bmp280ler?: Array<{ id?: string; sicaklik: number; basinc: number }>
  mpu6050ler?: Array<{ id?: string; ivmeX: number; ivmeY: number; ivmeZ: number }>
  hmc5883ler?: Array<{ id?: string; manyetikX: number; manyetikY: number; manyetikZ: number }>
  qmc5883ler?: Array<{ id?: string; manyetikX: number; manyetikY: number; manyetikZ: number }>
  gpsler?: Array<{ id?: string; enlem: number; boylam: number; hizKmS: number }>
}

interface LcdIciDurum {
  pinler: Record<string, { port: 'B' | 'C' | 'D'; bit: number }>
  sonE: boolean
  ustNibble: number | null
  ddram: string[]
  imlec: number
  girisYonu: 1 | -1
  ekranAcik: boolean
  satirSayisi: number
  cgramAdresi: number | null
}

const LCD_SUTUN = 16
const LCD_SATIR = 2

function nmeaCumle(govde: string): string {
  let saglama = 0
  for (let i = 0; i < govde.length; i++) saglama ^= govde.charCodeAt(i)
  return `$${govde}*${saglama.toString(16).toUpperCase().padStart(2, '0')}\r\n`
}

function gpsKoordinat(deger: number, kadran: number): string {
  const mutlak = Math.abs(deger)
  const derece = Math.floor(mutlak)
  const dakika = (mutlak - derece) * 60
  return `${String(derece).padStart(kadran, '0')}${dakika.toFixed(4).padStart(7, '0')}`
}

/** GPS modeli için GGA + RMC NMEA cümleleri üretir (hız km/s → knot) */
export function gpsNmea(enlem: number, boylam: number, hizKmS: number): string {
  const kuzeyGuney = enlem >= 0 ? 'N' : 'S'
  const doguBati = boylam >= 0 ? 'E' : 'W'
  const lat = gpsKoordinat(enlem, 2)
  const lon = gpsKoordinat(boylam, 3)
  const dugum = Math.max(0, hizKmS / 1.852).toFixed(1)
  const gga = nmeaCumle(`GPGGA,123519,${lat},${kuzeyGuney},${lon},${doguBati},1,08,0.9,545.4,M,46.9,M,,`)
  const rmc = nmeaCumle(`GPRMC,123519,A,${lat},${kuzeyGuney},${lon},${doguBati},${dugum},0.0,230394,003.1,W`)
  return gga + rmc
}

/**
 * Arduino Uno için avr8js tabanlı gerçek AVR simülatörü.
 * Derlenmiş Intel HEX'i ATmega328P olarak çalıştırır; dijital pin durumlarını,
 * seri port TX/RX trafiğini, ADC girişlerini, nabız/pulseIn ölçümlerini ve
 * paralel HD44780 LCD'yi taklit eder.
 */
export class UnoSimulator {
  private cpu: CPU
  private portlar: Record<'B' | 'C' | 'D', AVRIOPort>
  private usart: AVRUSART
  private adc: AVRADC
  private sonSeviyeler: Record<string, boolean> = {}
  private txTampon = ''
  private duraklat = false
  private serialKuyruk: number[] = []
  private sonPortDurumlari: Record<'B' | 'C' | 'D', boolean[]> = {
    B: new Array(8).fill(false),
    C: new Array(8).fill(false),
    D: new Array(8).fill(false)
  }
  private pinYukselisCevrim: Record<string, number> = {}
  private sonNabiz: Record<string, { us: number; cevrim: number }> = {}
  private sonFrekans: Record<string, { hz: number; cevrim: number }> = {}
  private lcdler = new Map<string, LcdIciDurum>()
  private hcsr04ler = new Map<string, { trigPin: string; echoPin: string; mesafeCm: number; trigOnceki: boolean }>()
  private twi: AVRTWI
  private i2c: I2CVeriyolu
  private eepromBackend = new EEPROMMemoryBackend(1024)
  private bme280: Bme280Cihazi | null = null
  private bmp280: Bme280Cihazi | null = null
  private mpu6050: Mpu6050Cihazi | null = null
  private hmc5883l: Hmc5883lCihazi | null = null
  private qmc5883l: Qmc5883lCihazi | null = null
  private gps: { enlem: number; boylam: number; hizKmS: number; sonrakiCevrim: number } | null = null

  /** Seri porta yazılan toplam bayt (TX etkinliği göstergesi için) */
  txSayisi = 0
  /** Seri porttan AVR'ye gönderilen toplam bayt */
  rxSayisi = 0

  constructor(hexMetin: string) {
    const progMem = new Uint16Array(32 * 1024)
    this.cpu = new CPU(progMem, 2048)
    const baytlar = intelHexCoz(hexMetin, this.cpu.progBytes.length)
    this.cpu.progBytes.set(baytlar.subarray(0, this.cpu.progBytes.length))
    this.portlar = {
      B: new AVRIOPort(this.cpu, portBConfig),
      C: new AVRIOPort(this.cpu, portCConfig),
      D: new AVRIOPort(this.cpu, portDConfig)
    }
    new AVRTimer(this.cpu, timer0Config)
    new AVRTimer(this.cpu, timer1Config)
    new AVRTimer(this.cpu, timer2Config)
    this.adc = new AVRADC(this.cpu, adcConfig)
    this.usart = new AVRUSART(this.cpu, usart0Config, 16_000_000)
    this.twi = new AVRTWI(this.cpu, twiConfig, 16_000_000)
    this.i2c = new I2CVeriyolu(this.twi)
    this.twi.eventHandler = this.i2c
    // EEPROM kitaplığı (EEPROM.h) için 1024 baytlık bellek modeli
    new AVREEPROM(this.cpu, this.eepromBackend, eepromConfig)
    this.usart.onByteTransmit = (deger: number) => {
      this.txSayisi++
      this.txTampon += String.fromCharCode(deger)
      if (this.txTampon.length > 12000) this.txTampon = this.txTampon.slice(-8000)
    }
    // Boşta girişler pull-up'lı kabul edilir; buton bağlantıları ayrıca uygulanır
    const varsayilan = Object.fromEntries(Object.keys(UNO_PIN_ESLESMESI).map((p) => [p, true]))
    this.setPinLevels(varsayilan)
    for (const p of ['B', 'C', 'D'] as const) {
      for (let bit = 0; bit < 8; bit++) {
        this.sonPortDurumlari[p][bit] = this.portlar[p].pinState(bit) === PinState.High
      }
      this.portlar[p].addListener(() => this.kenarIsle(p))
    }
  }

  /** Pin giriş seviyelerini uygular (true = yüksek). Değişmeyenler için yazma yapılmaz. */
  setPinLevels(seviyeler: Record<string, boolean>): void {
    for (const [pin, deger] of Object.entries(seviyeler)) {
      if (this.sonSeviyeler[pin] === deger) continue
      const eslesme = UNO_PIN_ESLESMESI[pin]
      if (!eslesme) continue
      this.sonSeviyeler[pin] = deger
      this.portlar[eslesme.port].setPin(eslesme.bit, deger)
    }
  }

  /** Analog giriş voltajlarını (0–5 V) ayarlar; kanal 0 = A0 … 5 = A5 */
  analogAyarla(kanal: number, voltaj: number): void {
    if (kanal < 0 || kanal >= 6) return
    this.adc.channelValues[kanal] = Math.max(0, Math.min(5, voltaj))
  }

  /** Çevresel birim ayarlarını (LCD, HC-SR04, analog) uygular */
  cevreAyarla(ayar: UnoSimulasyonAyari): void {
    if (ayar.analoglar) {
      const kanallar = new Set<number>()
      for (const a of ayar.analoglar) {
        this.analogAyarla(a.kanal, a.voltaj)
        kanallar.add(a.kanal)
      }
      for (let k = 0; k < 6; k++) if (!kanallar.has(k)) this.adc.channelValues[k] = 0
    }
    if (ayar.lcdler) {
      const yeni = new Set<string>()
      for (const lcd of ayar.lcdler) {
        yeni.add(lcd.id)
        const mevcut = this.lcdler.get(lcd.id)
        const pinler: LcdIciDurum['pinler'] = {}
        for (const [rol, pinId] of Object.entries(lcd.pinler)) {
          const eslesme = UNO_PIN_ESLESMESI[pinId]
          if (eslesme) pinler[rol] = eslesme
        }
        if (mevcut) {
          mevcut.pinler = pinler
        } else {
          this.lcdler.set(lcd.id, {
            pinler,
            sonE: false,
            ustNibble: null,
            ddram: new Array(LCD_SUTUN * LCD_SATIR).fill(' '),
            imlec: 0,
            girisYonu: 1,
            ekranAcik: true,
            satirSayisi: LCD_SATIR,
            cgramAdresi: null
          })
        }
      }
      for (const id of [...this.lcdler.keys()]) if (!yeni.has(id)) this.lcdler.delete(id)
    }
    if (ayar.hcsr04ler) {
      const yeni = new Set<string>()
      for (const s of ayar.hcsr04ler) {
        yeni.add(s.id)
        const onceki = this.hcsr04ler.get(s.id)
        this.hcsr04ler.set(s.id, {
          trigPin: s.trigPin,
          echoPin: s.echoPin,
          mesafeCm: s.mesafeCm,
          trigOnceki: onceki?.trigOnceki ?? false
        })
      }
      for (const id of [...this.hcsr04ler.keys()]) if (!yeni.has(id)) this.hcsr04ler.delete(id)
    }
    if (ayar.bme280ler && ayar.bme280ler.length > 0) {
      if (!this.bme280) {
        this.bme280 = new Bme280Cihazi()
        this.i2c.cihazEkle(this.bme280)
      }
      const b = ayar.bme280ler[0]
      this.bme280.degerleriAyarla(b.sicaklik, b.nem, b.basinc)
    } else if (this.bme280) {
      this.i2c.cihazKaldir(this.bme280)
      this.bme280 = null
    }
    if (ayar.bmp280ler && ayar.bmp280ler.length > 0) {
      if (!this.bmp280) {
        this.bmp280 = new Bme280Cihazi(0x58)
        this.i2c.cihazEkle(this.bmp280)
      }
      const b = ayar.bmp280ler[0]
      this.bmp280.degerleriAyarla(b.sicaklik, 50, b.basinc)
    } else if (this.bmp280) {
      this.i2c.cihazKaldir(this.bmp280)
      this.bmp280 = null
    }
    if (ayar.mpu6050ler && ayar.mpu6050ler.length > 0) {
      if (!this.mpu6050) {
        this.mpu6050 = new Mpu6050Cihazi()
        this.i2c.cihazEkle(this.mpu6050)
      }
      const m = ayar.mpu6050ler[0]
      this.mpu6050.degerleriAyarla(m.ivmeX, m.ivmeY, m.ivmeZ)
    } else if (this.mpu6050) {
      this.i2c.cihazKaldir(this.mpu6050)
      this.mpu6050 = null
    }
    if (ayar.hmc5883ler && ayar.hmc5883ler.length > 0) {
      if (!this.hmc5883l) {
        this.hmc5883l = new Hmc5883lCihazi()
        this.i2c.cihazEkle(this.hmc5883l)
      }
      const h = ayar.hmc5883ler[0]
      this.hmc5883l.degerleriAyarla(h.manyetikX, h.manyetikY, h.manyetikZ)
    } else if (this.hmc5883l) {
      this.i2c.cihazKaldir(this.hmc5883l)
      this.hmc5883l = null
    }
    if (ayar.qmc5883ler && ayar.qmc5883ler.length > 0) {
      if (!this.qmc5883l) {
        this.qmc5883l = new Qmc5883lCihazi()
        this.i2c.cihazEkle(this.qmc5883l)
      }
      const q = ayar.qmc5883ler[0]
      this.qmc5883l.degerleriAyarla(q.manyetikX, q.manyetikY, q.manyetikZ)
    } else if (this.qmc5883l) {
      this.i2c.cihazKaldir(this.qmc5883l)
      this.qmc5883l = null
    }
    if (ayar.gpsler && ayar.gpsler.length > 0) {
      const g = ayar.gpsler[0]
      if (!this.gps) {
        this.gps = {
          enlem: g.enlem,
          boylam: g.boylam,
          hizKmS: g.hizKmS,
          sonrakiCevrim: this.cpu.cycles + 160_000
        }
      } else {
        this.gps.enlem = g.enlem
        this.gps.boylam = g.boylam
        this.gps.hizKmS = g.hizKmS
      }
    } else if (this.gps) {
      this.gps = null
    }
  }

  /** Seri porttan AVR'ye metin gönderilecek kuyruğa ekler (RX) */
  serialGonder(metin: string): void {
    for (const ch of metin) this.serialKuyruk.push(ch.charCodeAt(0) & 0xff)
  }

  /** TX tamponundaki yeni metni döndürür ve tamponu temizler */
  txAl(): string {
    const metin = this.txTampon
    this.txTampon = ''
    return metin
  }

  /** AVR'de etkinleştirilmiş seri port baud hızı (Serial.begin sonrası) */
  baudHizi(): number {
    const gercek = this.usart.baudRate
    if (!gercek) return 0
    // ATmega328P UBRR yuvarlaması 9600'ü 9615 gibi gösterir; standart hıza yakınsa onu döndür
    const standartlar = [300, 600, 1200, 2400, 4800, 9600, 14400, 19200, 28800, 38400, 57600, 115200, 230400, 250000]
    for (const hiz of standartlar) {
      if (Math.abs(gercek - hiz) / hiz <= 0.03) return hiz
    }
    return Math.round(gercek)
  }

  /**
   * İzli derlemede program GPIOR0'a sıradaki bloğun numarasını yazar. `dinle` true dönerse
   * runFor o komutta durur; simülasyon zamanı ilerlemediği için programın zamanlaması değişmez.
   */
  blokDinle(dinle: (no: number) => boolean): void {
    this.cpu.writeHooks[0x3e] = (deger: number) => {
      if (dinle(deger)) this.duraklat = true
    }
  }

  /** Belirtilen çevrim sayısı kadar CPU'yu çalıştırır; blok dinleyicisi durdurduysa true döner */
  runFor(cevrim: number): boolean {
    this.duraklat = false
    const hedef = this.cpu.cycles + Math.max(0, Math.floor(cevrim))
    while (this.cpu.cycles < hedef && !this.duraklat) {
      const parcaSonu = Math.min(hedef, this.cpu.cycles + 4000)
      while (this.cpu.cycles < parcaSonu && !this.duraklat) {
        avrInstruction(this.cpu)
        this.cpu.tick()
      }
      this.serialKuyruguIsle()
      this.gpsYayinla()
    }
    return this.duraklat
  }

  private gpsYayinla(): void {
    if (!this.gps) return
    if (this.cpu.cycles < this.gps.sonrakiCevrim) return
    this.gps.sonrakiCevrim = this.cpu.cycles + 16_000_000 // 1 Hz
    const nmea = gpsNmea(this.gps.enlem, this.gps.boylam, this.gps.hizKmS)
    for (const ch of nmea) this.serialKuyruk.push(ch.charCodeAt(0) & 0xff)
  }

  private serialKuyruguIsle(): void {
    while (this.serialKuyruk.length > 0) {
      const bayt = this.serialKuyruk[0]
      if (!this.usart.writeByte(bayt)) break
      this.serialKuyruk.shift()
      this.rxSayisi++
    }
  }

  /** Pinin anlık durumu (çıkış/giriş + yüksek/düşük) */
  pinDurumu(pinId: string): UnoPinDurumu {
    const eslesme = UNO_PIN_ESLESMESI[pinId]
    if (!eslesme) return { yuksek: false, dusuk: false, cikis: false, giris: false }
    const durum = this.portlar[eslesme.port].pinState(eslesme.bit)
    const cikis = durum === PinState.High || durum === PinState.Low
    return {
      yuksek: durum === PinState.High,
      dusuk: durum === PinState.Low,
      cikis,
      giris: !cikis
    }
  }

  private pinLojik(pinId: string | undefined): boolean {
    if (!pinId) return false
    const eslesme = UNO_PIN_ESLESMESI[pinId]
    if (!eslesme) return false
    return this.portlar[eslesme.port].pinState(eslesme.bit) === PinState.High
  }

  private kenarIsle(portAdi: 'B' | 'C' | 'D'): void {
    const port = this.portlar[portAdi]
    const durumlar = this.sonPortDurumlari[portAdi]
    for (let bit = 0; bit < 8; bit++) {
      const yeni = port.pinState(bit) === PinState.High
      if (yeni === durumlar[bit]) continue
      durumlar[bit] = yeni
      const pinId = PORT_PINLERI[portAdi][bit]
      if (!pinId) continue
      const cevrim = this.cpu.cycles
      if (yeni) {
        this.pinYukselisCevrim[pinId] = cevrim
      } else {
        const yuk = this.pinYukselisCevrim[pinId]
        if (yuk !== undefined) {
          const us = Math.max(0, (cevrim - yuk) / 16)
          this.sonNabiz[pinId] = { us, cevrim }
          const onceki = this.sonFrekans[pinId]
          if (onceki && onceki.cevrim > 0) {
            const periyot = (cevrim - onceki.cevrim) / 16
            if (periyot > 0) this.sonFrekans[pinId] = { hz: 1e6 / periyot, cevrim }
          } else {
            this.sonFrekans[pinId] = { hz: 0, cevrim }
          }
        }
      }
    }
    this.lcdGuncelle()
    this.hcsr04Guncelle()
  }

  /** Servo motorun son nabız genişliğinden açı (0–180); nabız yoksa null */
  servoAcisi(pinId: string): number | null {
    const nabiz = this.sonNabiz[pinId]
    if (!nabiz) return null
    if (this.cpu.cycles - nabiz.cevrim > 16000 * 250) return null
    const oran = Math.max(0, Math.min(1, (nabiz.us - 544) / (2400 - 544)))
    return Math.round(oran * 180)
  }

  /** Buzzer durumu: yüksek seviye ya da yakın zamandaki ton frekansı */
  buzzerDurumu(pinId: string): { caliyor: boolean; frekans: number | null } {
    const frekans = this.sonFrekans[pinId]
    if (frekans && frekans.cevrim > 0 && this.cpu.cycles - frekans.cevrim < 16000 * 90 && frekans.hz >= 20) {
      return { caliyor: true, frekans: Math.round(frekans.hz) }
    }
    if (this.pinDurumu(pinId).yuksek) return { caliyor: true, frekans: null }
    return { caliyor: false, frekans: null }
  }

  /** HD44780 LCD ekran içeriğini döndürür */
  lcdMetni(id: string): LcdDurumu | null {
    const lcd = this.lcdler.get(id)
    if (!lcd) return null
    const satirlar: string[] = []
    for (let r = 0; r < LCD_SATIR; r++) {
      satirlar.push(lcd.ddram.slice(r * LCD_SUTUN, (r + 1) * LCD_SUTUN).join(''))
    }
    const imlecSatir = Math.floor(lcd.imlec / LCD_SUTUN)
    const imlecSutun = lcd.imlec % LCD_SUTUN
    return {
      satirlar,
      ekranAcik: lcd.ekranAcik,
      imlec: lcd.ekranAcik ? { satir: Math.min(1, imlecSatir), sutun: Math.min(LCD_SUTUN - 1, imlecSutun) } : null
    }
  }

  private lcdGuncelle(): void {
    for (const lcd of this.lcdler.values()) {
      const e = lcd.pinler.e
      if (!e) continue
      const eYuksek = this.portlar[e.port].pinState(e.bit) === PinState.High
      if (lcd.sonE && !eYuksek) {
        const rs = this.pinLojik(this.rolPin(lcd, 'rs'))
        const d4 = this.pinLojik(this.rolPin(lcd, 'd4')) ? 1 : 0
        const d5 = this.pinLojik(this.rolPin(lcd, 'd5')) ? 2 : 0
        const d6 = this.pinLojik(this.rolPin(lcd, 'd6')) ? 4 : 0
        const d7 = this.pinLojik(this.rolPin(lcd, 'd7')) ? 8 : 0
        const nibble = d4 | d5 | d6 | d7
        if (lcd.ustNibble === null) {
          lcd.ustNibble = nibble
        } else {
          const bayt = (lcd.ustNibble << 4) | nibble
          lcd.ustNibble = null
          if (rs) this.lcdVeriYaz(lcd, bayt)
          else this.lcdKomutIsle(lcd, bayt)
        }
      }
      lcd.sonE = eYuksek
    }
  }

  private rolPin(lcd: LcdIciDurum, rol: string): string | undefined {
    const e = lcd.pinler[rol]
    if (!e) return undefined
    return PORT_PINLERI[e.port][e.bit]
  }

  private lcdVeriYaz(lcd: LcdIciDurum, bayt: number): void {
    if (lcd.cgramAdresi !== null) {
      // CGRAM özel karakterleri şimdilik yalnızca tüketiliyor
      lcd.cgramAdresi = (lcd.cgramAdresi + 1) % 64
      return
    }
    const adres = Math.max(0, Math.min(lcd.ddram.length - 1, lcd.imlec))
    // HD44780 ROM karakterleri: yazdırılabilir ASCII dışını boş bırakma, '?' göster
    lcd.ddram[adres] = bayt >= 32 && bayt < 127 ? String.fromCharCode(bayt) : bayt === 0xdf ? '°' : '?'
    lcd.imlec = this.lcdSonrakiAdres(lcd.imlec, lcd.girisYonu)
  }

  private lcdKomutIsle(lcd: LcdIciDurum, bayt: number): void {
    if (bayt === 0x01) {
      lcd.ddram = new Array(LCD_SUTUN * LCD_SATIR).fill(' ')
      lcd.imlec = 0
      lcd.girisYonu = 1
      lcd.cgramAdresi = null
    } else if (bayt === 0x02) {
      lcd.imlec = 0
      lcd.cgramAdresi = null
    } else if (bayt >= 0x04 && bayt <= 0x07) {
      lcd.girisYonu = bayt & 2 ? 1 : -1
    } else if (bayt >= 0x08 && bayt <= 0x0f) {
      lcd.ekranAcik = Boolean(bayt & 4)
    } else if (bayt >= 0x10 && bayt <= 0x1f) {
      // İmleç/ekran kaydırma: temel uygulamada yok sayılır
    } else if (bayt >= 0x20 && bayt <= 0x3f) {
      lcd.satirSayisi = bayt & 8 ? 2 : 1
    } else if (bayt >= 0x40 && bayt <= 0x7f) {
      lcd.cgramAdresi = bayt & 0x3f
    } else if (bayt >= 0x80) {
      const ham = bayt & 0x7f
      lcd.imlec = ham <= 0x0f ? ham : ham >= 0x40 && ham <= 0x4f ? ham - 0x40 + LCD_SUTUN : 0
      lcd.cgramAdresi = null
    }
  }

  /** 0..31 arası doğrusal ekran konumunda bir sonraki hücre (16x2 sarmalı) */
  private lcdSonrakiAdres(adres: number, yon: 1 | -1): number {
    const toplam = LCD_SUTUN * LCD_SATIR
    const sonraki = adres + yon
    if (sonraki < 0) return toplam - 1
    if (sonraki >= toplam) return 0
    return sonraki
  }

  private hcsr04Guncelle(): void {
    for (const sensor of this.hcsr04ler.values()) {
      const trig = this.pinDurumu(sensor.trigPin)
      const yeniTrigl = trig.yuksek
      if (sensor.trigOnceki && !yeniTrigl) {
        const yuk = this.pinYukselisCevrim[sensor.trigPin]
        const darbeUs = yuk !== undefined ? (this.cpu.cycles - yuk) / 16 : 0
        if (darbeUs >= 2) this.hcsr04EchoBaslat(sensor.echoPin, sensor.mesafeCm)
      }
      sensor.trigOnceki = yeniTrigl
    }
  }

  private hcsr04EchoBaslat(echoPin: string, mesafeCm: number): void {
    const eslesme = UNO_PIN_ESLESMESI[echoPin]
    if (!eslesme) return
    const port = this.portlar[eslesme.port]
    const sureUs = Math.max(20, Math.min(25000, mesafeCm * 58))
    this.cpu.addClockEvent(() => {
      port.setPin(eslesme.bit, true)
      this.cpu.addClockEvent(() => {
        port.setPin(eslesme.bit, false)
      }, Math.max(1, Math.round(sureUs * 16)))
    }, 20 * 16)
  }

  /** CPU'nun toplam çalıştırdığı çevrim sayısı (test/ölçüm için) */
  get cevrimSayisi(): number {
    return this.cpu.cycles
  }
}
