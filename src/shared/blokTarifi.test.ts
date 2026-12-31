import { describe, expect, it } from 'vitest'
import { blokDosyasiOku, blokDosyasiYaz, bloklardanKod } from './bloktanKod'
import { BLOK_TARIFI_KILAVUZU, eklentiTarifKilavuzu, tariftenBloklar } from './blokTarifi'
import { HAZIR_EKLENTILER } from './eklenti'
import { HER_KOMUT } from './blokTarifi.ornek'

describe('blok tarifi', () => {
  it('butonla ışık tarifini Türkçe koda çevirir', () => {
    const kod = bloklardanKod(
      tariftenBloklar({
        kurulum: [{ blok: 'pin_modu', pin: 2, mod: 'giriş_pullup' }],
        dongu: [
          {
            blok: 'eger',
            kosul: { pin_oku: 2, durum: 'düşük' },
            yap: [{ blok: 'dahili_led', durum: 'yak' }],
            degilse: [{ blok: 'dahili_led', durum: 'söndür' }]
          }
        ]
      })
    )
    expect(kod).toContain('pinAyarla(2, GİRİŞ_PULLUP);')
    expect(kod).toContain('eğer (dijitalOku(2) == DÜŞÜK) {')
    expect(kod).toContain('} değilse {')
    expect(kod).toContain('pinAyarla(DAHİLİ_LED, ÇIKIŞ);')
  })

  it('her komutu ve ifadeyi tanır; dosya blok projesi olarak geri okunur', () => {
    const durum = tariftenBloklar(HER_KOMUT)
    const dosya = blokDosyasiOku(blokDosyasiYaz(durum))
    expect(dosya?.elleDegismis).toBe(false)
    for (const parca of ['sayaç', 'değilse eğer', 'için (', 'sürece (!(', 'rastgele(', 'eşle(', 'analogOku(A0)', 'sesKes(8)', 'geçenSüre()']) {
      expect(dosya?.kod.replace(/tr_sayac_\w+/g, 'sayaç')).toContain(parca)
    }
  })

  it('kılavuzdaki her komut adı tanınır', () => {
    const adlar = [...BLOK_TARIFI_KILAVUZU.matchAll(/"blok":"(\w+)"/g)].map((m) => m[1])
    const kullanilan = JSON.stringify(HER_KOMUT)
    expect(adlar.length).toBeGreaterThan(10)
    expect(adlar.filter((ad) => !kullanilan.includes(`"blok":"${ad}"`))).toEqual([])
  })

  it.each([
    [{ dongu: [{ blok: 'servo', aci: 90 }] }, 'diye bir blok yok'],
    [{ dongu: [{ blok: 'eger', kosul: 5, yap: [] }] }, 'koşul gerekli'],
    [{ dongu: [{ blok: 'bekle', sure: 'uzun' }] }, 'metin verilemez'],
    [{ dongu: [{ blok: 'pin_yaz', durum: 'yak' }] }, 'dongu[0].pin'],
    [{ dongu: [{ blok: 'dahili_led', durum: 'aç' }] }, 'seçenekler'],
    [{}, 'biçiminde olmalı']
  ])('hatalı tarifi nedenini söyleyerek reddeder %#', (tarif, mesaj) => {
    expect(() => tariftenBloklar(tarif)).toThrow(mesaj)
  })
})

describe('eklenti blokları', () => {
  const ekle = { blok: 'eklenti', eklenti: 'oled_ssd1306' }

  it('eklenti komutları blok olur ve tanımları programa eklenir', () => {
    const e = HAZIR_EKLENTILER.find((x) => x.id === 'oled_ssd1306')!
    const yazdir = e.komutlar.find((k) => k.girdiler.length === 1 && !k.dondurur)!
    const durum = tariftenBloklar({ kurulum: [], dongu: [{ ...ekle, komut: yazdir.ad, girdiler: { [yazdir.girdiler[0].ad]: 'Merhaba' } }] })
    expect(durum.eklentiler).toEqual([e])
    const kod = bloklardanKod(durum)
    expect(kod).toContain('#include "eklenti_oled_ssd1306.h"')
    expect(kod).toContain(`oled.${yazdir.ad}("Merhaba")`)
  })

  it('değer döndüren komut koşulda kullanılır', () => {
    const durum = tariftenBloklar({
      dongu: [{ blok: 'eger', kosul: { karsilastir: '<', a: { eklenti: 'mesafe_hcsr04', komut: 'ölç', nesne: 'mesafe2' }, b: 10 }, yap: [] }]
    })
    expect(bloklardanKod(durum)).toContain('mesafe2.ölç() < 10')
  })

  it.each([
    [{ blok: 'eklenti', eklenti: 'yok', komut: 'yaz' }, 'diye bir eklenti yok'],
    [{ ...ekle, komut: 'uç' }, 'komutlar:'],
    [{ blok: 'eklenti', eklenti: 'mesafe_hcsr04', komut: 'ölç' }, 'değer döndürür']
  ])('yanlış eklenti komutu düzeltilebilir mesajla reddedilir', (komut, mesaj) => {
    expect(() => tariftenBloklar({ dongu: [komut] })).toThrow(mesaj)
  })

  it('kılavuz her eklentiyi ve menüdekileri belirtir', () => {
    const kilavuz = eklentiTarifKilavuzu(HAZIR_EKLENTILER, ['oled_ssd1306'])
    for (const e of HAZIR_EKLENTILER) expect(kilavuz).toContain(`- ${e.id} (`)
    expect(kilavuz).toContain('nesne: oled) [kullanıcının menüsünde]')
  })
})
