
/** Bootloader'dan okunan AVR cihaz imzasının tanınan kart karşılığı */
export interface KartImzaSonucu {
  fqbn: string
  ad: string
  mcu: string
}

const IMZA_KARTLARI: Record<string, KartImzaSonucu> = {
  // ATmega2560 (Arduino Mega 2560 / Mega ADK klonları)
  '1e9801': { fqbn: 'arduino:avr:mega', ad: 'Arduino Mega 2560', mcu: 'ATmega2560' },
  // ATmega1280 (eski Arduino Mega)
  '1e9703': { fqbn: 'arduino:avr:mega', ad: 'Arduino Mega 1280', mcu: 'ATmega1280' }
}

/** "0x1e,0x98,0x1" veya "1e 98 01" biçimindeki imzayı 6 haneli küçük harf hex'e çevirir */
export function imzaNormallestir(imza: string): string | null {
  const parcalar = imza
    .trim()
    .split(/[^0-9a-fA-Fx]+/)
    .map((p) => p.replace(/^0x/i, ''))
    .filter((p) => p.length > 0)
  if (parcalar.length !== 3) return null
  const baytlar = parcalar.map((p) => Number.parseInt(p, 16))
  if (baytlar.some((b) => Number.isNaN(b) || b < 0 || b > 255)) return null
  return baytlar.map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** AVR imzasından kartı bulur; tanınmıyorsa null */
export function imzadanKart(imza: string): KartImzaSonucu | null {
  const normal = imzaNormallestir(imza)
  if (!normal) return null
  return IMZA_KARTLARI[normal] ?? null
}
