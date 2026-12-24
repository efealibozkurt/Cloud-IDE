/** ESP32 bölüm tablosundan dosya sistemi (LittleFS/SPIFFS) bölümünü ve derleme özelliklerini okur. */

function sayi(metin: string): number | null {
  const m = metin.match(/^(0x[0-9a-f]+|\d+)\s*([km])?$/i)
  if (!m) return null
  return Number(m[1]) * (m[2] ? (m[2].toLowerCase() === 'k' ? 1024 : 1024 * 1024) : 1)
}

export function dosyaSistemiBolumu(csv: string): { ofset: number; boyut: number } | null {
  for (const satir of csv.split(/\r?\n/)) {
    if (satir.trim().startsWith('#')) continue
    const [, tur, altTur, ofsetMetni = '', boyutMetni = ''] = satir.split(',').map((s) => s.trim())
    if (tur !== 'data' || !/^(spiffs|littlefs|0x82|0x83)$/i.test(altTur)) continue
    const ofset = sayi(ofsetMetni)
    const boyut = sayi(boyutMetni)
    if (ofset && boyut) return { ofset, boyut }
  }
  return null
}

/** `arduino-cli compile --show-properties` çıktısı */
export function derlemeOzellikleri(cikti: string): Record<string, string> {
  const sonuc: Record<string, string> = {}
  for (const satir of cikti.split(/\r?\n/)) {
    const i = satir.indexOf('=')
    if (i > 0) sonuc[satir.slice(0, i)] = satir.slice(i + 1)
  }
  return sonuc
}
