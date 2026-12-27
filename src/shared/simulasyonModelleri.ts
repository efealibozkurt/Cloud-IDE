/**
 * İndirilebilir / kurulabilir simülasyon modelleri kataloğu.
 *
 * Bir model, sağ paneldeki simülasyonun bir sensörü nasıl göstereceğini ve hangi
 * Arduino kütüphanesiyle eşleştiğini anlatır. Modelin davranış kodu uygulamada
 * hazırdır; katalog kaydı modelin adını, pinlerini, değer aralığını ve bağlı olduğu
 * kütüphaneyi taşır. Kullanıcı kütüphane kurarken eşleşen model henüz kurulu
 * değilse "simülatör modeli de indirilsin mi?" diye sorulur; kabul edilirse model
 * bu katalogdan kurulur (ana süreçte kullanıcı verisine JSON olarak yazılır).
 */

export type SimulasyonModelDavranisi = 'analog-sensor' | 'dijital-sensor' | 'i2c-bme280'
export type SimulasyonModelBilesenTuru = 'analog-sensor' | 'dijital-sensor' | 'bme280'

export interface AnalogAralik {
  min: number
  max: number
  varsayilan: number
  birim: string
  adim?: number
}

export interface ModelDegerAlani {
  anahtar: string
  etiket: string
  min: number
  max: number
  varsayilan: number
  adim: number
  birim: string
}

export type ModelIkonu =
  | 'isi'
  | 'gaz'
  | 'nem'
  | 'yagmur'
  | 'ses'
  | 'kuvvet'
  | 'esneme'
  | 'alev'
  | 'ir'
  | 'hall'
  | 'titresim'
  | 'egim'
  | 'cips'

export interface SimulasyonModeli {
  id: string
  ad: string
  kategori: 'sensor'
  aciklama: string
  davranis: SimulasyonModelDavranisi
  bilesenTuru: SimulasyonModelBilesenTuru
  /** Modelin görünmesi için kurulu olması gereken kütüphane adı (varsa) */
  kutuphaneler?: string[]
  pinRolleri: Array<{ rol: string; etiket: string }>
  varsayilanPinler?: Record<string, string>
  analog?: AnalogAralik
  degerAlanlari?: ModelDegerAlani[]
  ikon?: ModelIkonu
  renk?: string
  surum: string
}

const ANALOG_PIN = { rol: 'ana', etiket: 'Sinyal' }
const DIJITAL_PIN = { rol: 'ana', etiket: 'Sinyal' }

export const SIMULASYON_MODEL_KATALOGU: readonly SimulasyonModeli[] = [
  {
    id: 'ntc-sicaklik',
    ad: 'NTC Sıcaklık Sensörü',
    kategori: 'sensor',
    aciklama: 'Analog sıcaklık sensörü (NTC termistör modülü). Sinyal pinini A0–A5 arasına bağlayın.',
    davranis: 'analog-sensor',
    bilesenTuru: 'analog-sensor',
    pinRolleri: [ANALOG_PIN],
    analog: { min: -20, max: 100, varsayilan: 25, birim: '°C', adim: 0.5 },
    ikon: 'isi',
    renk: '#f97316',
    surum: '1.0.0'
  },
  {
    id: 'mq2-gaz',
    ad: 'MQ-2 Gaz Sensörü',
    kategori: 'sensor',
    aciklama: 'Yanıcı gaz / duman sensörü. Analog çıkışı A0–A5 pinlerinden birine gider.',
    davranis: 'analog-sensor',
    bilesenTuru: 'analog-sensor',
    pinRolleri: [ANALOG_PIN],
    analog: { min: 0, max: 1000, varsayilan: 150, birim: 'ppm', adim: 10 },
    ikon: 'gaz',
    renk: '#ef4444',
    surum: '1.0.0'
  },
  {
    id: 'toprak-nem',
    ad: 'Toprak Nemi Sensörü',
    kategori: 'sensor',
    aciklama: 'Kapasitif toprak nemi modülü; ıslaklık arttıkça analog çıkış değişir.',
    davranis: 'analog-sensor',
    bilesenTuru: 'analog-sensor',
    pinRolleri: [ANALOG_PIN],
    analog: { min: 0, max: 100, varsayilan: 40, birim: '%', adim: 1 },
    ikon: 'nem',
    renk: '#22c55e',
    surum: '1.0.0'
  },
  {
    id: 'yagmur-sensoru',
    ad: 'Yağmur Sensörü',
    kategori: 'sensor',
    aciklama: 'Yağmur damlaları arttıkça analog çıkışı değişen sensör modülü.',
    davranis: 'analog-sensor',
    bilesenTuru: 'analog-sensor',
    pinRolleri: [ANALOG_PIN],
    analog: { min: 0, max: 100, varsayilan: 0, birim: '%', adim: 1 },
    ikon: 'yagmur',
    renk: '#38bdf8',
    surum: '1.0.0'
  },
  {
    id: 'ses-sensoru',
    ad: 'Ses Seviyesi Sensörü',
    kategori: 'sensor',
    aciklama: 'Mikrofon + yükselteç modülü; ses şiddetini analog voltaj olarak verir.',
    davranis: 'analog-sensor',
    bilesenTuru: 'analog-sensor',
    pinRolleri: [ANALOG_PIN],
    analog: { min: 0, max: 100, varsayilan: 20, birim: '%', adim: 1 },
    ikon: 'ses',
    renk: '#a78bfa',
    surum: '1.0.0'
  },
  {
    id: 'kuvvet-fsr',
    ad: 'Kuvvet Sensörü (FSR)',
    kategori: 'sensor',
    aciklama: 'Basınca duyarlı direnç (FSR) modülü; analog çıkış verir.',
    davranis: 'analog-sensor',
    bilesenTuru: 'analog-sensor',
    pinRolleri: [ANALOG_PIN],
    analog: { min: 0, max: 100, varsayilan: 0, birim: '%', adim: 1 },
    ikon: 'kuvvet',
    renk: '#f59e0b',
    surum: '1.0.0'
  },
  {
    id: 'flex-sensoru',
    ad: 'Esneme Sensörü (Flex)',
    kategori: 'sensor',
    aciklama: 'Büküldükçe direnci değişen esneme sensörü; analog girişe bağlanır.',
    davranis: 'analog-sensor',
    bilesenTuru: 'analog-sensor',
    pinRolleri: [ANALOG_PIN],
    analog: { min: 0, max: 100, varsayilan: 0, birim: '%', adim: 1 },
    ikon: 'esneme',
    renk: '#eab308',
    surum: '1.0.0'
  },
  {
    id: 'alev-sensoru',
    ad: 'Alev Sensörü',
    kategori: 'sensor',
    aciklama: 'Alev / IR kaynağı algılandığında dijital çıkışı değişen sensör modülü.',
    davranis: 'dijital-sensor',
    bilesenTuru: 'dijital-sensor',
    pinRolleri: [DIJITAL_PIN],
    ikon: 'alev',
    renk: '#f43f5e',
    surum: '1.0.0'
  },
  {
    id: 'ir-engel',
    ad: 'IR Engel Sensörü',
    kategori: 'sensor',
    aciklama: 'Kızılötesi yansıma sensörü; önünde engel varken dijital çıkışı değişir.',
    davranis: 'dijital-sensor',
    bilesenTuru: 'dijital-sensor',
    pinRolleri: [DIJITAL_PIN],
    ikon: 'ir',
    renk: '#06b6d4',
    surum: '1.0.0'
  },
  {
    id: 'hall-sensoru',
    ad: 'Hall Manyetik Sensör',
    kategori: 'sensor',
    aciklama: 'Mıknatıs yaklaşınca dijital çıkışını değiştiren manyetik sensör.',
    davranis: 'dijital-sensor',
    bilesenTuru: 'dijital-sensor',
    pinRolleri: [DIJITAL_PIN],
    ikon: 'hall',
    renk: '#8b5cf6',
    surum: '1.0.0'
  },
  {
    id: 'titresim-sensoru',
    ad: 'Titreşim Sensörü',
    kategori: 'sensor',
    aciklama: 'Sarsıntı / titreşim algılayan dijital anahtar modülü.',
    davranis: 'dijital-sensor',
    bilesenTuru: 'dijital-sensor',
    pinRolleri: [DIJITAL_PIN],
    ikon: 'titresim',
    renk: '#fb7185',
    surum: '1.0.0'
  },
  {
    id: 'egim-anahtari',
    ad: 'Eğim Anahtarı (Tilt)',
    kategori: 'sensor',
    aciklama: 'Eğildiğinde veya ters çevrildiğinde dijital çıkışı değişen eğim anahtarı.',
    davranis: 'dijital-sensor',
    bilesenTuru: 'dijital-sensor',
    pinRolleri: [DIJITAL_PIN],
    ikon: 'egim',
    renk: '#14b8a6',
    surum: '1.0.0'
  },
  {
    id: 'bme280',
    ad: 'BME280 (I2C)',
    kategori: 'sensor',
    aciklama: 'Sıcaklık, bağıl nem ve basınç sensörü. I2C hattı Uno’da A4 (SDA) ve A5 (SCL) pinleridir.',
    davranis: 'i2c-bme280',
    bilesenTuru: 'bme280',
    kutuphaneler: ['Adafruit BME280 Library'],
    pinRolleri: [
      { rol: 'sda', etiket: 'SDA' },
      { rol: 'scl', etiket: 'SCL' }
    ],
    varsayilanPinler: { sda: 'A4', scl: 'A5' },
    degerAlanlari: [
      { anahtar: 'sicaklik', etiket: 'Sıcaklık', min: -40, max: 85, varsayilan: 24, adim: 0.5, birim: '°C' },
      { anahtar: 'nem', etiket: 'Nem', min: 0, max: 100, varsayilan: 50, adim: 1, birim: '%' },
      { anahtar: 'basinc', etiket: 'Basınç', min: 300, max: 1100, varsayilan: 1013, adim: 1, birim: 'hPa' }
    ],
    ikon: 'cips',
    renk: '#60a5fa',
    surum: '1.0.0'
  }
]

export function simulasyonModeliBul(id: string): SimulasyonModeli | undefined {
  return SIMULASYON_MODEL_KATALOGU.find((m) => m.id === id)
}

/** Bir kütüphane adına bağlı simülasyon modeli var mı? */
export function kutuphaneIcinSimulasyonModeli(kutuphaneAdi: string): SimulasyonModeli | undefined {
  const ad = kutuphaneAdi.trim().toLowerCase()
  if (!ad) return undefined
  return SIMULASYON_MODEL_KATALOGU.find((m) => (m.kutuphaneler ?? []).some((k) => k.trim().toLowerCase() === ad))
}

/** Modelin varsayılan değer sözlüğü (çok değerli modeller için) */
export function modelVarsayilanDegerleri(model: SimulasyonModeli): Record<string, number> {
  const sonuc: Record<string, number> = {}
  for (const alan of model.degerAlanlari ?? []) sonuc[alan.anahtar] = alan.varsayilan
  return sonuc
}

/** Analog modelin 0–100 arası normalize değerini gerçek birime çevirir */
export function analogGercekDeger(model: SimulasyonModeli, yuzde: number): number {
  const a = model.analog
  if (!a) return yuzde
  const oran = Math.max(0, Math.min(100, yuzde)) / 100
  return a.min + oran * (a.max - a.min)
}

/** Modelin kısa değer etiketi (kartlarda gösterilir) */
export function modelDegerMetni(model: SimulasyonModeli, yuzde: number): string {
  const a = model.analog
  if (!a) return `%${Math.round(yuzde)}`
  const deger = analogGercekDeger(model, yuzde)
  const ondalik = (a.adim ?? 1) < 1 ? 1 : 0
  return `${deger.toFixed(ondalik)} ${a.birim}`
}

/** IPC sonucu: katalogdaki bir modelin kurulu olup olmadığı */
export interface SimulasyonModelDurumu {
  model: SimulasyonModeli
  installed: boolean
}
