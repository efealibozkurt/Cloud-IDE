import type { Blok, BlokDurumu } from './bloktanKod'

/**
 * Blok kodlamanın karta göre değişen bilgisi. Deneyap kartlarında pinler numarayla değil üstlerindeki
 * adla (D4, A0) kullanılır; adların GPIO karşılıkları resmî çekirdeğin (deneyap:esp32 2.1.1)
 * `variants/<kart>/pins_arduino.h` dosyalarından alınmıştır.
 */
export interface KartPinAdlari {
  dijital: string[]
  analog: string[]
}

export const PIN_ADI = /^[AD]\d{1,2}$/
/** Analog okuma pini: ad (A0) ya da ESP32'de GPIO numarası (34) */
export const ANALOG_PINI = /^A?\d{1,2}$/

const liste = (metin: string): number[] => metin.split(' ').map(Number)

/** kart kimliği → D0, D1… ve A0, A1… adlarının GPIO numaraları */
const DENEYAP: Record<string, [string, string]> = {
  deneyapkart: ['23 22 1 3 21 19 18 5 0 2 4 15 13 12 14 27', '36 39 34 35 32 33'],
  deneyapkart1a: ['23 22 1 3 21 19 18 5 0 2 4 15 13 12 14 27', '36 39 34 35 32 33'],
  deneyapkart1av2: ['1 2 43 44 42 41 40 39 38 48 47 21 10 3 8 0 13 12 11 14', '4 5 6 7 15 16 17 18 9'],
  deneyapkart1av3: [
    '1 2 43 44 42 41 40 39 38 48 47 21 11 10 9 8 18 17 16 15 7 6 5 4 46 0 3 12 13 14',
    '4 5 6 7 15 16 17 18 8 9 10 11 2 1 3 12 13 14'
  ],
  deneyapkartg: ['20 21 9 10 8 7 2', '0 1 3 4 5 6'],
  deneyapkartv2: [
    '1 2 43 44 42 41 40 39 38 48 47 21 11 10 9 8 18 17 16 15 7 6 5 4 46 0 3 12 13 14',
    '4 5 6 7 15 16 17 18 8 9 10 11 2 1 3 12 13 14'
  ],
  deneyapmini: ['44 43 42 41 40 39 38 37 36 26 21 18 17 0 35 33 34', '8 9 10 11 12 13 16'],
  deneyapminiv2: ['44 43 42 41 40 39 38 37 36 26 21 18 17 0 33', '7 8 9 10 11 12 13 16']
}

const deneyapKimligi = (fqbn: string | null | undefined): string | null => {
  const [paket, , kart] = (fqbn ?? '').toLowerCase().split(':')
  return paket === 'deneyap' && kart && Object.hasOwn(DENEYAP, kart) ? kart : null
}

/** Pinleri adıyla gösterilen kart değilse null */
export function kartPinAdlari(fqbn: string | null | undefined): KartPinAdlari | null {
  const kart = deneyapKimligi(fqbn)
  if (!kart) return null
  const [d, a] = DENEYAP[kart]
  return { dijital: liste(d).map((_, i) => `D${i}`), analog: liste(a).map((_, i) => `A${i}`) }
}

/** ESP32 tabanlı kartların (Deneyap ve ESP32) blok ayarları; diğer kartlarda null */
export interface BlokKarti {
  /** Deneyap'ta pin adları; ESP32'de null, pinler numarayla yazılır */
  pinler: KartPinAdlari | null
  /** `analog oku` listesindeki değerler */
  analog: string[]
  /** Araç kutusundaki bloklara konan pinler */
  varsayilan: { cikis: string | number; giris: string | number; pwm: string | number; ses: string | number }
  /** Karttaki RGB LED ve düğme */
  rgb: boolean
  buton: boolean
}

export function blokKarti(fqbn: string | null | undefined): BlokKarti | null {
  const pinler = kartPinAdlari(fqbn)
  if (pinler) {
    return { pinler, analog: pinler.analog, varsayilan: { cikis: 'D4', giris: 'D5', pwm: 'D6', ses: 'D4' }, rgb: true, buton: true }
  }
  const [paket, mimari, kart = ''] = (fqbn ?? '').toLowerCase().split(':')
  if (paket !== 'esp32' || mimari !== 'esp32') return null
  const aile = /(s2|s3|c3|c6)/.exec(kart)?.[1]
  // Klasik ESP32'de GPIO 6–11 karttaki belleğe bağlıdır; varsayılanlar güvenli pinlerden seçilir
  const analog = !aile
    ? ['34', '35', '32', '33', '36', '39']
    : aile === 'c3' || aile === 'c6'
      ? ['0', '1', '2', '3', '4']
      : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
  const varsayilan = aile ? { cikis: 4, giris: 5, pwm: 6, ses: 7 } : { cikis: 4, giris: 5, pwm: 18, ses: 19 }
  return { pinler: null, analog, varsayilan, rgb: aile === 's3' || aile === 'c3' || aile === 'c6', buton: true }
}

/** Pin bekleyen blok girişleri: hazır bloklarda PIN, eklentilerde pin/trig/echo */
const PIN_YUVALARI = new Set(['PIN', 'pin', 'trig', 'echo'])

/**
 * Deneyap seçiliyken pin yuvalarındaki GPIO numaralarını kart üstü adlarına çevirir (8 → D4). Üretilen
 * program aynıdır: ad, derleyicide o numaranın kendisidir. Değişiklik yoksa verilen nesne döner.
 */
export function pinleriAdlandir(durum: BlokDurumu, fqbn: string | null | undefined): BlokDurumu {
  const kart = deneyapKimligi(fqbn)
  if (!kart) return durum
  const [d, a] = DENEYAP[kart]
  // Aynı GPIO'nun hem D hem A adı varsa D adı kullanılır
  const adlar = new Map<number, string>()
  liste(a).forEach((gpio, i) => adlar.set(gpio, `A${i}`))
  liste(d).forEach((gpio, i) => adlar.set(gpio, `D${i}`))

  let degisti = false
  const gez = (b: Blok): Blok => {
    const inputs = b.inputs
      ? Object.fromEntries(
          Object.entries(b.inputs).map(([ad, g]) => {
            const dolu = g.block ?? g.shadow
            const no = dolu?.type === 'math_number' ? Number(dolu.fields?.NUM) : NaN
            const pin = PIN_YUVALARI.has(ad) ? adlar.get(no) : undefined
            if (pin) {
              degisti = true
              return [ad, { shadow: { type: 'bi_pin_adi', fields: { PIN: pin } } }]
            }
            return [ad, g.block ? { ...g, block: gez(g.block) } : g]
          })
        )
      : undefined
    return { ...b, ...(inputs ? { inputs } : {}), ...(b.next?.block ? { next: { block: gez(b.next.block) } } : {}) }
  }
  const blocks = durum.blocks?.blocks?.map(gez)
  return degisti && blocks ? { ...durum, blocks: { ...durum.blocks, blocks } } : durum
}
