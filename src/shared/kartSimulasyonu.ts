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
  genislik: number
  /** Bileşen sayısına göre yükseklik hesaplanır (bkz. simulasyonYuksekligi) */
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

/** FQBN'den desteklenen simülasyon kartını bulur */
export function simulasyonKartTuru(fqbn: string | null | undefined): SimulasyonKartTuru | null {
  if (!fqbn) return null
  const f = fqbn.trim().toLowerCase()
  if (/^arduino:avr:uno(:|$)/.test(f)) return 'uno'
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
      genislik: SIMULASYON_GENISLIGI,
      board: { x: 56, y: 50, w: 308, h: 206 },
      pinler
    }
  }
  return null
}

/** Bileşen kartlarının yerleşimi (2 sütun) */
export function bilesenKartKutusu(sira: number): { x: number; y: number; w: number; h: number } {
  const sutun = sira % 2
  const satir = Math.floor(sira / 2)
  return {
    x: sutun === 0 ? 20 : 218,
    y: BILESEN_ALAN_BASLANGICI + satir * BILESEN_SATIR_ADIMI,
    w: BILESEN_KART_GENISLIGI,
    h: BILESEN_KART_YUKSEKLIGI
  }
}

/** Kart + bileşen alanının toplam SVG yüksekliği */
export function simulasyonYuksekligi(bilesenSayisi: number): number {
  const satir = Math.max(1, Math.ceil(bilesenSayisi / 2))
  return BILESEN_ALAN_BASLANGICI + satir * BILESEN_SATIR_ADIMI + 6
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
