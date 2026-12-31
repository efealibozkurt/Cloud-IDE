import { describe, expect, it } from 'vitest'
import { cppKarsiligi, derleyiciCiktisiniCevir, hataAciklamasi, ozgunSutun, turkceKoduCevir, turkceMi } from './turkceKod'

const cevir = (kaynak: string): string => turkceKoduCevir(kaynak).kod

describe('turkceKoduCevir', () => {
  it('temel komutları çevirir', () => {
    expect(cevir('boş kurulum() { pinAyarla(DAHİLİ_LED, ÇIKIŞ); }')).toBe('void setup() { pinMode(LED_BUILTIN, OUTPUT); }')
    expect(cevir('eğer (x) { bekle(5); } değilse { döndür; }')).toBe('if (x) { delay(5); } else { return; }')
    expect(cevir('işaretsiz uzun t = geçenSüre();')).toBe('unsigned long t = millis();')
  })

  it('yorumlara, metinlere ve başlık adlarına dokunmaz', () => {
    const kaynak = [
      '#include <döngü.h>',
      '// bekle döngü',
      '/* eğer',
      '   tam */',
      'const char* a = "bekle \\" tam"; char b = \'ş\';',
      'const char* c = R"x(eğer ) " döngü)x";'
    ].join('\n')
    expect(cevir(kaynak)).toBe(kaynak)
  })

  it('#define satırındaki kelimeleri çevirir', () => {
    expect(cevir('#define LED DAHİLİ_LED')).toBe('#define LED LED_BUILTIN')
  })

  it('kütüphane metotlarına dokunmaz', () => {
    expect(cevir('kol.write(90); ekran->bekle(); Sinif::tam(); kart . döngü();')).toBe(
      'kol.write(90); ekran->bekle(); Sinif::tam(); kart . tr_dongu_i();'
    )
  })

  it('Seri portun komutlarını yalnızca Seri sonrasında çevirir', () => {
    expect(cevir('Seri.başlat(9600); Seri.satırYaz("a"); dosya.yaz(1);')).toBe(
      'Serial.begin(9600); Serial.println("a"); dosya.yaz(1);'
    )
  })

  it('Türkçe harfli adları çakışmadan dönüştürür', () => {
    const sonuc = turkceKoduCevir('tam ısı, işi, isi; ısı = işi + isi;')
    expect(sonuc.kod).toBe('int tr_isi_5, tr_isi_2, isi; tr_isi_5 = tr_isi_2 + isi;')
    expect(sonuc.adlar).toEqual({ tr_isi_5: 'ısı', tr_isi_2: 'işi' })
  })

  it('satır sayısını korur', () => {
    const kaynak = 'boş döngü() {\r\n\r\n  bekle(1); // ş\r\n}\r\n'
    expect(cevir(kaynak).split('\n')).toHaveLength(kaynak.split('\n').length)
  })

  it('sayıların içindeki harflere dokunmaz', () => {
    expect(cevir("x = 0x1F + 1e+5 + 100UL + 1'000;")).toBe("x = 0x1F + 1e+5 + 100UL + 1'000;")
  })

  it('ayrılmış kelime ad olarak kullanılırsa satırıyla bildirir', () => {
    expect(turkceKoduCevir('\ntam bekle = 5;').hatalar).toEqual([{ satir: 2, mesaj: expect.stringContaining("'bekle'") }])
    expect(turkceKoduCevir('boş kurulum() {}\nboş döngü() {}\nsabit tam x = 1;').hatalar).toEqual([])
  })

  it('derleyici çıktısında adları geri çevirir', () => {
    const { adlar } = turkceKoduCevir('tam sayaç;')
    expect(derleyiciCiktisiniCevir("'tr_sayac_g' was not declared", adlar)).toBe("'sayaç' was not declared")
  })
})

describe('öğrenci modu yardımcıları', () => {
  it('Türkçe dosyayı yalnızca ilk satırlardaki işaretten tanır', () => {
    expect(turkceMi('// cloudide:türkçe\nboş kurulum() {}')).toBe(true)
    expect(turkceMi('\uFEFF//cloudide: Turkce\r\n')).toBe(true)
    expect(turkceMi('int x;\n\n\n\n\n// cloudide:türkçe')).toBe(false)
    expect(turkceMi('const char* a = "// cloudide:türkçe";')).toBe(false)
    expect(cppKarsiligi('int bekle;')).toBe('int bekle;')
  })

  it('C++ sütununu Türkçe koddaki sütuna çevirir', () => {
    const kaynak = 'eğer (x) bekle(z);'
    const ceviri = turkceKoduCevir(kaynak)
    for (const [turkce, cpp] of [['eğer', 'if'], ['(x)', '(x)'], ['bekle', 'delay'], ['z', 'z']]) {
      expect(ozgunSutun(ceviri, 1, ceviri.kod.indexOf(cpp) + 1)).toBe(kaynak.indexOf(turkce) + 1)
    }
  })

  it('sık hataları açıklar, tanımadığında susar', () => {
    expect(hataAciklamasi("'sayac' was not declared in this scope")).toContain('sayac')
    expect(hataAciklamasi("expected ';' before 'delay'")).toContain(';')
    expect(hataAciklamasi('something unusual')).toBeNull()
  })
})
