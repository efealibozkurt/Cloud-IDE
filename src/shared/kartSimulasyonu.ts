import { pinHaritasi, type HaritaPini, type PinOzellik } from './pinHaritasi'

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

/** FQBN'den desteklenen simülasyon kartını bulur */
export function simulasyonKartTuru(fqbn: string | null | undefined): SimulasyonKartTuru | null {
  if (!fqbn) return null
  const f = fqbn.trim().toLowerCase()
  if (/^arduino:avr:uno(:|$)/.test(f)) return 'uno'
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
  return null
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
