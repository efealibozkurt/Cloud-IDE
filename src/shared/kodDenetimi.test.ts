import { describe, expect, it } from 'vitest'
import { ipucuAdlari, ipuclariniEslestir, izKonumuBul } from './kodDenetimi'

describe('ipucuAdlari', () => {
  it('tırnak içindeki ve baştaki adları çıkarır', () => {
    expect(ipucuAdlari("'D_RGB' bu kartta (Deneyap Mini v2) tanımlı DEĞİL.")).toEqual(['D_RGB'])
    expect(ipucuAdlari("DHT sınıfında 'readTemp' yok (kurulu DHT sensor library 1.4.6).")).toEqual(['readTemp', 'DHT'])
    expect(ipucuAdlari('rgbLedWrite bu çekirdekte (deneyap:esp32 2.0.1) YOK')).toEqual(['rgbLedWrite'])
    expect(ipucuAdlari('DHT::DHT için kurulu imzalar')).toEqual(['DHT'])
  })
})

describe('ipuclariniEslestir', () => {
  const hatalar = [
    { mesaj: "'D_RGB' was not declared in this scope" },
    { mesaj: "‘class DHT’ has no member named ‘readTemp’" },
    { mesaj: "no matching function for call to 'Servo::attach()'" },
    { mesaj: "expected ';' before '}' token" }
  ]
  it('her ipucunu adının geçtiği ilk hataya bağlar; bağlanamayanı ayrı verir', () => {
    const r = ipuclariniEslestir(hatalar, [
      "'D_RGB' bu kartta tanımlı DEĞİL.",
      "DHT sınıfında 'readTemp' yok.",
      'Servo::attach için kurulu imzalar: uint8_t attach(int pin)',
      'Bu kartta dahili IMU YOK.'
    ])
    expect(r.hataIpuclari[0]).toEqual(["'D_RGB' bu kartta tanımlı DEĞİL."])
    expect(r.hataIpuclari[1]).toEqual(["DHT sınıfında 'readTemp' yok."])
    expect(r.hataIpuclari[2]).toEqual(['Servo::attach için kurulu imzalar: uint8_t attach(int pin)'])
    expect(r.hataIpuclari[3]).toEqual([])
    expect(r.bagimsiz).toEqual(['Bu kartta dahili IMU YOK.'])
  })
  it('ad, başka bir adın parçası olarak geçiyorsa bağlamaz', () => {
    const r = ipuclariniEslestir([{ mesaj: "'LEDR_X' was not declared" }], ["'LEDR' bu kartta tanımlı DEĞİL."])
    expect(r.bagimsiz).toHaveLength(1)
  })
})

describe('izKonumuBul', () => {
  const dosyalar = [
    {
      dosya: 'Proje.ino',
      icerik: [
        '// Adafruit_NeoPixel burada yorumda',
        '/* Adafruit_NeoPixel',
        '   çok satırlı yorum */',
        '#include <Adafruit_NeoPixel.h>',
        '  Adafruit_NeoPixel p(1, RGB_BUILTIN, NEO_GRB);'
      ].join('\n')
    },
    { dosya: 'yardim.h', icerik: 'float t = temperatureRead();' }
  ]
  it('yorumları ve #include satırını atlayıp ilk gerçek kullanımı bulur (sütun 1 tabanlı)', () => {
    expect(izKonumuBul(dosyalar, 'Adafruit_NeoPixel')).toEqual({ dosya: 'Proje.ino', satir: 5, sutun: 3 })
  })
  it('diğer dosyalarda arar; bulamazsa null', () => {
    expect(izKonumuBul(dosyalar, 'temperatureRead')).toEqual({ dosya: 'yardim.h', satir: 1, sutun: 11 })
    expect(izKonumuBul(dosyalar, 'neopixelWrite')).toBeNull()
  })
})
