import { describe, expect, it } from 'vitest'
import { blokDosyasiOku, blokDosyasiYaz } from './bloktanKod'
import { DERSLER, dersKontrol } from './dersler'
import { HAZIR_EKLENTILER } from './eklenti'
import { tumKomutlarProgrami } from './eklenti.ornek'
import { bosBaslangic, dersiHazirla, dersSatirlari, ozelDersOku, type OzelDers } from './ozelDers'

const cozum = DERSLER.find((d) => d.id === 'ilk-isik')!.icerik('uno').cozum

const ders = (degisiklik: Partial<Record<keyof OzelDers, unknown>> = {}): string =>
  JSON.stringify({
    cloudideDers: 1,
    id: 'sinif_1',
    baslik: 'Işık dersi',
    ozet: '',
    ogrenilen: '',
    kart: 'uno',
    parcalar: [],
    baglanti: [],
    adimlar: [{ metin: 'Oku' }, ...dersSatirlari(cozum).filter((s) => !s.kendiliginden).map((s) => ({ metin: s.satir, ...s }))],
    gorev: '',
    baslangic: bosBaslangic(cozum),
    cozum,
    ...degisiklik
  })

describe('öğretmen dersi', () => {
  it('çözüm bütün adımları geçer, boş başlangıç hiçbirini geçmez', () => {
    const icerik = dersiHazirla(ozelDersOku(`\uFEFF${ders()}`), 'uno').icerik('uno')
    expect(dersKontrol(icerik, icerik.cozum)).toEqual([null, true, true, true, true])
    expect(dersKontrol(icerik, icerik.baslangic)).toEqual([null, false, false, false, false])
  })

  it('iki kez istenen satır bir kez yazılınca ikinci adım eksik kalır', () => {
    const icerik = dersiHazirla(ozelDersOku(ders()), 'uno').icerik('uno')
    const yarim = 'boş kurulum() {\n}\nboş döngü() {\n  dijitalYaz(DAHİLİ_LED, YÜKSEK);\n  bekle( 1000 );\n}\n'
    expect(dersKontrol(icerik, yarim)).toEqual([null, true, true, false, false])
  })

  it('yazılan C++ projesinde de bölümleri ayırır', () => {
    const cpp = 'void setup() {\n  pinMode(8, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(8, HIGH);\n}\n'
    expect(dersSatirlari(cpp)).toEqual([
      { satir: 'pinMode(8, OUTPUT);', bolum: 'kurulum' },
      { satir: 'digitalWrite(8, HIGH);', bolum: 'dongu' }
    ])
    const icerik = dersiHazirla(ozelDersOku(ders({ cozum: cpp, adimlar: [{ metin: 'a', satir: 'digitalWrite(8, HIGH);', bolum: 'dongu' }] })), 'uno').icerik('uno')
    expect(dersKontrol(icerik, cpp)).toEqual([true])
    expect(bosBaslangic(cpp)).toContain('void loop()')
  })

  it('blok çözümünün boş başlangıcı eklentileri korur', () => {
    const dosya = blokDosyasiYaz(tumKomutlarProgrami(HAZIR_EKLENTILER[0]))
    const bos = blokDosyasiOku(bosBaslangic(dosya))!
    expect(bos.elleDegismis).toBe(false)
    expect(bos.durum.eklentiler?.map((e) => e.id)).toEqual(['servo'])
    expect(bos.kod).not.toContain('servo1.')
  })

  it('başka kart için hazırlanmışsa bağlantılarda söyler ve proje adı ASCII olur', () => {
    const d = dersiHazirla(ozelDersOku(ders()), 'deneyapg')
    expect(d.icerik('deneyapg').baglanti[0]).toContain('Arduino Uno')
    expect(d.projeAdi).toMatch(/^Ders_[A-Za-z0-9_]+$/)
    expect(d.id).toBe('ozel-sinif_1')
  })

  it.each([
    ['bozuk JSON', '{'],
    ['sürüm yok', ders({ cloudideDers: 2 })],
    ['kimlikte yol', ders({ id: '../x' })],
    ['adımsız', ders({ adimlar: [] })],
    ['bilinmeyen kart', ders({ kart: 'x' })],
    ['çok satırlı başlık', ders({ baslik: 'a\nb' })],
    ['kod yok', ders({ baslangic: '' })],
    ['çok büyük', ' '.repeat(300_001)]
  ])('reddeder: %s', (_ad, icerik) => {
    expect(() => ozelDersOku(icerik)).toThrow('Ders dosyası geçersiz')
  })
})
