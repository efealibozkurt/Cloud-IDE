import { describe, expect, it } from 'vitest'
import { kodParcalari } from './kodRenkleri'

const gruplar = (satir: string, adlar?: ReadonlyMap<string, string>): [string, string | undefined][] =>
  kodParcalari(satir, adlar)
    .filter((p) => p.grup || p.renk)
    .map((p) => [p.metin, p.renk ?? p.grup])

describe('kod renklendirme', () => {
  it('komutları blok kategorisine göre ayırır ve satırı eksiltmez', () => {
    const satir = '  eğer (dijitalOku(D4) == YÜKSEK) { bekle(500); } // bekle'
    expect(kodParcalari(satir).map((p) => p.metin).join('')).toBe(satir)
    expect(gruplar(satir)).toEqual([
      ['eğer', 'karar'],
      ['dijitalOku', 'pin'],
      ['D4', 'sayi'],
      ['YÜKSEK', 'sayi'],
      ['bekle', 'zaman'],
      ['500', 'sayi'],
      ['// bekle', 'yorum']
    ])
  })

  it('noktadan sonraki adı nesnesinin rengine boyar, metnin içine bakmaz', () => {
    expect(gruplar('Seri.satırYaz("bekle");')).toEqual([
      ['Seri', 'ekran'],
      ['satırYaz', 'ekran'],
      ['"bekle"', 'yazi']
    ])
    expect(gruplar('oled.temizle();', new Map([['oled', '#123456']]))).toEqual([
      ['oled', '#123456'],
      ['temizle', '#123456']
    ])
  })
})
