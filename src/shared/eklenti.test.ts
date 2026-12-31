import { describe, expect, it } from 'vitest'
import { blokDosyasiOku, blokDosyasiYaz, bloklardanKod, type Blok, type BlokDurumu } from './bloktanKod'
import { dogrulanmisMi, eklentiBasligi, eklentiDogrula, eklentiDosyasiOku, eklentiKutuphanesi, gecerliEklentiler, HAZIR_EKLENTILER, type Eklenti } from './eklenti'
import dht from '../../docs/ornek-eklenti-dht22.json'
import { ornekEklentiProgrami, tumKomutlarProgrami } from './eklenti.ornek'
import { asciiAd, turkceKoduCevir } from './turkceKod'

const [servo, oled] = HAZIR_EKLENTILER
const kopya = (e: Eklenti): Record<string, unknown> & Eklenti => JSON.parse(JSON.stringify(e))
const komutlu = (komut: object): unknown => ({ ...kopya(servo), komutlar: [{ ad: 'x', blok: 'x', cagrilar: [['write']], ...komut }] })

describe('eklenti denetimi', () => {
  it('hazır eklentiler geçerli', () => {
    expect(HAZIR_EKLENTILER.map((e) => e.id).slice(0, 2)).toEqual(['servo', 'oled_ssd1306'])
    for (const e of HAZIR_EKLENTILER) expect(eklentiDogrula(kopya(e))).toEqual(e)
  })

  it('hazır eklentilerin kimlik, tür ve nesne adları çakışmaz', () => {
    const adlar = HAZIR_EKLENTILER.flatMap((e) => [e.id, asciiAd(e.tur), ...e.nesneler.map(asciiAd)])
    expect(new Set(adlar).size).toBe(adlar.length)
  })

  it.each(HAZIR_EKLENTILER.map((e) => [e.id, e] as const))('%s: her komut başlıktaki adıyla çağrılır', (_id, e) => {
    const { kod, hatalar } = turkceKoduCevir(bloklardanKod(tumKomutlarProgrami(e)))
    expect(hatalar).toEqual([])
    const baslik = eklentiBasligi(e)
    for (const k of e.komutlar) {
      expect(baslik).toContain(` ${asciiAd(k.ad)}(`)
      expect(kod).toContain(`${asciiAd(e.nesneler[0])}.${asciiAd(k.ad)}(`)
    }
  })

  it('pin seçen komut nesneyi baştan kurar ve otomatik başlatmanın yerini alır', () => {
    const dht11 = HAZIR_EKLENTILER.find((e) => e.id === 'dht11')!
    expect(eklentiBasligi(dht11)).toContain('cihaz = DHT(p1, DHT11);')
    const program = (komutlar: string[]): string =>
      bloklardanKod({
        eklentiler: [dht11],
        blocks: { blocks: [{ type: 'bi_kurulum', inputs: { GOVDE: { block: komutlar.map((k): Blok => ({ type: `ek.dht11.${k}` })).reduceRight((s, b) => ({ ...b, next: { block: s } })) } } }] }
      })
    expect(program(['bağla'])).not.toContain('dht.başlat()')
    expect(program(['sıcaklık'])).toContain('dht.başlat();')
  })

  it('yeniden kuran komut değer döndüremez, argümanı da kod taşıyamaz', () => {
    expect(() => eklentiDogrula(komutlu({ cagrilar: [['read']], dondurur: 'sayı', yenidenKur: ['1'] }))).toThrow('Eklenti geçersiz')
    expect(() => eklentiDogrula(komutlu({ yenidenKur: ['1); abort('] }))).toThrow('Eklenti geçersiz')
  })

  it.each([
    ['argümana kod', komutlu({ cagrilar: [['write', '0); system("x"']] })],
    ['metin sabiti argüman', komutlu({ cagrilar: [['write', '"a"']] })],
    ['metot adında nokta', komutlu({ cagrilar: [['write(0);ESP.restart']] })],
    ['başlıkta yol', { ...kopya(servo), kutuphane: { ad: 'Servo', basliklar: ['../../gizli.h'] } }],
    ['mutlak başlık', { ...kopya(servo), kutuphane: { ad: 'Servo', basliklar: ['C:\\a.h'] } }],
    ['seçenek gibi kütüphane adı', { ...kopya(servo), kutuphane: { ad: '--git-url', basliklar: ['Servo.h'] } }],
    ['adresten kütüphane', { ...kopya(servo), kutuphane: { ad: 'https://x/y.git', basliklar: ['Servo.h'] } }],
    ['yorumdan taşan ad', { ...kopya(servo), ad: 'a\nint x;' }],
    ['satır birleştiren ad', { ...kopya(servo), ad: 'a \\' }],
    ['kimlikte yol', { ...kopya(servo), id: '../x' }],
    ['ayrılmış nesne adı', { ...kopya(servo), nesneler: ['bekle'] }],
    ['girdisiz yer tutucu', komutlu({ blok: 'x {yok}' })],
    ['sınıfla aynı tür', { ...kopya(servo), tur: 'Servo' }],
    ['türle aynı nesne', { ...kopya(servo), nesneler: ['ServoMotor'] }],
    ['cihaz adlı komut', komutlu({ ad: 'cihaz' })],
    ['bilinmeyen simge', { ...kopya(servo), simge: 'kedi' }]
  ])('reddeder: %s', (_ad, veri) => {
    expect(() => eklentiDogrula(veri)).toThrow('Eklenti geçersiz')
    expect(gecerliEklentiler([veri])).toEqual([])
  })

  it('bilinmeyen alanları atar', () => {
    expect(eklentiDogrula({ ...kopya(servo), calistir: 'rm -rf' })).not.toHaveProperty('calistir')
  })

  it('karta göre kütüphane seçer', () => {
    expect(eklentiKutuphanesi(servo, 'arduino:avr:uno').ad).toBe('Servo')
    expect(eklentiKutuphanesi(servo, 'deneyap:esp32:deneyapkartg').ad).toBe('ESP32Servo')
    expect(eklentiKutuphanesi(oled, 'deneyap:esp32:deneyapkartg').ad).toBe('Adafruit SSD1306')
  })
})

describe('dosyadan yükleme', () => {
  const dosya = (degisiklik: object = {}): string => JSON.stringify({ ...dht, ...degisiklik })

  it('örnek eklenti yüklenir ve doğrulanmamış sayılır', () => {
    const e = eklentiDosyasiOku(`\uFEFF${dosya()}`, [])
    expect(e.komutlar.map((k) => k.ad)).toEqual(['bağla', 'başlat', 'sıcaklık', 'nem'])
    expect(dogrulanmisMi(e)).toBe(false)
  })

  it('yalnızca uygulamayla gelen tanımın aynısı doğrulanmıştır', () => {
    expect(dogrulanmisMi(eklentiDogrula(kopya(servo)))).toBe(true)
    expect(dogrulanmisMi(eklentiDogrula({ ...kopya(servo), aciklama: 'başka' }))).toBe(false)
    // Simge eklenmeden önce kaydedilmiş projeler
    expect(dogrulanmisMi(eklentiDogrula({ ...kopya(servo), simge: undefined }))).toBe(true)
  })

  it('aynı eklentinin yeni sürümü yüklenebilir', () => {
    const eski = eklentiDosyasiOku(dosya(), [])
    expect(eklentiDosyasiOku(dosya({ aciklama: 'yeni' }), [eski]).aciklama).toBe('yeni')
  })

  it.each([
    ['bozuk JSON', '{', 'JSON'],
    ['çok büyük dosya', ' '.repeat(100_001), 'büyük'],
    ['hazır eklentinin kimliği', dosya({ id: 'servo' }), 'hazır'],
    ['hazır eklentinin nesne adı', dosya({ nesneler: ['oled'] }), 'oled'],
    ['yüklü eklentinin tür adı', dosya({ id: 'dht_iki', nesneler: ['dht2'] }), 'HassasIsiNemSensoru']
  ])('reddeder: %s', (_ad, icerik, mesaj) => {
    expect(() => eklentiDosyasiOku(icerik, [eklentiDogrula(dht)])).toThrow(mesaj)
  })
})

describe('Türkçe sarmalayıcı', () => {
  it('Türkçe koddaki komut adları başlıktaki adlarla aynı C++ adına çevrilir', () => {
    for (const e of HAZIR_EKLENTILER) {
      const baslik = eklentiBasligi(e)
      for (const k of e.komutlar) {
        const cpp = turkceKoduCevir(`${e.nesneler[0]}.${k.ad}();`).kod
        expect(baslik).toContain(` ${cpp.slice(cpp.indexOf('.') + 1, cpp.indexOf('('))}(`)
      }
    }
  })

  it('ESP32 için ayrı başlık seçer', () => {
    expect(eklentiBasligi(servo)).toContain('#if defined(ARDUINO_ARCH_ESP32)\n#include <ESP32Servo.h>\n#else\n#include <Servo.h>\n#endif')
    expect(eklentiBasligi(oled)).toContain('Adafruit_SSD1306 cihaz{128, 64, &Wire, -1};')
  })
})

describe('eklenti blokları', () => {
  it('Türkçe kod ve başlık satırı üretir', () => {
    const kod = bloklardanKod(ornekEklentiProgrami())
    expect(kod).toContain('#include "eklenti_servo.h"\n#include "eklenti_oled_ssd1306.h"')
    expect(kod).toContain('  servo2.bağla(9);')
    expect(kod).toContain('  servo2.açıYap(90);')
    expect(kod).toContain('  oled.satırYaz(servo2.açıOku());')
    // Başlatma bloğu konmadıysa kendiliğinden eklenir
    expect(kod.match(/oled\.başlat\(\);/g)).toHaveLength(1)
    expect(kod.indexOf('oled.başlat')).toBeLessThan(kod.indexOf('oled.satırYaz'))
  })

  it('tanımlar dosyada saklanır; bozuk tanımın bloğu koda girmez', () => {
    const dosya = blokDosyasiYaz(ornekEklentiProgrami())
    expect(blokDosyasiOku(dosya)?.durum.eklentiler).toHaveLength(2)
    const bozuk = ornekEklentiProgrami()
    bozuk.eklentiler = [{ ...kopya(servo), sinif: 'int x; //' } as Eklenti]
    const kod = bloklardanKod(bozuk)
    expect(kod).not.toContain('#include')
    expect(kod).not.toContain('servo2')
  })

  it('eklentisiz program değişmez', () => {
    const durum: BlokDurumu = { blocks: { blocks: [{ type: 'bi_dongu' } as Blok] } }
    expect(bloklardanKod(durum)).not.toContain('#include')
  })
})
