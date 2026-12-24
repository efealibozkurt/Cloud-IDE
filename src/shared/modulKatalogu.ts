import { pinHaritasi, type HaritaPini, type PinOzellik } from './pinHaritasi'
import type { BaglantiHatti, BaglantiKilavuzu, KabloRengi } from './baglantiKilavuzu'

export type ModulKategorisi = 'sensor' | 'ekran' | 'haberlesme' | 'hareket'

export interface ModulPinTanimi {
  /** Makro ve UI anahtarı (ör. DATA, TRIG, CS) */
  rol: string
  etiket: string
  zorunluOzellik?: PinOzellik
  cikisGerekli?: boolean
  varsayilanI2c?: 'sda' | 'scl'
  varsayilanSpi?: 'sck' | 'miso' | 'mosi' | 'ss'
  kabloRengi?: KabloRengi
}

export interface ModulSablonu {
  id: string
  ad: string
  kategori: ModulKategorisi
  kisaAciklama: string
  besleme: string
  kutuphane?: string
  includeSatirlari: string[]
  pinler: ModulPinTanimi[]
  globalKod: (pinAdlari: Record<string, string>) => string
  setupKod: (pinAdlari: Record<string, string>) => string
  not?: string
}

export const MODUL_KATALOGU: ModulSablonu[] = [
  {
    id: 'dht22',
    ad: 'DHT22 Sıcaklık & Nem',
    kategori: 'sensor',
    kisaAciklama: 'Dijital sıcaklık ve bağıl nem sensörü (AM2302)',
    besleme: '3.3V – 5V',
    kutuphane: 'DHT sensor library',
    includeSatirlari: ['#include <DHT.h>'],
    pinler: [{ rol: 'DATA', etiket: 'DATA', cikisGerekli: true, kabloRengi: 'sari' }],
    globalKod: (p) => `DHT dht(${p.DATA}, DHT22);`,
    setupKod: () => 'dht.begin();',
    not: '3 pinli modül değilse DATA–VCC arasına 4.7k–10kΩ pull-up direnci ekleyin.'
  },
  {
    id: 'oled-ssd1306',
    ad: 'OLED SSD1306 (128×64, I2C)',
    kategori: 'ekran',
    kisaAciklama: 'I2C monokrom OLED ekran (0x3C)',
    besleme: '3.3V – 5V',
    kutuphane: 'Adafruit SSD1306',
    includeSatirlari: ['#include <Wire.h>', '#include <Adafruit_GFX.h>', '#include <Adafruit_SSD1306.h>'],
    pinler: [
      { rol: 'SDA', etiket: 'SDA (I2C)', varsayilanI2c: 'sda', kabloRengi: 'mavi' },
      { rol: 'SCL', etiket: 'SCL (I2C)', varsayilanI2c: 'scl', kabloRengi: 'sari' }
    ],
    globalKod: () => 'Adafruit_SSD1306 ekran(128, 64, &Wire, -1);',
    setupKod: () => 'ekran.begin(SSD1306_SWITCHCAPVCC, 0x3C);\nekran.clearDisplay();\nekran.display();'
  },
  {
    id: 'lora-sx1278',
    ad: 'LoRa SX1278 (RA-02, SPI)',
    kategori: 'haberlesme',
    kisaAciklama: '433 MHz uzun menzil radyo modülü',
    besleme: '3.3V (5V VERMEYİN)',
    kutuphane: 'LoRa',
    includeSatirlari: ['#include <SPI.h>', '#include <LoRa.h>'],
    pinler: [
      { rol: 'NSS', etiket: 'NSS / CS', cikisGerekli: true, varsayilanSpi: 'ss', kabloRengi: 'turuncu' },
      { rol: 'RST', etiket: 'RESET', cikisGerekli: true, kabloRengi: 'yesil' },
      { rol: 'DIO0', etiket: 'DIO0 (IRQ)', zorunluOzellik: 'kesme', kabloRengi: 'beyaz' }
    ],
    globalKod: () => '',
    setupKod: (p) => `LoRa.setPins(${p.NSS}, ${p.RST}, ${p.DIO0});\nLoRa.begin(433E6);`,
    not: 'Güç vermeden önce anteni takın ve modülü yalnızca 3.3V ile besleyin.'
  },
  {
    id: 'hc-sr04',
    ad: 'HC-SR04 Ultrasonik Mesafe',
    kategori: 'sensor',
    kisaAciklama: '2–400 cm arası mesafe ölçümü',
    besleme: '5V (ESP32 ECHO için gerilim bölücü)',
    includeSatirlari: [],
    pinler: [
      { rol: 'TRIG', etiket: 'TRIG', cikisGerekli: true, kabloRengi: 'turuncu' },
      { rol: 'ECHO', etiket: 'ECHO', kabloRengi: 'yesil' }
    ],
    globalKod: () => '',
    setupKod: (p) => `pinMode(${p.TRIG}, OUTPUT);\npinMode(${p.ECHO}, INPUT);`
  },
  {
    id: 'servo-sg90',
    ad: 'Servo Motor SG90',
    kategori: 'hareket',
    kisaAciklama: '0–180° mikro servo motor',
    besleme: '5V (harici besleme önerilir)',
    kutuphane: 'Servo',
    includeSatirlari: ['#include <Servo.h>'],
    pinler: [{ rol: 'PWM', etiket: 'Sinyal (PWM)', zorunluOzellik: 'pwm', cikisGerekli: true, kabloRengi: 'turuncu' }],
    globalKod: () => 'Servo servoMotor;',
    setupKod: (p) => `servoMotor.attach(${p.PWM});`
  },
  {
    id: 'bme280',
    ad: 'BME280 Sıcaklık / Nem / Basınç',
    kategori: 'sensor',
    kisaAciklama: 'Hassas I2C çevresel sensör (0x76)',
    besleme: '3.3V',
    kutuphane: 'Adafruit BME280 Library',
    includeSatirlari: ['#include <Wire.h>', '#include <Adafruit_BME280.h>'],
    pinler: [
      { rol: 'SDA', etiket: 'SDA (I2C)', varsayilanI2c: 'sda', kabloRengi: 'mavi' },
      { rol: 'SCL', etiket: 'SCL (I2C)', varsayilanI2c: 'scl', kabloRengi: 'sari' }
    ],
    globalKod: () => 'Adafruit_BME280 bme;',
    setupKod: () => 'bme.begin(0x76);'
  },
  {
    id: 'ds18b20',
    ad: 'DS18B20 Sıcaklık Sensörü',
    kategori: 'sensor',
    kisaAciklama: '1-Wire su geçirmez sıcaklık probu',
    besleme: '3.3V – 5V',
    kutuphane: 'DallasTemperature',
    includeSatirlari: ['#include <OneWire.h>', '#include <DallasTemperature.h>'],
    pinler: [{ rol: 'DATA', etiket: 'DATA (1-Wire)', cikisGerekli: true, kabloRengi: 'sari' }],
    globalKod: (p) => `OneWire oneWire(${p.DATA});\nDallasTemperature sicaklikSensoru(&oneWire);`,
    setupKod: () => 'sicaklikSensoru.begin();',
    not: 'DATA ile VCC arasına 4.7kΩ pull-up direnci gerekir.'
  },
  {
    id: 'role-modul',
    ad: 'Röle Modülü (1 Kanal)',
    kategori: 'hareket',
    kisaAciklama: 'Dijital çıkışla yüksek akım anahtarlama',
    besleme: '5V',
    includeSatirlari: [],
    pinler: [{ rol: 'IN', etiket: 'IN (Tetik)', cikisGerekli: true, kabloRengi: 'turuncu' }],
    globalKod: () => '',
    setupKod: (p) => `pinMode(${p.IN}, OUTPUT);\ndigitalWrite(${p.IN}, LOW);`
  },
  {
    id: 'neopixel',
    ad: 'WS2812B NeoPixel Şerit',
    kategori: 'ekran',
    kisaAciklama: 'Adreslenebilir RGB LED şerit',
    besleme: '5V',
    kutuphane: 'Adafruit NeoPixel',
    includeSatirlari: ['#include <Adafruit_NeoPixel.h>'],
    pinler: [{ rol: 'DIN', etiket: 'DIN (Veri)', cikisGerekli: true, kabloRengi: 'yesil' }],
    globalKod: (p) => `Adafruit_NeoPixel serit(8, ${p.DIN}, NEO_GRB + NEO_KHZ800);`,
    setupKod: () => 'serit.begin();\nserit.show();'
  },
  {
    id: 'mpu6050',
    ad: 'MPU6050 İvmeölçer & Jiroskop',
    kategori: 'sensor',
    kisaAciklama: '6 eksenli I2C IMU sensörü (0x68)',
    besleme: '3.3V – 5V',
    kutuphane: 'Adafruit MPU6050',
    includeSatirlari: ['#include <Wire.h>', '#include <Adafruit_MPU6050.h>'],
    pinler: [
      { rol: 'SDA', etiket: 'SDA (I2C)', varsayilanI2c: 'sda', kabloRengi: 'mavi' },
      { rol: 'SCL', etiket: 'SCL (I2C)', varsayilanI2c: 'scl', kabloRengi: 'sari' }
    ],
    globalKod: () => 'Adafruit_MPU6050 mpu;',
    setupKod: () => 'mpu.begin();'
  }
]

function kodSabiti(pin: HaritaPini): string {
  // Arduino kodu `D5` yerine ESP32/ESP8266'da çoğu zaman sayısal GPIO ister; AVR'de `A0` veya sayısal pin çalışır.
  if (pin.etiket.startsWith('GPIO')) return String(pin.numara)
  if (/^A\d+$/.test(pin.etiket)) return pin.etiket
  if (/^D\d+$/.test(pin.etiket)) return String(pin.numara)
  return String(pin.numara)
}

export function kullanilabilirPinler(fqbn?: string | null): HaritaPini[] {
  const harita = pinHaritasi(fqbn)
  if (!harita) return []
  return harita.gruplar.flatMap((g) => g.pinler).filter((p) => !p.ozellikler.includes('flash'))
}

/**
 * Seçili kartın pin haritasına göre çakışmasız, güvenli varsayılan pinleri seçer.
 * Flash, UART (0/1), strapping ve salt-giriş çıkış hatalarından kaçınır.
 */
export function onerilenPinler(modul: ModulSablonu, fqbn: string | null | undefined, kullanilanPinler: number[]): Record<string, string> {
  const adaylar = kullanilabilirPinler(fqbn)
  const sonuc: Record<string, string> = {}
  const ayrilan = new Set(kullanilanPinler)

  const enIyiSec = (tan: ModulPinTanimi): HaritaPini | undefined => {
    // I2C ve SPI hatları kendi sabit kart pinlerini tercih eder
    if (tan.varsayilanI2c) {
      const i2c = adaylar.filter((p) => p.ozellikler.includes('i2c'))
      if (tan.varsayilanI2c === 'sda') return i2c.find((p) => /SDA/i.test(p.not ?? '')) ?? i2c[0]
      if (tan.varsayilanI2c === 'scl') return i2c.find((p) => /SCL/i.test(p.not ?? '')) ?? i2c[1] ?? i2c[0]
    }
    if (tan.varsayilanSpi === 'ss') {
      const spi = adaylar.filter((p) => p.ozellikler.includes('spi') && !ayrilan.has(p.numara) && !p.ozellikler.includes('strapping'))
      if (spi[0]) return spi[0]
    }

    const suz = (strappingIzin: boolean, uartIzin: boolean, mesgulIzin: boolean): HaritaPini | undefined =>
      adaylar.find((p) => {
        if (!mesgulIzin && ayrilan.has(p.numara)) return false
        if (tan.cikisGerekli && p.ozellikler.includes('sadece-giris')) return false
        if (tan.zorunluOzellik && !p.ozellikler.includes(tan.zorunluOzellik)) return false
        if (!strappingIzin && p.ozellikler.includes('strapping')) return false
        if (!uartIzin && p.ozellikler.includes('uart')) return false
        return true
      })

    return suz(false, false, false) ?? suz(true, false, false) ?? suz(true, true, false) ?? suz(true, true, true)
  }

  for (const pin of modul.pinler) {
    const secilen = enIyiSec(pin)
    if (secilen) {
      sonuc[pin.rol] = kodSabiti(secilen)
      if (!pin.varsayilanI2c) ayrilan.add(secilen.numara)
    } else {
      sonuc[pin.rol] = pin.varsayilanI2c === 'sda' ? 'SDA' : pin.varsayilanI2c === 'scl' ? 'SCL' : '2'
    }
  }
  return sonuc
}

function makroOneki(modulId: string): string {
  return modulId.replace(/[^A-Za-z0-9]+/g, '_').toUpperCase()
}

export function modulSnippetiOlustur(modul: ModulSablonu, atananPinler: Record<string, string>): {
  baslik: string
  globalBlok: string
  setupBlok: string
} {
  const onek = makroOneki(modul.id)
  const pinAdlari: Record<string, string> = {}
  const defineSatirlari: string[] = []
  for (const p of modul.pinler) {
    const makro = `${onek}_${p.rol}_PIN`
    pinAdlari[p.rol] = makro
    defineSatirlari.push(`#define ${makro} ${atananPinler[p.rol] ?? '2'}`)
  }
  const baslik = [...modul.includeSatirlari, ...defineSatirlari].join('\n')
  const globalBlok = modul.globalKod(pinAdlari)
  const setupBlok = modul.setupKod(pinAdlari)
  return { baslik, globalBlok, setupBlok }
}

/** Mevcut `.ino` kodunu bozmadan `#include`/`#define`, global nesne ve `setup()` içine ekler. */
export function modulKoduBirlestir(mevcutKod: string, modul: ModulSablonu, atananPinler: Record<string, string>): string {
  const { baslik, globalBlok, setupBlok } = modulSnippetiOlustur(modul, atananPinler)
  let kod = mevcutKod

  const eksikBasliklar = baslik
    .split('\n')
    .filter((satir) => satir.trim() && !kod.includes(satir.trim()))
  const eklenecekUst = [`// --- ${modul.ad} ---`, ...eksikBasliklar, ...(globalBlok && !kod.includes(globalBlok.split('\n')[0]) ? [globalBlok] : [])]
    .filter(Boolean)
    .join('\n')

  if (/void\s+setup\s*\(/.test(kod)) {
    kod = kod.replace(/(\bvoid\s+setup\s*\()/, `${eklenecekUst}\n\n$1`)
  } else {
    kod = `${eklenecekUst}\n\n${kod}`
  }

  if (setupBlok && !kod.includes(setupBlok.split('\n')[0])) {
    const setupEslesme = /\bvoid\s+setup\s*\([^)]*\)\s*\{/.exec(kod)
    if (setupEslesme) {
      const pozisyon = setupEslesme.index + setupEslesme[0].length
      const girinti = setupBlok
        .split('\n')
        .map((s) => `  ${s}`)
        .join('\n')
      kod = `${kod.slice(0, pozisyon)}\n  // ${modul.ad}\n${girinti}${kod.slice(pozisyon)}`
    }
  }
  return kod
}

export function modulBaglantiGirdileri(
  modul: ModulSablonu,
  atananPinler: Record<string, string>,
  mevcut: BaglantiKilavuzu | null,
  kartAdi: string,
  fqbn?: string | null
): BaglantiKilavuzu {
  const voltaj3v3 = /esp32|esp8266|rp2040|stm32|deneyap/i.test(`${fqbn ?? ''} ${kartAdi}`)
  const temel: BaglantiKilavuzu = mevcut ?? {
    kaynak: 'statik',
    kartAdi,
    fqbn: fqbn ?? undefined,
    ozet: `${kartAdi} için modül bağlantı planı`,
    mantikVoltaj: voltaj3v3 ? '3.3V' : '5V',
    bilesenler: [],
    baglantilar: [],
    uyarilar: [],
    tamamlananlar: [],
    guncellemeZamani: Date.now()
  }

  const bilesenVar = temel.bilesenler.some((b) => b.ad === modul.ad)
  const bilesenler = bilesenVar
    ? temel.bilesenler
    : [...temel.bilesenler, { ad: modul.ad, tur: modul.kategori, voltaj: modul.besleme, aciklama: modul.kisaAciklama }]

  const yeniHatlar: BaglantiHatti[] = [
    ...modul.pinler.map((p, idx) => ({
      id: `${modul.id}-${p.rol.toLowerCase()}-${idx}`,
      bilesen: modul.ad,
      bilesenPini: p.etiket,
      kartPini: atananPinler[p.rol] ?? '–',
      renk: p.kabloRengi ?? ('mavi' as KabloRengi),
      not: modul.not
    })),
    {
      id: `${modul.id}-vcc`,
      bilesen: modul.ad,
      bilesenPini: 'VCC',
      kartPini: modul.besleme.startsWith('5V') ? '5V' : '3V3',
      renk: 'kirmizi' as KabloRengi
    },
    { id: `${modul.id}-gnd`, bilesen: modul.ad, bilesenPini: 'GND', kartPini: 'GND', renk: 'siyah' as KabloRengi }
  ].filter((h) => !temel.baglantilar.some((m) => m.bilesen === h.bilesen && m.bilesenPini === h.bilesenPini))

  return {
    ...temel,
    kartAdi: temel.kartAdi || kartAdi,
    fqbn: temel.fqbn ?? (fqbn ?? undefined),
    bilesenler,
    baglantilar: [...temel.baglantilar, ...yeniHatlar],
    uyarilar: modul.not && !temel.uyarilar.some((u) => u.mesaj === modul.not)
      ? [...temel.uyarilar, { seviye: 'dikkat', mesaj: modul.not }]
      : temel.uyarilar,
    guncellemeZamani: Date.now()
  }
}
