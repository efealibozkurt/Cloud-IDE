import { pinHaritasi, type HaritaPini, type PinOzellik } from './pinHaritasi'
import { yorumlariTemizle } from './pinCheck'

/**
 * Sağ paneldeki etkileşimli kart görünümü ve bileşen (LED, buton, röle) tanımları.
 * Saf veri ve kurallar burada tutulur; çizim ve simülasyon renderer tarafındadır.
 */

export type SimulasyonKartTuru = 'uno' | 'esp32' | 'deneyap-mini-v2'

export const BILESEN_TURLERI = ['led', 'buton', 'role'] as const
export type BilesenTuru = (typeof BILESEN_TURLERI)[number]

export type LedRengi = 'kirmizi' | 'yesil' | 'sari' | 'mavi'
export type ButonGerilimi = 'gnd' | 'vcc'

export interface SimBilesen {
  id: string
  tur: BilesenTuru
  /** Pin kimliği (ör. D13, A0, GPIO2) */
  pin: string
  etiket: string
  /** LED için renk */
  renk?: LedRengi
  /** Buton için basınca hangi seviyeye çektiği: GND (INPUT_PULLUP) ya da VCC (harici pull-down) */
  gerilim?: ButonGerilimi
  /** Anlık basılı durumu (yalnızca arayüz durumu; kalıcı değildir) */
  basili?: boolean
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
  role: 'Röle'
}

export const LED_RENKLERI: Record<LedRengi, { ad: string; hex: string; parlakHex: string }> = {
  kirmizi: { ad: 'Kırmızı', hex: '#ef4444', parlakHex: '#fca5a5' },
  yesil: { ad: 'Yeşil', hex: '#22c55e', parlakHex: '#86efac' },
  sari: { ad: 'Sarı', hex: '#facc15', parlakHex: '#fde68a' },
  mavi: { ad: 'Mavi', hex: '#3b82f6', parlakHex: '#93c5fd' }
}

export const EN_FAZLA_BILESEN = 8
export const BILESEN_KART_GENISLIGI = 182
export const BILESEN_KART_YUKSEKLIGI = 82
export const BILESEN_ALAN_BASLANGICI = 318
export const BILESEN_SATIR_ADIMI = 92
export const SIMULASYON_GENISLIGI = 420

const UNO_PIN_KONUMLARI: Record<string, { x: number; y: number }> = {
  D0: { x: 46, y: 104 },
  D1: { x: 46, y: 128 },
  D2: { x: 46, y: 152 },
  D3: { x: 46, y: 176 },
  D4: { x: 46, y: 200 },
  D5: { x: 46, y: 224 },
  D6: { x: 46, y: 248 },
  D7: { x: 374, y: 104 },
  D8: { x: 374, y: 128 },
  D9: { x: 374, y: 152 },
  D10: { x: 374, y: 176 },
  D11: { x: 374, y: 200 },
  D12: { x: 374, y: 224 },
  D13: { x: 374, y: 248 },
  A0: { x: 110, y: 272 },
  A1: { x: 150, y: 272 },
  A2: { x: 190, y: 272 },
  A3: { x: 230, y: 272 },
  A4: { x: 270, y: 272 },
  A5: { x: 310, y: 272 }
}

const ESP32_SOL_PINLER = [36, 39, 34, 35, 32, 33, 25, 26, 27, 14, 12, 13, 37, 38]
const ESP32_SAG_PINLER = [23, 22, 1, 3, 21, 19, 18, 5, 17, 16, 4, 0, 2, 15]
const ESP32_PIN_Y_BAS = 96
const ESP32_PIN_Y_ADIM = 25
const ESP32_BILESEN_BASLANGICI = 486

function esp32Konumu(numara: number): { x: number; y: number } | null {
  const sol = ESP32_SOL_PINLER.indexOf(numara)
  if (sol >= 0) return { x: 44, y: ESP32_PIN_Y_BAS + sol * ESP32_PIN_Y_ADIM }
  const sag = ESP32_SAG_PINLER.indexOf(numara)
  if (sag >= 0) return { x: 376, y: ESP32_PIN_Y_BAS + sag * ESP32_PIN_Y_ADIM }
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

const DENEYAP_SOL_PINLER = ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7']
const DENEYAP_SAG_PINLER = ['D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'D14']
const DENEYAP_ANALOG_PINLER = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7']
const DENEYAP_BILESEN_BASLANGICI = 494

function deneyapKonumu(id: string): { x: number; y: number } | null {
  const sol = DENEYAP_SOL_PINLER.indexOf(id)
  if (sol >= 0) return { x: 44, y: 100 + sol * 26 }
  const sag = DENEYAP_SAG_PINLER.indexOf(id)
  if (sag >= 0) return { x: 376, y: 100 + sag * 26 }
  const analog = DENEYAP_ANALOG_PINLER.indexOf(id)
  if (analog >= 0) return { x: 84 + analog * 36, y: 438 }
  return null
}

/** FQBN'den desteklenen simülasyon kartını bulur */
export function simulasyonKartTuru(fqbn: string | null | undefined): SimulasyonKartTuru | null {
  if (!fqbn) return null
  const f = fqbn.trim().toLowerCase()
  if (/^arduino:avr:uno(:|$)/.test(f)) return 'uno'
  if (/^deneyap:esp32:deneyapminiv2(:|$)/.test(f)) return 'deneyap-mini-v2'
  const parca = f.split(':')
  if (parca[0] === 'esp32' && parca[1] === 'esp32' && !/(s2|s3|c2|c3|c5|c6|h2|p4)/.test(parca[2] ?? '')) {
    return 'esp32'
  }
  return null
}

/** Kartın pin listesi ve yerleşimini döner; bu kart için simülasyon yoksa null */
export function kartSimulasyonuTanimla(fqbn: string | null | undefined): KartSimulasyonTanimı | null {
  const tur = simulasyonKartTuru(fqbn)
  if (!tur || !fqbn) return null
  if (tur === 'uno') {
    const harita = pinHaritasi(fqbn)
    if (!harita) return null
    const pinler: SimulasyonPini[] = []
    for (const grup of harita.gruplar) {
      for (const p of grup.pinler) {
        const konum = UNO_PIN_KONUMLARI[p.etiket]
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
      bilesenBaslangici: BILESEN_ALAN_BASLANGICI,
      board: { x: 56, y: 50, w: 308, h: 206 },
      pinler
    }
  }
  if (tur === 'esp32') {
    const harita = pinHaritasi(fqbn)
    if (!harita) return null
    const pinler: SimulasyonPini[] = []
    for (const grup of harita.gruplar) {
      for (const p of grup.pinler) {
        // Flash pinleri (GPIO6–11) başlıkta yoktur; kart görünümünde yer almaz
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
      board: { x: 64, y: 52, w: 292, h: 396 },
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
      board: { x: 64, y: 54, w: 292, h: 360 },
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
  if (bilesenler.some((b) => b.tur === tur && b.pin === pin)) return `${BILESEN_ADLARI[tur]} bu pine zaten bağlı`
  return null
}

/** Yeni bileşen üretir (kimlik, etiket, varsayılan renk/gerilim) */
export function yeniBilesen(bilesenler: readonly SimBilesen[], tur: BilesenTuru, pin: string): SimBilesen {
  const ayniTur = bilesenler.filter((b) => b.tur === tur).length
  const etiket = ayniTur === 0 ? BILESEN_ADLARI[tur] : `${BILESEN_ADLARI[tur]} ${ayniTur + 1}`
  const temel: SimBilesen = {
    id: crypto.randomUUID(),
    tur,
    pin,
    etiket
  }
  if (tur === 'led') temel.renk = 'sari'
  if (tur === 'buton') temel.gerilim = 'gnd'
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

export function pinOzellikleri(pin: SimulasyonPini): PinOzellik[] {
  return pin.ozellikler
}
