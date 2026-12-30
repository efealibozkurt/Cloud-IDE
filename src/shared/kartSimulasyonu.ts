import { pinHaritasi, type HaritaPini, type PinOzellik } from './pinHaritasi'
import { yorumlariTemizle } from './pinCheck'

/**
 * Sağ paneldeki etkileşimli kart görünümü ve bileşen (LED, buton, röle) tanımları.
 * Saf veri ve kurallar burada tutulur; çizim ve simülasyon renderer tarafındadır.
 */

export type SimulasyonKartTuru = 'uno' | 'mega' | 'stm32f407' | 'esp32' | 'deneyap-mini-v2'

export const TEMEL_BILESEN_TURLERI = ['led', 'buton', 'role'] as const
export const MEGA_BILESEN_TURLERI = ['led', 'buton', 'role', 'buzzer'] as const
export const STM32_BILESEN_TURLERI = ['led', 'buton', 'role', 'buzzer', 'potansiyometre', 'servo'] as const
export const BILESEN_TURLERI = [
  'led',
  'buton',
  'role',
  'buzzer',
  'potansiyometre',
  'ldr',
  'servo',
  'rgb-led',
  'hc-sr04',
  'lcd16x2'
] as const
export const MODEL_BILESEN_TURLERI = [
  'analog-sensor',
  'dijital-sensor',
  'bme280',
  'bmp280',
  'mpu6050',
  'hmc5883l',
  'qmc5883l',
  'gps'
] as const
export type ModelBilesenTuru = (typeof MODEL_BILESEN_TURLERI)[number]
export type BilesenTuru = (typeof BILESEN_TURLERI)[number] | ModelBilesenTuru

export type LedRengi = 'kirmizi' | 'yesil' | 'sari' | 'mavi'
export type ButonGerilimi = 'gnd' | 'vcc'

export interface BilesenPinRolu {
  rol: string
  etiket: string
}

export interface BilesenTanim {
  ad: string
  kisa: string
  pinRolleri: BilesenPinRolu[]
}

export const BILESEN_TANIMLARI: Record<BilesenTuru, BilesenTanim> = {
  led: { ad: 'LED', kisa: 'Dijital çıkış LEDi', pinRolleri: [{ rol: 'ana', etiket: 'Anot (+)' }] },
  buton: { ad: 'Buton', kisa: 'GND/VCC buton', pinRolleri: [{ rol: 'ana', etiket: 'Sinyal' }] },
  role: { ad: 'Röle', kisa: '1 kanal röle modülü', pinRolleri: [{ rol: 'ana', etiket: 'IN' }] },
  buzzer: { ad: 'Buzzer', kisa: 'Aktif/pasif buzzer', pinRolleri: [{ rol: 'ana', etiket: 'Sinyal' }] },
  potansiyometre: {
    ad: 'Potansiyometre',
    kisa: '0–5V analog giriş (kaydırmalı)',
    pinRolleri: [{ rol: 'ana', etiket: 'Orta uç (SIG)' }]
  },
  ldr: { ad: 'LDR (Işık)', kisa: 'Analog ışık sensörü', pinRolleri: [{ rol: 'ana', etiket: 'Sinyal' }] },
  servo: { ad: 'Servo SG90', kisa: 'PWM servo motor', pinRolleri: [{ rol: 'ana', etiket: 'Sinyal (PWM)' }] },
  'rgb-led': {
    ad: 'RGB LED',
    kisa: '3 pinli RGB LED (PWM)',
    pinRolleri: [
      { rol: 'r', etiket: 'Kırmızı' },
      { rol: 'g', etiket: 'Yeşil' },
      { rol: 'b', etiket: 'Mavi' }
    ]
  },
  'hc-sr04': {
    ad: 'HC-SR04',
    kisa: 'Ultrasonik mesafe sensörü',
    pinRolleri: [
      { rol: 'trig', etiket: 'TRIG' },
      { rol: 'echo', etiket: 'ECHO' }
    ]
  },
  lcd16x2: {
    ad: 'LCD 16×2',
    kisa: 'HD44780 karakter LCD (4 bit)',
    pinRolleri: [
      { rol: 'rs', etiket: 'RS' },
      { rol: 'e', etiket: 'E (Enable)' },
      { rol: 'd4', etiket: 'D4' },
      { rol: 'd5', etiket: 'D5' },
      { rol: 'd6', etiket: 'D6' },
      { rol: 'd7', etiket: 'D7' }
    ]
  },
  'analog-sensor': {
    ad: 'Analog Sensör',
    kisa: 'İndirilebilir model: analog giriş (A0–A5)',
    pinRolleri: [{ rol: 'ana', etiket: 'Sinyal' }]
  },
  'dijital-sensor': {
    ad: 'Dijital Sensör',
    kisa: 'İndirilebilir model: dijital giriş',
    pinRolleri: [{ rol: 'ana', etiket: 'Sinyal' }]
  },
  bme280: {
    ad: 'BME280',
    kisa: 'İndirilebilir model: I2C sıcaklık / nem / basınç',
    pinRolleri: [
      { rol: 'sda', etiket: 'SDA' },
      { rol: 'scl', etiket: 'SCL' }
    ]
  },
  bmp280: {
    ad: 'BMP280',
    kisa: 'İndirilebilir model: I2C sıcaklık / basınç',
    pinRolleri: [
      { rol: 'sda', etiket: 'SDA' },
      { rol: 'scl', etiket: 'SCL' }
    ]
  },
  mpu6050: {
    ad: 'MPU6050',
    kisa: 'İndirilebilir model: I2C ivmeölçer / jiroskop',
    pinRolleri: [
      { rol: 'sda', etiket: 'SDA' },
      { rol: 'scl', etiket: 'SCL' }
    ]
  },
  hmc5883l: {
    ad: 'HMC5883L',
    kisa: 'İndirilebilir model: I2C manyetik pusula',
    pinRolleri: [
      { rol: 'sda', etiket: 'SDA' },
      { rol: 'scl', etiket: 'SCL' }
    ]
  },
  qmc5883l: {
    ad: 'QMC5883L',
    kisa: 'İndirilebilir model: I2C manyetik pusula',
    pinRolleri: [
      { rol: 'sda', etiket: 'SDA' },
      { rol: 'scl', etiket: 'SCL' }
    ]
  },
  gps: {
    ad: 'GPS',
    kisa: 'İndirilebilir model: UART GPS (NMEA)',
    pinRolleri: [
      { rol: 'rx', etiket: 'RX' },
      { rol: 'tx', etiket: 'TX' }
    ]
  }
}

export interface SimBilesen {
  id: string
  tur: BilesenTuru
  /** Pin kimliği (ör. D13, A0, GPIO2); çok pinli bileşenlerde ilk rolün pini */
  pin: string
  etiket: string
  /** Çok pinli bileşenlerde rol → pin eşlemesi */
  pinler?: Record<string, string>
  /** LED için renk */
  renk?: LedRengi
  /** Buton için basınca hangi seviyeye çektiği: GND (INPUT_PULLUP) ya da VCC (harici pull-down) */
  gerilim?: ButonGerilimi
  /** Buton davranışı: anlik = basılı tutunca aktif; mandalli = her basıp bırakmada aç/kapa */
  davranis?: 'anlik' | 'mandalli'
  /** Analog/potansiyometre veya mesafe gibi ayarlanabilir değer */
  deger?: number
  /** İndirilebilir model bileşenlerinde model kimliği (ör. ntc-sicaklik, bme280) */
  modelId?: string
  /** Çok değerli model bileşenlerinde anahtar → değer (ör. BME280 sıcaklık/nem/basınç) */
  modelDegerleri?: Record<string, number>
  /** Anlık basılı durumu (yalnızca arayüz durumu; kalıcı değildir) */
  basili?: boolean
}

/** Çok pinli bileşen mi? */
export function cokPinliMi(tur: BilesenTuru): boolean {
  return BILESEN_TANIMLARI[tur].pinRolleri.length > 1
}

/** Bileşenin rol → pin haritası (eski tek pinli kayıtlarla da uyumlu) */
export function bilesenPinHaritasi(b: SimBilesen): Record<string, string> {
  if (b.pinler && Object.keys(b.pinler).length > 0) return b.pinler
  const roller = BILESEN_TANIMLARI[b.tur].pinRolleri
  return { [roller[0]?.rol ?? 'ana']: b.pin }
}

/** Bileşenin bağlı olduğu tüm pin kimlikleri */
export function bilesenPinleri(b: SimBilesen): string[] {
  return Object.values(bilesenPinHaritasi(b)).filter(Boolean)
}

/** Bazı bileşenlerin önerilen varsayılan pinleri (kullanıcı değiştirebilir) */
export const BILESEN_VARSAYILAN_PINLERI: Partial<Record<BilesenTuru, Record<string, string>>> = {
  'rgb-led': { r: 'D9', g: 'D10', b: 'D11' },
  'hc-sr04': { trig: 'D9', echo: 'D10' },
  lcd16x2: { rs: 'D12', e: 'D11', d4: 'D5', d5: 'D4', d6: 'D3', d7: 'D2' }
}

/** Kartın motoruna göre panelde sunulan bileşenler */
export function desteklenenBilesenler(tanim: KartSimulasyonTanimı): readonly BilesenTuru[] {
  if (tanim.motor === 'avr') return BILESEN_TURLERI
  if (tanim.tur === 'stm32f407') return STM32_BILESEN_TURLERI
  if (tanim.tur === 'mega') return MEGA_BILESEN_TURLERI
  return TEMEL_BILESEN_TURLERI
}

/** Çok pinli bileşenin varsayılan rol→pin kopyası; yoksa null */
export function varsayilanBilesenPinleri(tur: BilesenTuru): Record<string, string> | null {
  const varsayilan = BILESEN_VARSAYILAN_PINLERI[tur]
  return varsayilan ? { ...varsayilan } : null
}

/** Bileşenin bir rolünün Türkçe etiketi (ör. LCD için "RS") */
export function bilesenRolEtiketi(tur: BilesenTuru, rol: string): string {
  return BILESEN_TANIMLARI[tur].pinRolleri.find((r) => r.rol === rol)?.etiket ?? rol
}

/** Uno analog pin kimliğini ADC kanalına çevirir (A0→0 … A5→5); analog değilse null */
export function analogKanalNo(pinId: string): number | null {
  const m = /^A([0-5])$/.exec(pinId.trim())
  return m ? Number(m[1]) : null
}

/** Potansiyometre/LDR gibi analog giriş bileşenlerinden ADC kanal listesi üretir */
export function analogGirisleri(bilesenler: readonly SimBilesen[]): Array<{ kanal: number; voltaj: number }> {
  const kanallar = new Map<number, number>()
  for (const b of bilesenler) {
    if (b.tur !== 'potansiyometre' && b.tur !== 'ldr' && b.tur !== 'analog-sensor') continue
    const kanal = analogKanalNo(b.pin)
    if (kanal === null) continue
    const oran = Math.max(0, Math.min(100, b.deger ?? 50)) / 100
    kanallar.set(kanal, oran * 5)
  }
  return [...kanallar.entries()].map(([kanal, voltaj]) => ({ kanal, voltaj }))
}

export function bilesenDegerAraligi(tur: BilesenTuru): { min: number; max: number; varsayilan: number; birim: string } | null {
  if (tur === 'potansiyometre' || tur === 'ldr') return { min: 0, max: 100, varsayilan: 50, birim: '%' }
  if (tur === 'servo') return { min: 0, max: 180, varsayilan: 90, birim: '°' }
  if (tur === 'hc-sr04') return { min: 2, max: 400, varsayilan: 100, birim: 'cm' }
  return null
}

// ── Pin modu (IN/OUT · dijital/analog/PWM) ve bileşen–pin uygunluğu ──
export type PinYonu = 'in' | 'out'
export type PinSinyali = 'dijital' | 'analog' | 'pwm'

export interface PinModu {
  yon: PinYonu
  sinyali: PinSinyali
}

export const VARSAYILAN_PIN_MODU: PinModu = { yon: 'out', sinyali: 'dijital' }

/** Bir bileşen eklendiğinde pinin otomatik alacağı mod */
export function bilesenVarsayilanModu(tur: BilesenTuru): PinModu {
  if (tur === 'potansiyometre' || tur === 'ldr') return { yon: 'in', sinyali: 'analog' }
  if (tur === 'servo') return { yon: 'out', sinyali: 'pwm' }
  if (tur === 'buton') return { yon: 'in', sinyali: 'dijital' }
  return { yon: 'out', sinyali: 'dijital' }
}

/**
 * Bileşenin pini ve pin modu bu bileşen için uygun mu? Uygun değilse
 * kullanıcıya gösterilecek açıklamayı, uygunsa null döner.
 */
export function bilesenPinUygunMu(
  tur: BilesenTuru,
  pin: { ozellikler: readonly string[] },
  mod: PinModu
): string | null {
  const oz = pin.ozellikler
  if (tur === 'potansiyometre' || tur === 'ldr') {
    if (!oz.includes('adc')) return 'Potansiyometre yalnız ADC girişli pinlere bağlanır (PA0–PA7, PB0–PB1, PC0–PC5).'
    if (mod.yon !== 'in' || mod.sinyali !== 'analog') return 'Potansiyometre için pin IN · Analog (ADC) olmalı.'
    return null
  }
  if (tur === 'servo') {
    if (!oz.includes('pwm')) return 'Servo SG90 yalnız PWM çıkışlı pinlere bağlanır.'
    if (mod.yon !== 'out' || mod.sinyali !== 'pwm') return 'Servo SG90 için pin OUT · PWM olmalı.'
    return null
  }
  if (tur === 'buton') {
    if (mod.yon !== 'in' || mod.sinyali !== 'dijital') return 'Buton için pin IN · Dijital olmalı.'
    return null
  }
  if (tur === 'led' || tur === 'role' || tur === 'buzzer') {
    if (mod.yon !== 'out' || mod.sinyali !== 'dijital') return `${BILESEN_ADLARI[tur]} için pin OUT · Dijital olmalı.`
    return null
  }
  return null
}

export interface SimulasyonPini extends HaritaPini {
  /** Pin kimliği (etiketle aynı; D0, A0, GPIO4…) */
  id: string
  x: number
  y: number
}

export interface KartSimulasyonTanimı {
  tur: SimulasyonKartTuru
  ad: string
  fqbn: string
  /** 'avr': gerçek derleme + avr8js; 'gorsel': pinler elle test edilir, firmware çalıştırılmaz */
  motor: 'avr' | 'gorsel'
  genislik: number
  /** Bileşen kartlarının başladığı dikey konum */
  bilesenBaslangici: number
  board: { x: number; y: number; w: number; h: number }
  pinler: SimulasyonPini[]
}

export const BILESEN_ADLARI: Record<BilesenTuru, string> = {
  led: 'LED',
  buton: 'Buton',
  role: 'Röle',
  buzzer: 'Buzzer',
  potansiyometre: 'Potansiyometre',
  ldr: 'LDR (Işık)',
  servo: 'Servo SG90',
  'rgb-led': 'RGB LED',
  'hc-sr04': 'HC-SR04',
  lcd16x2: 'LCD 16×2',
  'analog-sensor': 'Analog Sensör',
  'dijital-sensor': 'Dijital Sensör',
  bme280: 'BME280',
  bmp280: 'BMP280',
  mpu6050: 'MPU6050',
  hmc5883l: 'HMC5883L',
  qmc5883l: 'QMC5883L',
  gps: 'GPS'
}

export const LED_RENKLERI: Record<LedRengi, { ad: string; hex: string; parlakHex: string }> = {
  kirmizi: { ad: 'Kırmızı', hex: '#ef4444', parlakHex: '#fca5a5' },
  yesil: { ad: 'Yeşil', hex: '#22c55e', parlakHex: '#86efac' },
  sari: { ad: 'Sarı', hex: '#facc15', parlakHex: '#fde68a' },
  mavi: { ad: 'Mavi', hex: '#3b82f6', parlakHex: '#93c5fd' }
}

export const EN_FAZLA_BILESEN = 12
export const BILESEN_KART_GENISLIGI = 182
export const BILESEN_KART_YUKSEKLIGI = 82
export const BILESEN_ALAN_BASLANGICI = 318
export const BILESEN_SATIR_ADIMI = 92
export const SIMULASYON_GENISLIGI = 420

/** Uno çiziminin (@wokwi/elements, 274.32×201.6 px) kart görünümündeki yeri */
const UNO_CIZIM = { x: 18, y: 34, w: 384, h: 282 }
const UNO_BILESEN_BASLANGICI = 362

// Pinlerin çizim üzerindeki x konumları (çizimin pinInfo değerleri)
const UNO_UST_PINLER: Record<string, number> = {
  D13: 125, D12: 134.5, D11: 144, D10: 153.5, D9: 163, D8: 173,
  D7: 189, D6: 198.5, D5: 208, D4: 217.5, D3: 227, D2: 236.5, D1: 246, D0: 255.5
}
const UNO_ALT_PINLER: Record<string, number> = {
  A0: 208, A1: 217.5, A2: 227, A3: 236.5, A4: 246, A5: 255.5
}

function unoKonumu(id: string): { x: number; y: number } | null {
  const olcek = UNO_CIZIM.w / 274.32
  const ust = UNO_UST_PINLER[id]
  const cizimX = ust ?? UNO_ALT_PINLER[id]
  if (cizimX === undefined) return null
  return {
    x: UNO_CIZIM.x + cizimX * olcek,
    y: UNO_CIZIM.y + (ust === undefined ? 191.5 : 9) * olcek
  }
}

/** ESP32 DevKit V1 çizimi (@wokwi/elements, 106.6×204.3 px) */
const ESP32_CIZIM = { x: 110, y: 30, w: 200, h: 383 }
const ESP32_BILESEN_BASLANGICI = 460

// Pinlerin çizim üzerindeki y konumları (çizimin pinInfo değerleri), GPIO numarasıyla
const ESP32_SOL_PINLER: Record<number, number> = {
  36: 34, 39: 44, 34: 53.1, 35: 62.9, 32: 72.2, 33: 81.7, 25: 91.3, 26: 101, 27: 110.8, 14: 120, 12: 130.4, 13: 139.5
}
const ESP32_SAG_PINLER: Record<number, number> = {
  23: 24, 22: 34, 1: 44, 3: 53.1, 21: 62.9, 19: 72.2, 18: 81.7, 5: 91.3, 17: 101, 16: 110.8, 4: 120, 2: 130.4, 15: 139.5
}

function esp32Konumu(numara: number): { x: number; y: number } | null {
  const olcek = ESP32_CIZIM.w / 106.6
  const yerlestir = (x: number, y: number): { x: number; y: number } => ({
    x: ESP32_CIZIM.x + x * olcek,
    y: ESP32_CIZIM.y + y * olcek
  })
  // GPIO0 başlıkta yoktur; karttaki BOOT düğmesinin üstünde gösterilir
  if (numara === 0) return yerlestir(82.9, 183.4)
  if (numara in ESP32_SOL_PINLER) return yerlestir(5, ESP32_SOL_PINLER[numara])
  if (numara in ESP32_SAG_PINLER) return yerlestir(101.3, ESP32_SAG_PINLER[numara])
  return null
}

const DENEYAP_PIN_TANIMLARI: Array<{ id: string; numara: number; ozellikler: PinOzellik[]; not?: string }> = [
  { id: 'D0', numara: 44, ozellikler: ['uart'], not: 'RX (UART0)' },
  { id: 'D1', numara: 43, ozellikler: ['uart'], not: 'TX (UART0)' },
  { id: 'D2', numara: 42, ozellikler: ['pwm'] },
  { id: 'D3', numara: 41, ozellikler: ['pwm'] },
  { id: 'D4', numara: 40, ozellikler: ['pwm', 'spi'], not: 'SPI MOSI' },
  { id: 'D5', numara: 39, ozellikler: ['pwm', 'spi'], not: 'SPI MISO' },
  { id: 'D6', numara: 38, ozellikler: ['pwm', 'spi'], not: 'SPI SCK' },
  { id: 'D7', numara: 37, ozellikler: ['pwm', 'i2c'], not: 'I2C SCL' },
  { id: 'D8', numara: 36, ozellikler: ['pwm', 'i2c'], not: 'I2C SDA' },
  { id: 'D9', numara: 26, ozellikler: ['pwm', 'adc'] },
  { id: 'D10', numara: 21, ozellikler: ['pwm', 'spi'], not: 'SPI SS' },
  { id: 'D11', numara: 18, ozellikler: ['pwm', 'dac'], not: 'DAC1' },
  { id: 'D12', numara: 17, ozellikler: ['pwm', 'dac'], not: 'DAC0' },
  { id: 'D13', numara: 0, ozellikler: ['pwm'], not: 'GPKEY; önyükleme pini' },
  { id: 'D14', numara: 33, ozellikler: ['pwm'], not: 'Dahili RGB LED (RGB_BUILTIN)' },
  ...[7, 8, 9, 10, 11, 12, 13, 16].map((numara, n) => ({
    id: `A${n}`,
    numara,
    ozellikler: ['adc', 'pwm'] as PinOzellik[],
    not: `Analog A${n}`
  }))
]

const DENEYAP_TAKMA_ADLAR: Record<string, string[]> = {
  D0: ['RX', 'RX1'],
  D1: ['TX', 'TX1'],
  D4: ['MOSI'],
  D5: ['MISO'],
  D6: ['SCK'],
  D7: ['SCL'],
  D8: ['SDA'],
  D10: ['SS'],
  D13: ['GPKEY', 'KEY_BUILTIN', 'BUILTIN_KEY', 'BT'],
  D14: ['LED_BUILTIN', 'BUILTIN_LED', 'RGB_BUILTIN', 'RGBLED']
}

/** Deneyap Mini v2 çizimi (DeneyapKarti.tsx, yerel 227×575) */
const DENEYAP_CIZIM = { x: 108, y: 20, w: 204, h: 518 }
const DENEYAP_BILESEN_BASLANGICI = 580

// Gerçek karttaki sıra, yukarıdan aşağı (boş satırlar güç/EN pinleri)
const DENEYAP_SOL_PINLER = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'D12', 'D11', 'D10', 'D9']
const DENEYAP_SAG_PINLER = ['', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8']
// Başlığa çıkmayan pinler: D13 BUTON'un, D14 RGB LED'in üstünde
const DENEYAP_KART_USTU: Record<string, [number, number]> = { D13: [73, 368], D14: [114, 301] }

function deneyapKonumu(id: string): { x: number; y: number } | null {
  const olcek = DENEYAP_CIZIM.w / 227
  const yerlestir = (x: number, y: number): { x: number; y: number } => ({
    x: DENEYAP_CIZIM.x + x * olcek,
    y: DENEYAP_CIZIM.y + y * olcek
  })
  const sol = DENEYAP_SOL_PINLER.indexOf(id)
  if (sol >= 0) return yerlestir(14, 81 + sol * 28.36)
  const sag = DENEYAP_SAG_PINLER.indexOf(id)
  if (sag >= 0) return yerlestir(212.5, 81 + sag * 28.36)
  const ustte = DENEYAP_KART_USTU[id]
  return ustte ? yerlestir(...ustte) : null
}

const STM32_PIN_Y_BAS = 116
const STM32_PIN_ADIM = 17
const STM32_BOARD = { x: 56, y: 52, w: 308, h: 748 }
const STM32_BILESEN_BASLANGICI = 824

/** STM32F407 LQFP100 pin yerleşimi: PA/PB sol sütun, PC/PD sağ sütun, PE/PH altta */
function stm32Konumu(id: string): { x: number; y: number } | null {
  const m = /^(PA|PB|PC|PD|PE|PH)(\d+)$/.exec(id)
  if (!m) return null
  const port = m[1]
  const n = Number(m[2])
  if (port === 'PA' && n <= 15) return { x: 46, y: STM32_PIN_Y_BAS + n * STM32_PIN_ADIM }
  if (port === 'PB' && n <= 15) return { x: 46, y: STM32_PIN_Y_BAS + (16 + n) * STM32_PIN_ADIM }
  if (port === 'PC' && n <= 15) return { x: 374, y: STM32_PIN_Y_BAS + n * STM32_PIN_ADIM }
  if (port === 'PD' && n <= 15) return { x: 374, y: STM32_PIN_Y_BAS + (16 + n) * STM32_PIN_ADIM }
  if (port === 'PE' && n <= 15) return { x: 86 + (n % 8) * 36, y: 672 + Math.floor(n / 8) * 26 }
  if (port === 'PH' && n <= 1) return { x: 86 + n * 36, y: 724 }
  return null
}


/** Mega çizimi (@wokwi/elements, 388×192 px) */
const MEGA_BOARD = { x: 15, y: 40, w: 390, h: 193 }
const MEGA_BILESEN_BASLANGICI = 290

// Pinlerin çizim üzerindeki konumları (çizimin pinInfo değerleri)
const MEGA_UST_X = [
  257.5, 247.5, 238, 228.5, 219, 209.5, 200, 190, // D0–D7
  177, 167.5, 157.5, 148, 138, 129, // D8–D13
  270.5, 280, 289.5, 299, 308.5, 318.5, 328, 337.5 // D14–D21
]
const MEGA_SAG_Y = [17.5, 27.25, 36.75, 46.25, 56, 65.5, 75, 84.5, 94.25, 103.75, 113.5, 123, 132.75, 142.25, 152, 161.5]
const MEGA_ANALOG_X = [
  208.5, 218, 227.5, 237.25, 246.75, 256.25, 266, 275.5,
  290.25, 300, 309.5, 319.25, 328.75, 338.5, 348, 357.75
]

function megaKonumu(id: string): { x: number; y: number } | null {
  const olcek = MEGA_BOARD.w / 388
  const yerlestir = (x: number, y: number): { x: number; y: number } => ({
    x: MEGA_BOARD.x + x * olcek,
    y: MEGA_BOARD.y + y * olcek
  })
  const eslesme = /^([DA])(\d+)$/.exec(id)
  if (!eslesme) return null
  const n = Number(eslesme[2])
  if (eslesme[1] === 'A') return n < MEGA_ANALOG_X.length ? yerlestir(MEGA_ANALOG_X[n], 184.5) : null
  if (n <= 21) return yerlestir(MEGA_UST_X[n], 9)
  // D22–D53 sağdaki çift sıra başlıkta: çift numaralar iç, tek numaralar dış sütun
  if (n <= 53) return yerlestir(n % 2 === 0 ? 361 : 371, MEGA_SAG_Y[Math.floor((n - 22) / 2)])
  return null
}

/** FQBN'den desteklenen simülasyon kartını bulur */
export function simulasyonKartTuru(fqbn: string | null | undefined, pnum?: string | null): SimulasyonKartTuru | null {
  if (!fqbn) return null
  const f = fqbn.trim().toLowerCase()
  // BlackPill (F401/F411) ve F103 için henüz görsel simülasyon kartı yok
  const etkinPnum = pnum ?? /(?:^|:)pnum=([^:]+)/i.exec(fqbn)?.[1]
  if (etkinPnum && /^BLACKPILL_/i.test(etkinPnum)) return null
  if (/^stmicroelectronics:stm32:genf1(:|$)/.test(f)) return null
  if (/^arduino:avr:uno(:|$)/.test(f)) return 'uno'
  if (/^arduino:avr:mega(?:adk)?(:|$)/.test(f)) return 'mega'
  if (/^stmicroelectronics:stm32:(genf4|discof407vg)(:|$)/.test(f)) return 'stm32f407'
  if (/^deneyap:esp32:deneyapminiv2(:|$)/.test(f)) return 'deneyap-mini-v2'
  const parca = f.split(':')
  if (parca[0] === 'esp32' && parca[1] === 'esp32' && !/(s2|s3|c2|c3|c5|c6|h2|p4)/.test(parca[2] ?? '')) {
    return 'esp32'
  }
  return null
}

/** Kartın pin listesi ve yerleşimini döner; bu kart için simülasyon yoksa null */
export function kartSimulasyonuTanimla(fqbn: string | null | undefined, pnum?: string | null): KartSimulasyonTanimı | null {
  const tur = simulasyonKartTuru(fqbn, pnum)
  if (!tur || !fqbn) return null
  if (tur === 'uno') {
    const harita = pinHaritasi(fqbn)
    if (!harita) return null
    const pinler: SimulasyonPini[] = []
    for (const grup of harita.gruplar) {
      for (const p of grup.pinler) {
        const konum = unoKonumu(p.etiket)
        if (!konum) continue
        pinler.push({ ...p, id: p.etiket, x: konum.x, y: konum.y })
      }
    }
    return {
      tur: 'uno',
      ad: 'Arduino Uno',
      fqbn,
      motor: 'avr',
      genislik: SIMULASYON_GENISLIGI,
      bilesenBaslangici: UNO_BILESEN_BASLANGICI,
      board: UNO_CIZIM,
      pinler
    }
  }
  if (tur === 'mega') {
    const harita = pinHaritasi(fqbn)
    if (!harita) return null
    const pinler: SimulasyonPini[] = []
    for (const grup of harita.gruplar) {
      for (const p of grup.pinler) {
        const konum = megaKonumu(p.etiket)
        if (!konum) continue
        pinler.push({ ...p, id: p.etiket, x: konum.x, y: konum.y })
      }
    }
    return {
      tur: 'mega',
      ad: 'Arduino Mega 2560',
      fqbn,
      motor: 'gorsel',
      genislik: SIMULASYON_GENISLIGI,
      bilesenBaslangici: MEGA_BILESEN_BASLANGICI,
      board: MEGA_BOARD,
      pinler
    }
  }
  if (tur === 'stm32f407') {
    const harita = pinHaritasi(fqbn)
    if (!harita) return null
    const pinler: SimulasyonPini[] = []
    for (const grup of harita.gruplar) {
      for (const p of grup.pinler) {
        const konum = stm32Konumu(p.etiket)
        if (!konum) continue
        pinler.push({ ...p, id: p.etiket, x: konum.x, y: konum.y })
      }
    }
    return {
      tur: 'stm32f407',
      ad: 'STM32F407',
      fqbn,
      motor: 'gorsel',
      genislik: SIMULASYON_GENISLIGI,
      bilesenBaslangici: STM32_BILESEN_BASLANGICI,
      board: STM32_BOARD,
      pinler
    }
  }
  if (tur === 'esp32') {
    const harita = pinHaritasi(fqbn)
    if (!harita) return null
    const pinler: SimulasyonPini[] = []
    for (const grup of harita.gruplar) {
      for (const p of grup.pinler) {
        // Flash pinleri (GPIO6–11) ve DevKit'te olmayan GPIO37/38 kart görünümünde yer almaz
        if (p.ozellikler.includes('flash')) continue
        const konum = esp32Konumu(p.numara)
        if (!konum) continue
        pinler.push({ ...p, id: p.etiket, x: konum.x, y: konum.y })
      }
    }
    return {
      tur: 'esp32',
      ad: 'ESP32 DevKit',
      fqbn,
      motor: 'gorsel',
      genislik: SIMULASYON_GENISLIGI,
      bilesenBaslangici: ESP32_BILESEN_BASLANGICI,
      board: ESP32_CIZIM,
      pinler
    }
  }
  if (tur === 'deneyap-mini-v2') {
    const pinler: SimulasyonPini[] = []
    for (const p of DENEYAP_PIN_TANIMLARI) {
      const konum = deneyapKonumu(p.id)
      if (!konum) continue
      pinler.push({
        id: p.id,
        etiket: p.id,
        numara: p.numara,
        ozellikler: p.ozellikler,
        not: p.not,
        x: konum.x,
        y: konum.y
      })
    }
    return {
      tur: 'deneyap-mini-v2',
      ad: 'Deneyap Mini v2',
      fqbn,
      motor: 'gorsel',
      genislik: SIMULASYON_GENISLIGI,
      bilesenBaslangici: DENEYAP_BILESEN_BASLANGICI,
      board: DENEYAP_CIZIM,
      pinler
    }
  }
  return null
}

/** Kod metninde geçen pin adlarını (D4, A0 ve Deneyap takma adları) bulur */
export function koddaKullanilanPinler(kod: string, tanim: KartSimulasyonTanimı): Set<string> {
  const sonuc = new Set<string>()
  if (!kod.trim()) return sonuc
  const temiz = yorumlariTemizle(kod)
  for (const pin of tanim.pinler) {
    const adaylar = [pin.id, ...(tanim.tur === 'deneyap-mini-v2' ? DENEYAP_TAKMA_ADLAR[pin.id] ?? [] : [])]
    for (const ad of adaylar) {
      const kacisli = ad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      if (new RegExp(`\\b${kacisli}\\b`).test(temiz)) {
        sonuc.add(pin.id)
        break
      }
    }
  }
  // Sayıyla yazılan pinler: digitalWrite(13, ...) → D13; analogRead(0) → A0
  for (const m of temiz.matchAll(/\b(analogRead|analogWrite|pinMode|digitalWrite|digitalRead)\s*\(\s*(\d+|A\d+)\b/g)) {
    const fonksiyon = m[1]
    const ham = m[2]
    let pinId: string | null = null
    if (/^A\d+$/.test(ham)) {
      pinId = tanim.pinler.some((p) => p.id === ham) ? ham : null
    } else if (fonksiyon === 'analogRead' && tanim.tur === 'mega') {
      pinId = tanim.pinler.some((p) => p.id === `A${ham}`) ? `A${ham}` : null
    } else {
      const numara = Number(ham)
      pinId = tanim.pinler.find((p) => p.numara === numara || p.id === `D${numara}`)?.id ?? null
    }
    if (pinId) sonuc.add(pinId)
  }
  return sonuc
}

/** Bileşen kartlarının yerleşimi (2 sütun) */
export function bilesenKartKutusu(
  sira: number,
  baslangic: number = BILESEN_ALAN_BASLANGICI
): { x: number; y: number; w: number; h: number } {
  const sutun = sira % 2
  const satir = Math.floor(sira / 2)
  return {
    x: sutun === 0 ? 20 : 218,
    y: baslangic + satir * BILESEN_SATIR_ADIMI,
    w: BILESEN_KART_GENISLIGI,
    h: BILESEN_KART_YUKSEKLIGI
  }
}

/** Kart + bileşen alanının toplam SVG yüksekliği */
export function simulasyonYuksekligi(bilesenSayisi: number, baslangic: number = BILESEN_ALAN_BASLANGICI): number {
  const satir = Math.max(1, Math.ceil(bilesenSayisi / 2))
  return baslangic + satir * BILESEN_SATIR_ADIMI + 6
}

/** Bir pine bileşen eklenebilir mi? Engelse Türkçe neden döner, değilse null */
export function bilesenEklenebilirMi(
  bilesenler: readonly SimBilesen[],
  tur: BilesenTuru,
  pin: string
): string | null {
  if (bilesenler.length >= EN_FAZLA_BILESEN) return `En fazla ${EN_FAZLA_BILESEN} bileşen eklenebilir`
  if (cokPinliMi(tur)) {
    if (bilesenler.some((b) => b.tur === tur)) return `${BILESEN_ADLARI[tur]} zaten ekli`
    return null
  }
  if (bilesenler.some((b) => b.tur === tur && b.pin === pin)) return `${BILESEN_ADLARI[tur]} bu pine zaten bağlı`
  return null
}

/** Yeni bileşen üretir (kimlik, etiket, varsayılan renk/gerilim/değer) */
export function yeniBilesen(
  bilesenler: readonly SimBilesen[],
  tur: BilesenTuru,
  pin: string,
  pinler?: Record<string, string>,
  deger?: number
): SimBilesen {
  const ayniTur = bilesenler.filter((b) => b.tur === tur).length
  const temel: SimBilesen = {
    id: crypto.randomUUID(),
    tur,
    pin: pinler ? (Object.values(pinler)[0] ?? pin) : pin,
    etiket: ayniTur === 0 ? BILESEN_ADLARI[tur] : `${BILESEN_ADLARI[tur]} ${ayniTur + 1}`
  }
  if (tur === 'led') temel.renk = 'sari'
  if (tur === 'buton') temel.gerilim = 'gnd'
  if (pinler) temel.pinler = { ...pinler }
  const aralik = bilesenDegerAraligi(tur)
  if (aralik) temel.deger = deger ?? aralik.varsayilan
  return temel
}

/** Basılı butonlara göre her pinin dış giriş seviyesini hesaplar (true = yüksek) */
export function girisSeviyeleri(
  bilesenler: readonly SimBilesen[],
  pinler: readonly SimulasyonPini[],
  basiliIdler: ReadonlySet<string>
): Record<string, boolean> {
  const seviyeler: Record<string, boolean> = {}
  for (const pin of pinler) {
    const dijitalSensor = bilesenler.find((b) => b.tur === 'dijital-sensor' && b.pin === pin.id)
    if (dijitalSensor) {
      seviyeler[pin.id] = (dijitalSensor.deger ?? 0) >= 50
      continue
    }
    const butonlar = bilesenler.filter((b) => b.tur === 'buton' && b.pin === pin.id)
    if (butonlar.length === 0) {
      // Boşta kalan giriş: dahili pull-up varsayımıyla yüksek
      seviyeler[pin.id] = true
      continue
    }
    const gnd = butonlar.find((b) => (b.gerilim ?? 'gnd') !== 'vcc')
    const vcc = butonlar.find((b) => b.gerilim === 'vcc')
    if (gnd && basiliIdler.has(gnd.id)) {
      seviyeler[pin.id] = false
    } else if (vcc && basiliIdler.has(vcc.id)) {
      seviyeler[pin.id] = true
    } else {
      // Hiçbiri basılı değil: GND butonu varsa pull-up yüksek; yalnız VCC butonu varsa pull-down düşük
      seviyeler[pin.id] = Boolean(gnd)
    }
  }
  return seviyeler
}

/** Görsel testte kullanılan basit kod kuralı: bir giriş pinine göre çıkış pinlerini yazar */
export interface BasitKural {
  girisPin: string
  beklenen: 'LOW' | 'HIGH'
  esitMi: boolean
  evetYazimlar: Array<{ pin: string; seviye: 'HIGH' | 'LOW' }>
  hayirYazimlar: Array<{ pin: string; seviye: 'HIGH' | 'LOW' }>
  /** if/else dışında her zaman uygulanan digitalWrite (ör. loop içinde digitalWrite(LED, HIGH)) */
  kosulsuz?: boolean
}

const ESP32_TAKMA_ADLAR: Record<string, string> = {
  LED_BUILTIN: 'GPIO2',
  BUILTIN_LED: 'GPIO2'
}

function pinIfadesiniCoz(
  ifade: string,
  tanim: KartSimulasyonTanimı,
  degiskenler: ReadonlyMap<string, string>
): string | null {
  const ad = ifade.trim().replace(/^\((?:uint8_t|int|byte|gpio_num_t)\)\s*/i, '').trim()
  if (!ad) return null
  if (tanim.pinler.some((p) => p.id === ad)) return ad
  if (tanim.tur === 'deneyap-mini-v2') {
    for (const [pinId, adlar] of Object.entries(DENEYAP_TAKMA_ADLAR)) {
      if (adlar.includes(ad)) return pinId
    }
  }
  if (tanim.tur === 'esp32' && ESP32_TAKMA_ADLAR[ad]) return ESP32_TAKMA_ADLAR[ad]
  if (degiskenler.has(ad)) return degiskenler.get(ad) ?? null
  if (/^\d+$/.test(ad)) {
    const numara = Number(ad)
    return tanim.pinler.find((p) => p.numara === numara)?.id ?? null
  }
  return null
}

function degiskenleriTopla(temizKod: string, tanim: KartSimulasyonTanimı): Map<string, string> {
  const ham = new Map<string, string>()
  for (const m of temizKod.matchAll(/#\s*define\s+(\w+)\s+([A-Za-z_]\w*|\d+)\b/g)) {
    ham.set(m[1], m[2])
  }
  for (const m of temizKod.matchAll(
    /\b(?:static\s+)?(?:constexpr|const)\s+(?:unsigned\s+)?(?:int|byte|uint8_t|uint16_t|short|long|gpio_num_t)\s+(\w+)\s*=\s*([^;]+);/g
  )) {
    const deger = m[2].trim().replace(/^\((?:uint8_t|int|byte|gpio_num_t)\)\s*/i, '')
    if (/^[A-Za-z_]\w*$|^\d+$/.test(deger)) ham.set(m[1], deger)
  }
  const cozulmus = new Map<string, string>()
  for (const [ad, deger] of ham) {
    const pin = pinIfadesiniCoz(deger, tanim, cozulmus)
    if (pin) cozulmus.set(ad, pin)
  }
  // Zincirleme tanımlar (A = B; B = D4 gibi) için birkaç tur daha dene
  for (let tur = 0; tur < 3; tur++) {
    for (const [ad, deger] of ham) {
      if (cozulmus.has(ad)) continue
      const pin = pinIfadesiniCoz(deger, tanim, cozulmus)
      if (pin) cozulmus.set(ad, pin)
    }
  }
  return cozulmus
}

function blokSonuBul(kod: string, acilisIndeksi: number): number {
  let derinlik = 0
  for (let i = acilisIndeksi; i < kod.length; i++) {
    if (kod[i] === '{') derinlik++
    else if (kod[i] === '}') {
      derinlik--
      if (derinlik === 0) return i
    }
  }
  return -1
}

function yazimlariCikar(
  blok: string,
  tanim: KartSimulasyonTanimı,
  degiskenler: ReadonlyMap<string, string>
): Array<{ pin: string; seviye: 'HIGH' | 'LOW' }> {
  const sonuc: Array<{ pin: string; seviye: 'HIGH' | 'LOW' }> = []
  for (const m of blok.matchAll(/\bdigitalWrite\s*\(\s*([^(),]+?)\s*,\s*(HIGH|LOW)\s*\)/g)) {
    const pin = pinIfadesiniCoz(m[1], tanim, degiskenler)
    if (pin) sonuc.push({ pin, seviye: m[2] as 'HIGH' | 'LOW' })
  }
  return sonuc
}

/**
 * ESP32/Deneyap görsel testi için kaynaktaki basit `if (digitalRead(pin) == LOW/HIGH) {
 * digitalWrite(çıkış, HIGH/LOW); } else { ... }` kalıplarını kurallara çevirir.
 * Gerçek bir C++ yorumlayıcı değildir; amaç yaygın buton → LED/röle kodlarını çalıştırmaktır.
 */
export function basitKurallariCikar(kod: string, tanim: KartSimulasyonTanimı): BasitKural[] {
  if (!kod.trim()) return []
  const temiz = yorumlariTemizle(kod)
  const degiskenler = degiskenleriTopla(temiz, tanim)
  const kurallar: BasitKural[] = []
  const kaplanan: Array<[number, number]> = []
  const desen = /\bif\s*\(\s*digitalRead\s*\(\s*([^()]+?)\s*\)\s*(==|!=)\s*(LOW|HIGH)\s*\)\s*/g
  for (const m of temiz.matchAll(desen)) {
    const indeks = (m.index ?? 0) + m[0].length
    let evetBlok = ''
    let sonraki = indeks
    if (temiz[indeks] === '{') {
      const son = blokSonuBul(temiz, indeks)
      if (son < 0) continue
      evetBlok = temiz.slice(indeks + 1, son)
      sonraki = son + 1
    } else {
      const noktali = temiz.indexOf(';', indeks)
      if (noktali < 0) continue
      evetBlok = temiz.slice(indeks, noktali + 1)
      sonraki = noktali + 1
    }
    let hayirBlok = ''
    let blokSon = sonraki
    const kalan = temiz.slice(sonraki)
    const elseEsleme = /^\s*else\s*/.exec(kalan)
    if (elseEsleme) {
      const bas = sonraki + elseEsleme[0].length
      if (temiz[bas] === '{') {
        const son = blokSonuBul(temiz, bas)
        if (son > bas) {
          hayirBlok = temiz.slice(bas + 1, son)
          blokSon = son + 1
        }
      } else {
        const noktali = temiz.indexOf(';', bas)
        if (noktali > bas) {
          hayirBlok = temiz.slice(bas, noktali + 1)
          blokSon = noktali + 1
        }
      }
    }
    kaplanan.push([m.index ?? 0, blokSon])
    const girisPin = pinIfadesiniCoz(m[1], tanim, degiskenler)
    if (!girisPin) continue
    const evetYazimlar = yazimlariCikar(evetBlok, tanim, degiskenler)
    const hayirYazimlar = yazimlariCikar(hayirBlok, tanim, degiskenler)
    if (evetYazimlar.length === 0 && hayirYazimlar.length === 0) continue
    kurallar.push({
      girisPin,
      beklenen: m[3] as 'LOW' | 'HIGH',
      esitMi: m[2] === '==',
      evetYazimlar,
      hayirYazimlar
    })
  }
  // if/else bloklarının dışında kalan koşulsuz digitalWrite çağrıları:
  // ör. loop() { digitalWrite(PD12, HIGH); } → çıkış her zaman HIGH kalır
  let kosulsuzMetin = ''
  let oncekiSon = 0
  for (const [bas, son] of kaplanan.sort((a, b) => a[0] - b[0])) {
    if (bas > oncekiSon) kosulsuzMetin += temiz.slice(oncekiSon, bas)
    oncekiSon = Math.max(oncekiSon, son)
  }
  if (oncekiSon < temiz.length) kosulsuzMetin += temiz.slice(oncekiSon)
  const kosulsuzYazimlar = yazimlariCikar(kosulsuzMetin, tanim, degiskenler)
  if (kosulsuzYazimlar.length > 0) {
    kurallar.push({
      girisPin: '',
      beklenen: 'HIGH',
      esitMi: true,
      evetYazimlar: kosulsuzYazimlar,
      hayirYazimlar: [],
      kosulsuz: true
    })
  }
  return kurallar
}

/** Kuralları giriş seviyelerine uygulayıp çıkış pinlerinin seviyelerini döner */
export function kuralCikislariHesapla(
  kurallar: readonly BasitKural[],
  girisler: Readonly<Record<string, boolean>>
): Record<string, boolean> {
  const cikislar: Record<string, boolean> = {}
  // Kurallarda yazılan tüm çıkış pinleri başlangıçta LOW kabul edilir; böylece
  // `if (...) digitalWrite(pin, HIGH);` biçimindeki else'siz kurallar da pin LOW'a döner
  // ve birden fazla kural aynı çıkışı HIGH'a çektiğinde OR gibi çalışır.
  for (const k of kurallar) {
    for (const y of [...k.evetYazimlar, ...k.hayirYazimlar]) {
      if (!(y.pin in cikislar)) cikislar[y.pin] = false
    }
  }
  for (const k of kurallar) {
    if (k.kosulsuz) {
      for (const y of k.evetYazimlar) cikislar[y.pin] = y.seviye === 'HIGH'
      continue
    }
    const yuksek = Boolean(girisler[k.girisPin])
    const beklenenYuksek = k.beklenen === 'HIGH'
    const kosul = k.esitMi ? yuksek === beklenenYuksek : yuksek !== beklenenYuksek
    const yazimlar = kosul ? k.evetYazimlar : k.hayirYazimlar
    for (const y of yazimlar) cikislar[y.pin] = y.seviye === 'HIGH'
  }
  return cikislar
}

export interface ZamanliAdim {
  yazimlar: Array<{ pin: string; seviye: 'HIGH' | 'LOW' }>
  gecikmeMs: number
}

export interface ZamanliDesen {
  adimlar: ZamanliAdim[]
  toplamMs: number
}

/**
 * loop() gövdesindeki digitalWrite + delay sırasını zamanlı bir desene çevirir.
 * Görsel testte delay() ile yanıp sönen çıkışlar (ör. polis flaşörü) bu desenle oynatılır.
 */
export function zamanliDeseniCikar(kod: string, tanim: KartSimulasyonTanimı): ZamanliDesen | null {
  if (!kod.trim()) return null
  const temiz = yorumlariTemizle(kod)
  const dongu = /\bvoid\s+loop\s*\(\s*\)\s*\{/.exec(temiz)
  if (!dongu) return null
  const govdeBas = (dongu.index ?? 0) + dongu[0].length - 1
  const govdeSon = blokSonuBul(temiz, govdeBas)
  if (govdeSon < 0) return null
  const govde = temiz.slice(govdeBas + 1, govdeSon)
  if (!/\bdelay\s*\(/.test(govde)) return null
  const degiskenler = degiskenleriTopla(temiz, tanim)
  const adimlar: ZamanliAdim[] = []
  let biriken: Array<{ pin: string; seviye: 'HIGH' | 'LOW' }> = []
  const desen = /\b(digitalWrite|delay)\s*\(\s*([^()]*?)\s*\)/g
  for (const m of govde.matchAll(desen)) {
    if (m[1] === 'digitalWrite') {
      const parcalar = m[2].split(',').map((x) => x.trim())
      if (parcalar.length !== 2 || !/^(HIGH|LOW)$/.test(parcalar[1])) continue
      const pin = pinIfadesiniCoz(parcalar[0], tanim, degiskenler)
      if (pin) biriken.push({ pin, seviye: parcalar[1] as 'HIGH' | 'LOW' })
    } else {
      const ms = Number(m[2])
      if (!Number.isFinite(ms) || ms <= 0) continue
      const sure = Math.min(Math.round(ms), 10_000)
      if (biriken.length > 0) {
        adimlar.push({ yazimlar: biriken, gecikmeMs: sure })
        biriken = []
      } else if (adimlar.length > 0) {
        adimlar[adimlar.length - 1].gecikmeMs += sure
      }
    }
  }
  if (adimlar.length === 0) return null
  return { adimlar, toplamMs: adimlar.reduce((t, a) => t + a.gecikmeMs, 0) }
}

export function pinOzellikleri(pin: SimulasyonPini): PinOzellik[] {
  return pin.ozellikler
}

/** Güç uçlarının çizim üzerindeki yerleri (pin listesinde yer almazlar) */
function gucKonumlari(tur: SimulasyonKartTuru, ad: 'GND' | '5V' | '3V3' | 'VIN'): Array<{ x: number; y: number }> {
  const olcekle = (cizim: { x: number; y: number; w: number }, dogalW: number, noktalar: Array<[number, number]>) =>
    noktalar.map(([x, y]) => ({ x: cizim.x + (x * cizim.w) / dogalW, y: cizim.y + (y * cizim.w) / dogalW }))
  if (tur === 'uno') {
    return olcekle(UNO_CIZIM, 274.32, {
      GND: [[115.5, 9], [169.5, 191.5], [179, 191.5]],
      '5V': [[160, 191.5]],
      '3V3': [[150, 191.5]],
      VIN: [[188.5, 191.5]]
    }[ad] as Array<[number, number]>)
  }
  if (tur === 'mega') {
    return olcekle(MEGA_BOARD, 388, {
      GND: [[119, 9], [174.25, 184.5], [183.75, 184.5], [361, 171.25], [371, 171.25]],
      '5V': [[164.5, 184.5], [361, 8], [371, 8]],
      '3V3': [[155, 184.5]],
      VIN: [[193.5, 184.5]]
    }[ad] as Array<[number, number]>)
  }
  if (tur === 'esp32') {
    // DevKit'te 5 V, VIN ucundan alınır
    return olcekle(ESP32_CIZIM, 106.6, {
      GND: [[5, 149], [101.3, 149]],
      '5V': [[5, 158.5]],
      '3V3': [[101.3, 158.5]],
      VIN: [[5, 158.5]]
    }[ad] as Array<[number, number]>)
  }
  if (tur === 'stm32f407') {
    // STM32F407 kartında güç uçları kartın alt kısmında (PE/PH başlığının yanında) gösterilir
    const konum: Record<'GND' | '5V' | '3V3' | 'VIN', Array<[number, number]>> = {
      GND: [[140, 756]],
      '5V': [[115, 756]],
      '3V3': [[165, 756]],
      VIN: [[190, 756]]
    }
    return konum[ad].map(([x, y]) => ({ x, y }))
  }
  const satir = (n: number): number => 81 + n * 28.36
  return olcekle(DENEYAP_CIZIM, 227, {
    GND: [[14, satir(12)], [212.5, satir(11)]],
    '5V': [[14, satir(14)]],
    '3V3': [[14, satir(13)], [212.5, satir(10)]],
    VIN: [[14, satir(14)]]
  }[ad] as Array<[number, number]>)
}

/** Hat adıyla ("SDA", "MOSI"…) yazılan pinlerin kart karşılıkları; Deneyap'ınkiler takma adlardadır */
const HAT_ADLARI: Partial<Record<SimulasyonKartTuru, Record<string, string>>> = {
  uno: { RX: 'D0', TX: 'D1', SS: 'D10', MOSI: 'D11', MISO: 'D12', SCK: 'D13', SDA: 'A4', SCL: 'A5' },
  mega: { RX: 'D0', TX: 'D1', MISO: 'D50', MOSI: 'D51', SCK: 'D52', SS: 'D53', SDA: 'D20', SCL: 'D21' },
  esp32: { SS: 'GPIO5', SCK: 'GPIO18', MISO: 'GPIO19', SDA: 'GPIO21', SCL: 'GPIO22', MOSI: 'GPIO23' }
}

/**
 * Bağlantı kılavuzundaki kart pini yazısının ("D13", "GPIO21 (SDA)", "GND"…) çizimdeki yeri.
 * Güç uçlarının birden çok yeri olabilir; tanınmayan yazı için boş dizi döner.
 */
export function kartPinKonumlari(tanim: KartSimulasyonTanimı, kartPini: string): Array<{ x: number; y: number }> {
  const parcalar = kartPini.split(/[()/,]/).map((p) => p.trim().toUpperCase()).filter(Boolean)
  for (const parca of parcalar) {
    // Yapay zekâ "Pin 9", "Dijital Pin ~9", "Analog A0" gibi de yazabiliyor
    const ham = parca.replace(/^(?:(?:DIGITAL|D[Iİ]J[Iİ]TAL|ANALOG|PWM)\s+)?(?:P[Iİ]N\s*)?~?\s*/, '')
    if (/^(GND|TOPRAK)\b/.test(ham)) return gucKonumlari(tanim.tur, 'GND')
    if (/^\+?(3\.3 ?V|3V3)\b/.test(ham)) return gucKonumlari(tanim.tur, '3V3')
    if (/^(\+?5 ?V|VCC)\b/.test(ham)) return gucKonumlari(tanim.tur, '5V')
    if (/^VIN\b/.test(ham)) return gucKonumlari(tanim.tur, 'VIN')

    const gpio = /^(?:GPIO|IO)\s?(\d+)$/.exec(ham)
    const takma = tanim.tur === 'deneyap-mini-v2'
      ? Object.entries(DENEYAP_TAKMA_ADLAR).find(([, adlar]) => adlar.includes(ham))?.[0]
      : tanim.tur === 'esp32'
        ? ESP32_TAKMA_ADLAR[ham]
        : undefined
    const hatAdi = HAT_ADLARI[tanim.tur]?.[ham]
    const pin =
      tanim.pinler.find((p) => p.id.toUpperCase() === ham) ??
      (gpio ? tanim.pinler.find((p) => p.numara === Number(gpio[1])) : undefined) ??
      (takma ? tanim.pinler.find((p) => p.id === takma) : undefined) ??
      (hatAdi ? tanim.pinler.find((p) => p.id === hatAdi) : undefined) ??
      (/^\d+$/.test(ham) ? tanim.pinler.find((p) => p.numara === Number(ham)) : undefined)
    if (pin) return [{ x: pin.x, y: pin.y }]
  }
  return []
}
