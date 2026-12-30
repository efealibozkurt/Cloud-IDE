/**
 * SWD hata ayıklama için GDB Remote Serial Protocol (RSP) yardımcıları.
 * `st-util` bir GDB sunucusudur; IDE bu protokolle doğrudan konuşur.
 */

export interface SwdKayit {
  ad: string
  deger: number
  hex: string
}

const KAYIT_ADLARI = [
  'r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9', 'r10', 'r11', 'r12',
  'sp', 'lr', 'pc', 'xpsr', 'msp', 'psp'
]

/** RSP paket sağlama toplamı (iki küçük hex hane) */
export function rspChecksum(icerik: string): string {
  let toplam = 0
  for (const bayt of Buffer.from(icerik, 'latin1')) toplam = (toplam + bayt) & 0xff
  return toplam.toString(16).padStart(2, '0')
}

/** `$içerik#ss` biçiminde RSP paketi üretir */
export function rspPaket(icerik: string): string {
  return `$${icerik}#${rspChecksum(icerik)}`
}

/** GDB `g` yanıtını (küçük-endian 32-bit kayıtlar) etiketli listeye çevirir */
export function swdKayitlariCoz(yanitHex: string): SwdKayit[] {
  const temiz = yanitHex.trim().toLowerCase()
  const kayitlar: SwdKayit[] = []
  for (let i = 0; i < KAYIT_ADLARI.length; i++) {
    const parca = temiz.slice(i * 8, i * 8 + 8)
    if (!/^[0-9a-f]{8}$/.test(parca)) break
    const deger = parseInt(parca.match(/../g)!.reverse().join(''), 16) >>> 0
    kayitlar.push({ ad: KAYIT_ADLARI[i], deger, hex: `0x${deger.toString(16).padStart(8, '0')}` })
  }
  return kayitlar
}

/** "0x08000000", "8000000" (hex harfli) veya ondalık adres metnini sayıya çevirir */
export function swdAdresCoz(metin: string): number | null {
  const t = metin.trim().toLowerCase().replace(/_/g, '')
  if (!t) return null
  let deger: number
  if (t.startsWith('0x')) {
    if (!/^0x[0-9a-f]{1,8}$/.test(t)) return null
    deger = parseInt(t.slice(2), 16)
  } else if (/^[0-9a-f]+$/.test(t) && /[a-f]/.test(t)) {
    if (t.length > 8) return null
    deger = parseInt(t, 16)
  } else if (/^[0-9]+$/.test(t)) {
    deger = parseInt(t, 10)
  } else {
    return null
  }
  return Number.isFinite(deger) && deger >= 0 && deger <= 0xffffffff ? deger >>> 0 : null
}

/** Bellek okuma verisini (hex) 16 baytlık satırlar hâlinde adresli döküme çevirir */
export function swdHexDokum(adres: number, veriHex: string): string {
  const temiz = veriHex.trim().toLowerCase()
  if (!/^[0-9a-f]*$/.test(temiz) || temiz.length % 2 !== 0) return ''
  const satirlar: string[] = []
  for (let i = 0; i < temiz.length; i += 32) {
    const parca = temiz.slice(i, i + 32)
    const baytlar = parca.match(/../g) ?? []
    const hexKisim = baytlar.join(' ').padEnd(47, ' ')
    const ascii = baytlar.map((b) => {
      const kod = parseInt(b, 16)
      return kod >= 0x20 && kod <= 0x7e ? String.fromCharCode(kod) : '.'
    }).join('')
    satirlar.push(`${(adres + i / 2).toString(16).padStart(8, '0')}  ${hexKisim}  ${ascii}`)
  }
  return satirlar.join('\n')
}
