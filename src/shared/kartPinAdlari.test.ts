import { describe, expect, it } from 'vitest'
import { blokDosyasiOku, blokDosyasiYaz, bloklardanKod } from './bloktanKod'
import { tariftenBloklar } from './blokTarifi'
import { bilesenBeslemesi, kartPinKonumlari, kartSimulasyonuTanimla, yeniBilesen, type SimBilesen } from './kartSimulasyonu'
import { blokKarti, kartPinAdlari, pinleriAdlandir } from './kartPinAdlari'
import { kartBasligi, kartOnEki } from './kartYardimcilari'
import { asciiAd, turkceKoduCevir } from './turkceKod'

describe('kart pin adları', () => {
  it('Deneyap kartlarında D ve A adlarını verir, diğerlerinde null', () => {
    expect(kartPinAdlari('deneyap:esp32:deneyapkartg')).toEqual({
      dijital: ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6'],
      analog: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5']
    })
    expect(kartPinAdlari('deneyap:esp32:deneyapminiv2:PSRAM=disabled')?.dijital.at(-1)).toBe('D14')
    expect(kartPinAdlari('arduino:avr:uno')).toBeNull()
    expect(kartPinAdlari(null)).toBeNull()
  })

  it('tarifteki pin adı koda ad olarak geçer ve çıkış olarak hazırlanır', () => {
    const durum = tariftenBloklar({
      dongu: [
        { blok: 'pin_yaz', pin: 'd4', durum: 'yak' },
        { blok: 'eger', kosul: { pin_oku: 'D5', durum: 'düşük' }, yap: [{ blok: 'pin_gucu', pin: 'D6', deger: { analog_oku: 'A0' } }] },
        { blok: 'ses_cal', pin: 'D1', frekans: 440 }
      ]
    })
    const kod = bloklardanKod(durum)
    expect(kod).toContain('pinAyarla(D4, ÇIKIŞ);')
    expect(kod).toContain('dijitalYaz(D4, YÜKSEK);')
    expect(kod).toContain('dijitalOku(D5) == DÜŞÜK')
    expect(kod).toContain('analogYaz(D6, analogOku(A0));')
    expect(kod).toContain('sesÇal(D1, 440);')
    expect(blokDosyasiOku(blokDosyasiYaz(durum))).toBeTruthy()
  })

  it('dosyadan gelen bozuk pin adı koda girmez', () => {
    const durum = tariftenBloklar({ dongu: [{ blok: 'pin_yaz', pin: 'D4', durum: 'yak' }] })
    const bozuk = JSON.parse(JSON.stringify(durum).replace('"PIN":"D4"', '"PIN":"D4); sil(); ("'))
    expect(bloklardanKod(bozuk)).not.toContain('sil()')
  })
})

describe('simülasyonda güç kabloları', () => {
  const led = yeniBilesen([], 'led', 'D4')

  it('LED yalnız GND, servo 5V ve GND ister; buton seçilen gerilime bağlanır', () => {
    expect(bilesenBeslemesi(led, 'uno')).toEqual(['GND'])
    expect(bilesenBeslemesi(yeniBilesen([], 'servo', 'D9'), 'deneyap-mini-v2')).toEqual(['5V', 'GND'])
    expect(bilesenBeslemesi(yeniBilesen([], 'potansiyometre', 'A0'), 'deneyap-mini-v2')).toEqual(['3V3', 'GND'])
    const buton = yeniBilesen([], 'buton', 'D2')
    expect(bilesenBeslemesi(buton, 'uno')).toEqual(['GND'])
    expect(bilesenBeslemesi({ ...buton, gerilim: 'vcc' }, 'uno')).toEqual(['5V'])
  })

  it('istenen her güç ucunun kartta bir pini vardır', () => {
    for (const fqbn of ['arduino:avr:uno', 'arduino:avr:mega', 'esp32:esp32:esp32', 'deneyap:esp32:deneyapminiv2']) {
      const tanim = kartSimulasyonuTanimla(fqbn)!
      for (const guc of ['GND', '5V', '3V3'] as const) expect(kartPinKonumlari(tanim, guc).length).toBeGreaterThan(0)
    }
  })

  it('her yeni LED başka renkle gelir', () => {
    const ledler: SimBilesen[] = []
    for (const pin of ['D2', 'D3', 'D4', 'D5']) ledler.push(yeniBilesen(ledler, 'led', pin))
    expect(ledler.map((b) => b.renk)).toEqual(['sari', 'kirmizi', 'yesil', 'mavi'])
  })
})

describe('numara pinlerin ada çevrilmesi', () => {
  const tarif = {
    kurulum: [{ blok: 'pin_modu', pin: 'D2', mod: 'giriş_pullup' }],
    dongu: [{ blok: 'eger', kosul: { pin_oku: 9, durum: 'düşük' }, yap: [{ blok: 'pin_yaz', pin: 8, durum: 'yak' }], degilse: [{ blok: 'pin_yaz', pin: 7, durum: 'söndür' }] }]
  }

  it('Kart G numaralarını iç içe bloklarda da adlarıyla yazar', () => {
    const durum = tariftenBloklar(tarif)
    const kod = bloklardanKod(pinleriAdlandir(durum, 'deneyap:esp32:deneyapkartg'))
    expect(kod).toContain('dijitalOku(D2) == DÜŞÜK')
    expect(kod).toContain('dijitalYaz(D4, YÜKSEK);')
    expect(kod).toContain('dijitalYaz(D5, DÜŞÜK);')
    expect(kod).toContain('pinAyarla(D4, ÇIKIŞ);')
    expect(kod).not.toMatch(/dijitalYaz\(\d/)
  })

  it('başka kartta ya da karşılığı olmayan numarada bir şey değiştirmez', () => {
    const durum = tariftenBloklar(tarif)
    expect(pinleriAdlandir(durum, 'arduino:avr:uno')).toBe(durum)
    const bos = tariftenBloklar({ dongu: [{ blok: 'pin_yaz', pin: 99, durum: 'yak' }, { blok: 'bekle', sure: 8 }] })
    expect(pinleriAdlandir(bos, 'deneyap:esp32:deneyapkartg')).toBe(bos)
  })
})

describe('karttaki RGB LED, düğme ve ESP32', () => {
  const durum = tariftenBloklar({
    dongu: [
      { blok: 'eger', kosul: { buton: true }, yap: [{ blok: 'rgb', renk: 'kırmızı' }], degilse: [{ blok: 'rgb', kirmizi: 0, yesil: 20, mavi: 0 }] },
      { blok: 'yaz', deger: { analog_oku: 34 } }
    ]
  })

  it('tarif Türkçe komutlara çevrilir', () => {
    const kod = bloklardanKod(durum)
    expect(kod).toContain('eğer (butonBasılıMı()) {')
    expect(kod).toContain('rgbYak(64, 0, 0);')
    expect(kod).toContain('rgbYak(0, 20, 0);')
    expect(kod).toContain('analogOku(34)')
  })

  it('derleme hazırlığı yalnız kullanılan yardımcıyı ekler', () => {
    const cpp = turkceKoduCevir(bloklardanKod(durum)).kod
    expect(kartOnEki(cpp).baslik).toBe(true)
    expect(kartOnEki(cpp).onEk).toContain('#include "cloudide_kart.h"')
    expect(kartOnEki(cpp).onEk.endsWith('#line 1\n')).toBe(true)
    expect(kartOnEki('void setup() {}')).toEqual({ onEk: '', baslik: false })
    expect(kartOnEki('void rgbYak(int a) {}\nvoid setup() { rgbYak(1); }').baslik).toBe(false)
    expect(kartOnEki('pinMode(LED_BUILTIN, OUTPUT);').onEk).toContain('#define LED_BUILTIN 2')
    expect(kartBasligi()).toContain(`inline bool ${asciiAd('butonBasılıMı')}()`)
  })

  it('ESP32 kartları güvenli pin listesi alır, AVR almaz', () => {
    expect(blokKarti('esp32:esp32:esp32')).toMatchObject({ pinler: null, rgb: false, buton: true })
    expect(blokKarti('esp32:esp32:esp32')!.analog[0]).toBe('34')
    expect(blokKarti('esp32:esp32:esp32s3')!.rgb).toBe(true)
    expect(blokKarti('deneyap:esp32:deneyapkartg')!.pinler!.dijital).toHaveLength(7)
    expect(blokKarti('arduino:avr:uno')).toBeNull()
  })
})
