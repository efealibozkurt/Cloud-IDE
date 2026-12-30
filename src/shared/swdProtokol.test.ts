import { describe, expect, it } from 'vitest'
import { rspChecksum, rspPaket, swdAdresCoz, swdHexDokum, swdKayitlariCoz } from './swdProtokol'

describe('swdProtokol', () => {
  it('RSP paket sağlama toplamını doğru üretir', () => {
    expect(rspChecksum('g')).toBe('67')
    expect(rspPaket('g')).toBe('$g#67')
    expect(rspChecksum('')).toBe('00')
  })

  it('g kayıt yanıtını (küçük-endian) etiketli listeye çevirir', () => {
    // Canlı st-util yanıtından: r0=0x0003a6ec, r1=1, sp=0x2001ffd0, lr=0x08002331, pc=0x08002328
    const hex = [
      'eca60300', '01000000', '000c0240', '50000000', 'c8000000', '9ca60300', '01000000', '20000000',
      '00000000', '00000000', '00000000', '00000000', '007a0000', 'd0ff0120', '31230008', '28230008'
    ].join('')
    const k = swdKayitlariCoz(hex)
    expect(k).toHaveLength(16)
    expect(k[0]).toMatchObject({ ad: 'r0', hex: '0x0003a6ec' })
    expect(k[1]).toMatchObject({ ad: 'r1', hex: '0x00000001' })
    expect(k[13]).toMatchObject({ ad: 'sp', hex: '0x2001ffd0' })
    expect(k[14]).toMatchObject({ ad: 'lr', hex: '0x08002331' })
    expect(k[15]).toMatchObject({ ad: 'pc', hex: '0x08002328' })
  })

  it('adresleri 0x/hex/ondalık biçimlerden çözer, geçersizi reddeder', () => {
    expect(swdAdresCoz('0x08000000')).toBe(0x08000000)
    expect(swdAdresCoz('8000000')).toBe(8000000)
    expect(swdAdresCoz('134217728')).toBe(0x08000000)
    expect(swdAdresCoz('0xZZ')).toBeNull()
    expect(swdAdresCoz('')).toBeNull()
  })

  it('bellek dökümünü adresli satırlara çevirir', () => {
    const d = swdHexDokum(0x08000000, '0000022085210008')
    expect(d).toContain('08000000  00 00 02 20 85 21 00 08')
    expect(d).toContain('... .!..')
  })
})
