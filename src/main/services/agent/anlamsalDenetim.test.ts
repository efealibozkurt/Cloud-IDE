import { describe, it, expect } from 'vitest'
import { anlamsalDenetle, cokluSketchDenetle, denetimMetni, tanimsizAdlar } from './anlamsalDenetim'
import { pinleriAyikla, pinTanimlariniTopla, type KartKimligi } from '../kartKimligi'

// Gerçek Deneyap 2.0.1 varyant dosyalarından kesitler
const MINI_V2 = `
static const uint8_t LED_BUILTIN = SOC_GPIO_PIN_COUNT + 33;
#define BUILTIN_LED    LED_BUILTIN
#define RGB_BUILTIN    LED_BUILTIN
#define RGBLED         LED_BUILTIN
static const uint8_t GPKEY = 0;
#define KEY_BUILTIN GPKEY
static const uint8_t SDA = 36;
static const uint8_t D0 = 44;
static const uint8_t D14 = 33;
`
const MINI_V1 = `
static const uint8_t LED_BUILTIN = 35;
#define LEDB        LED_BUILTIN
#define LEDR        34
#define LEDG        33
static const uint8_t GPKEY = 0;
`
const KART = `
static const uint8_t LED_BUILTIN = 4;
#define LEDB        LED_BUILTIN
#define LEDR        3
#define LEDG        1
static const uint8_t GPKEY = 0;
static const uint8_t IMUSD = 4;
static const uint8_t IMUSC = 15;
`
const KART_G = `
static const uint8_t LED_BUILTIN = SOC_GPIO_PIN_COUNT + 10;
#define RGB_BUILTIN    LED_BUILTIN
static const uint8_t GPKEY = 9;
`

const IMU_KUTUPHANESI = { ad: 'Deneyap_IMU', basliklar: ['lsm6dsm.h'], siniflar: ['LSM6DSM'], metotlar: ['begin', 'readTempC'] }

function kimlik(baslik: string, ad: string, ek: Partial<KartKimligi> = {}): KartKimligi {
  const { pinler, takmaAdlar } = pinleriAyikla(pinTanimlariniTopla(baslik))
  return {
    fqbn: `deneyap:esp32:${ad}`,
    kartAdi: ad,
    platform: 'deneyap:esp32',
    surum: '2.0.1',
    varyant: ad,
    pinler,
    takmaAdlar,
    apiVar: ['neopixelWrite', 'temperatureRead', 'ledcSetup', 'ledcAttachPin', 'ledcWrite'],
    apiYok: ['rgbLedWrite', 'ledcAttach'],
    kutuphaneler: [IMU_KUTUPHANESI],
    digerKutuphaneler: [],
    ...ek
  }
}

const miniV2 = kimlik(MINI_V2, 'deneyapminiv2')
const miniV1 = kimlik(MINI_V1, 'deneyapmini')
const kart = kimlik(KART, 'deneyapkart')
const kartG = kimlik(KART_G, 'deneyapkartg')

describe('tanimsizAdlar', () => {
  it('gcc iletilerinden tanımsız adları ve olmayan üyeleri çıkarır (düz ve kıvrık tırnak)', () => {
    expect(
      tanimsizAdlar([
        "'D_RGB' was not declared in this scope",
        '‘rgbLedWrite’ was not declared in this scope; did you mean ‘neopixelWrite’?',
        "'class LSM6DSM' has no member named 'readAcceleration'",
        'expected primary-expression before ) token'
      ])
    ).toEqual(['D_RGB', 'rgbLedWrite', 'readAcceleration'])
  })
})

describe('anlamsalDenetle: derleme hatası ipuçları', () => {
  it('D_RGB → adreslenebilir kartta RGB_BUILTIN ve gerçek GPIO', () => {
    const r = anlamsalDenetle({ kaynak: 'neopixelWrite(D_RGB,1,2,3);', hatalar: ["'D_RGB' was not declared in this scope"], kimlik: miniV2 })
    expect(r.ipuclari).toHaveLength(1)
    expect(r.ipuclari[0]).toContain("'D_RGB' bu kartta (deneyapminiv2) tanımlı DEĞİL")
    expect(r.ipuclari[0]).toContain('RGB_BUILTIN (= LED_BUILTIN, fiziksel GPIO 33)')
    expect(r.ipuclari[0]).toContain('neopixelWrite(RGB_BUILTIN, r, g, b)')
  })

  it('D_RGB → ayrık LED\'li kartta LEDR/LEDG/LEDB', () => {
    const r = anlamsalDenetle({ kaynak: '', hatalar: ["'D_RGB' was not declared in this scope"], kimlik: miniV1 })
    expect(r.ipuclari[0]).toContain('LEDR (GPIO 34), LEDG (GPIO 33), LEDB (GPIO 35)')
  })

  it('LEDR adreslenebilir kartta yoksa doğru LED tarif edilir', () => {
    const r = anlamsalDenetle({ kaynak: '', hatalar: ["'LEDR' was not declared in this scope"], kimlik: kartG })
    expect(r.ipuclari[0]).toContain('fiziksel GPIO 10')
  })

  it('rgbLedWrite ve ledcAttach için çekirdeğe uygun karşılık', () => {
    const r = anlamsalDenetle({
      kaynak: '',
      hatalar: ["'rgbLedWrite' was not declared in this scope", "'ledcAttach' was not declared in this scope"],
      kimlik: miniV2
    })
    expect(r.ipuclari[0]).toContain('neopixelWrite(RGB_BUILTIN, r, g, b)')
    expect(r.ipuclari[1]).toContain('ledcSetup(kanal, frekans, cozunurluk); ledcAttachPin(pin, kanal)')
  })

  it('3.x çekirdekte ledcSetup → ledcAttach', () => {
    const k3 = kimlik(MINI_V2, 'esp32s2', { apiVar: ['ledcAttach', 'ledcWrite', 'rgbLedWrite'], apiYok: ['ledcSetup', 'ledcAttachPin', 'neopixelWrite'] })
    const r = anlamsalDenetle({ kaynak: '', hatalar: ["'ledcSetup' was not declared in this scope", "'neopixelWrite' was not declared in this scope"], kimlik: k3 })
    expect(r.ipuclari.join('\n')).toContain('ledcAttach(pin, frekans, cozunurluk)')
    expect(r.ipuclari.join('\n')).toContain('rgbLedWrite(RGB_BUILTIN')
  })

  it('IMU: IMU\'lu kartta lsm6dsm.h yolu; include zaten varsa tekrar istemez', () => {
    const yok = anlamsalDenetle({ kaynak: '#include <deneyap.h>', hatalar: ["'IMU' was not declared in this scope"], kimlik: kart })
    expect(yok.ipuclari[0]).toContain('#include "lsm6dsm.h" ekle')
    expect(yok.ipuclari[0]).toContain('LSM6DSM IMU;')
    const var_ = anlamsalDenetle({ kaynak: '#include "lsm6dsm.h"\nvoid setup(){IMU.begin();}', hatalar: ["'IMU' was not declared in this scope"], kimlik: kart })
    expect(var_.ipuclari[0]).not.toContain('ekle')
  })

  it('IMU: IMU\'suz kartta dahili IMU olmadığını söyler', () => {
    const r = anlamsalDenetle({ kaynak: '', hatalar: ["'IMU' was not declared in this scope"], kimlik: miniV2 })
    expect(r.ipuclari[0]).toContain('dahili IMU YOK')
  })

  it('readAcceleration → readFloatAccelX/Y/Z', () => {
    const r = anlamsalDenetle({ kaynak: '', hatalar: ["'class LSM6DSM' has no member named 'readAcceleration'"], kimlik: kart })
    expect(r.ipuclari[0]).toContain('readFloatAccelX/Y/Z()')
  })

  it('buton ve dijital pin adı ipuçları; kartta tanımlı ada ipucu vermez', () => {
    const r = anlamsalDenetle({
      kaynak: '',
      hatalar: ["'BUTTON_BUILTIN' was not declared in this scope", "'D20' was not declared in this scope", "'GPKEY' was not declared in this scope"],
      kimlik: kartG
    })
    expect(r.ipuclari).toHaveLength(2)
    expect(r.ipuclari[0]).toContain('GPKEY (GPIO 9)')
    expect(r.ipuclari[1]).toContain("'D20' bu kartta tanımlı DEĞİL")
  })

  it('kimlik yoksa hiçbir şey söylemez', () => {
    expect(anlamsalDenetle({ kaynak: 'Adafruit_NeoPixel p(1, RGB_BUILTIN, NEO_GRB);', hatalar: ["'D_RGB' was not declared"], kimlik: null })).toEqual({
      ipuclari: [],
      uyarilar: [],
      uyariIzleri: []
    })
  })
})

describe('anlamsalDenetle: derlenen ama yanlış çalışan kod', () => {
  it('Adafruit_NeoPixel\'e sanal pin (doğrudan, #define ve const üzerinden) uyarı verir', () => {
    for (const kaynak of [
      'Adafruit_NeoPixel piksel(1, RGB_BUILTIN, NEO_GRB + NEO_KHZ800);',
      '#define LED_PIN LED_BUILTIN\nAdafruit_NeoPixel piksel(1, LED_PIN, NEO_GRB);',
      'const int ledPin = RGBLED;\nAdafruit_NeoPixel piksel(1, ledPin, NEO_GRB);',
      'FastLED.addLeds<WS2812, RGB_BUILTIN, GRB>(leds, 1);'
    ]) {
      const r = anlamsalDenetle({ kaynak, hatalar: [], kimlik: miniV2 })
      expect(r.uyarilar, kaynak).toHaveLength(1)
      expect(r.uyarilar[0]).toContain('fiziksel pin 33')
    }
  })

  it('fiziksel GPIO verilirse ya da yorumdaysa uyarı yok', () => {
    expect(anlamsalDenetle({ kaynak: 'Adafruit_NeoPixel piksel(1, 33, NEO_GRB);', hatalar: [], kimlik: miniV2 }).uyarilar).toEqual([])
    expect(anlamsalDenetle({ kaynak: '// Adafruit_NeoPixel p(1, RGB_BUILTIN, NEO_GRB);', hatalar: [], kimlik: miniV2 }).uyarilar).toEqual([])
  })

  it('ayrık LED\'li kartta neopixelWrite uyarı verir; dize içindeki geçiş vermez', () => {
    expect(anlamsalDenetle({ kaynak: 'neopixelWrite(LED_BUILTIN, 0, 0, 64);', hatalar: [], kimlik: miniV1 }).uyarilar[0]).toContain('adreslenebilir RGB LED YOK')
    expect(anlamsalDenetle({ kaynak: 'Serial.println("neopixelWrite( kullanma");', hatalar: [], kimlik: miniV1 }).uyarilar).toEqual([])
    expect(anlamsalDenetle({ kaynak: 'neopixelWrite(RGB_BUILTIN, 0, 0, 64);', hatalar: [], kimlik: miniV2 }).uyarilar).toEqual([])
  })

  it('ortam sıcaklığı istenip temperatureRead kullanılırsa uyarır; çip sıcaklığı istendiyse susar', () => {
    const kod = 'float t = temperatureRead();'
    const oda = anlamsalDenetle({ kaynak: kod, hatalar: [], kimlik: kart, istek: 'odanın sıcaklığını ölç' })
    expect(oda.uyarilar[0]).toContain('IMU.readTempC()')
    const oda1a = anlamsalDenetle({ kaynak: kod, hatalar: [], kimlik: miniV2, istek: 'ortam sıcaklığını seri porta yaz' })
    expect(oda1a.uyarilar[0]).toContain('harici sensör')
    expect(anlamsalDenetle({ kaynak: kod, hatalar: [], kimlik: kart, istek: 'çip sıcaklığını oku, ortam için değil' }).uyarilar).toEqual([])
    expect(anlamsalDenetle({ kaynak: kod, hatalar: [], kimlik: kart }).uyarilar).toEqual([])
  })

  it('denetimMetni başlıkları ve boş durumu', () => {
    expect(denetimMetni({ ipuclari: [], uyarilar: [] })).toBe('')
    const m = denetimMetni({ ipuclari: ['a'], uyarilar: ['b'] })
    expect(m).toContain('KART İPUCU (kurulu çekirdekten):\n- a')
    expect(m).toContain('ANLAMSAL UYARI')
  })
})

describe('anlamsalDenetle: pin dili, yasaklı pinler, özel SPI ve çoklu sketch', () => {
  const DENEYAP_LORA_HDR = `
static const uint8_t LED_BUILTIN = 4;
#define LEDB LED_BUILTIN
#define LEDR 3
#define LEDG 1
static const uint8_t GPKEY = 0;
static const uint8_t SDA = 4;
static const uint8_t SCL = 15;
static const uint8_t MOSI = 5;
static const uint8_t MISO = 18;
static const uint8_t SCK = 19;
static const uint8_t SS = 21;
static const uint8_t D0 = 23;
static const uint8_t D1 = 22;
static const uint8_t D2 = 1;
static const uint8_t D4 = 19;
static const uint8_t D5 = 18;
static const uint8_t D6 = 5;
static const uint8_t D8 = 13;
static const uint8_t D9 = 12;
static const uint8_t D10 = 21;
static const uint8_t D11 = 14;
static const uint8_t D15 = 33;
static const uint8_t A0 = 36;
`
  const deneyapLora = kimlik(DENEYAP_LORA_HDR, 'deneyapkart', { mcu: 'esp32' })

  it('ham GPIO ve kartta olmayan GPIO kullanımını yakalar; kart makrolarıyla temiz geçer', () => {
    const hamKod = `
#include <LoRa.h>
void setup() {
  SPI.begin(19, 18, 5, 21);
  LoRa.setPins(21, 14, 32);
  LoRa.begin(433E6);
}
`
    const r = anlamsalDenetle({ kaynak: hamKod, hatalar: [], kimlik: deneyapLora })
    expect(r.uyarilar.some((u) => /pin haritasında bulunmuyor/.test(u) && /32/.test(u))).toBe(true)
    expect(r.uyarilar.some((u) => /ham GPIO numarası yerine/.test(u) && /21 → D10/.test(u))).toBe(true)

    const temizKod = `
#include <LoRa.h>
#define LORA_SS D10
#define LORA_RST D11
#define LORA_DIO0 D8
void setup() {
  SPI.begin(SCK, MISO, MOSI, LORA_SS);
  LoRa.setPins(LORA_SS, LORA_RST, LORA_DIO0);
  LoRa.begin(433E6);
}
`
    expect(anlamsalDenetle({ kaynak: temizKod, hatalar: [], kimlik: deneyapLora }).uyarilar).toEqual([])
  })

  it('flash (6) ve yalnızca-giriş (A0 = GPIO 36) pinlerini çıkış/CS olarak kullanınca uyarır', () => {
    const r = anlamsalDenetle({
      kaynak: `
#include <LoRa.h>
void setup() {
  SPI.begin(SCK, MISO, MOSI, SS);
  LoRa.setPins(A0, D11, D8);
  pinMode(6, OUTPUT);
  LoRa.begin(433E6);
}
`,
      hatalar: [],
      kimlik: deneyapLora
    })
    expect(r.uyarilar.some((u) => /flash belleğine bağlı/.test(u) && /GPIO 6/.test(u))).toBe(true)
    expect(r.uyarilar.some((u) => /yalnızca giriş/.test(u) && /A0 \(GPIO 36\)/.test(u))).toBe(true)
  })

  it('özel SPI pinli kartta SPI.begin(SCK, MISO, MOSI, SS) eksikse uyarır', () => {
    const eksik = `
#include <LoRa.h>
void setup() {
  LoRa.setPins(D10, D11, D8);
  LoRa.begin(433E6);
}
`
    const r = anlamsalDenetle({ kaynak: eksik, hatalar: [], kimlik: deneyapLora })
    expect(r.uyarilar.some((u) => /SPI\.begin\(SCK, MISO, MOSI, SS\)/.test(u))).toBe(true)
  })

  it('cokluSketchDenetle: uyumsuz frekans, syncWord ve spreading factor yakalar', () => {
    const uyumsuz = cokluSketchDenetle([
      {
        ad: 'verici',
        kaynak: '#define FREQ 433E6\nvoid setup(){ LoRa.begin(FREQ); LoRa.setSyncWord(0xF3); LoRa.setSpreadingFactor(9); }'
      },
      {
        ad: 'alici',
        kaynak: 'void setup(){ LoRa.begin(868E6); LoRa.setSyncWord(0x12); LoRa.setSpreadingFactor(7); }'
      }
    ])
    expect(uyumsuz).toHaveLength(3)
    expect(uyumsuz[0]).toContain('frekansları uyuşmuyor')
    expect(uyumsuz[1]).toContain('syncWord')
    expect(uyumsuz[2]).toContain('SpreadingFactor')

    const uyumlu = cokluSketchDenetle([
      { ad: 'verici', kaynak: '#define FREQ 433E6\nvoid setup(){ LoRa.begin(FREQ); LoRa.setSyncWord(0xF3); LoRa.setSpreadingFactor(9); }' },
      { ad: 'alici', kaynak: 'void setup(){ LoRa.begin(433000000); LoRa.setSyncWord(0xF3); LoRa.setSpreadingFactor(9); }' }
    ])
    expect(uyumlu).toEqual([])
  })
})
