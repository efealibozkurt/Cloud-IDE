import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { promises as fs, existsSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import {
  boardsTxtOku,
  gpioIcinKartEtiketi,
  kartKimligiMetni,
  kartKimligiOku,
  kartKimligiOnbelleginiTemizle,
  kartPinAnalizi,
  mcuPinKisitlari,
  pinCoz,
  pinleriAyikla,
  pinTanimlariniTopla,
  sinifVeMetotlar,
  type KartKimligi
} from './kartKimligi'
import { koddanBaglantiCikar } from '@shared/baglantiKilavuzu'

// Gerçek Deneyap 2.0.1 / AVR 1.8.8 varyant dosyalarından alınmış kesitler
const MINI_V2 = `
#define USB_VID          0x303A
static const uint8_t LED_BUILTIN = SOC_GPIO_PIN_COUNT + 33;  //D14
#define BUILTIN_LED    LED_BUILTIN                           // backward compatibility
#define LED_BUILTIN    LED_BUILTIN                           // allow testing #ifdef LED_BUILTIN
#define RGB_BUILTIN    LED_BUILTIN
#define RGBLED         LED_BUILTIN
#define RGB_BRIGHTNESS 64
static const uint8_t GPKEY = 0;
#define KEY_BUILTIN GPKEY
#define BUILTIN_KEY GPKEY
static const uint8_t TX = 43;
static const uint8_t RX = 44;
static const uint8_t SDA = 36;
static const uint8_t SCL = 37;
static const uint8_t A0 = 7;
static const uint8_t D0 = 44;
static const uint8_t D14 = 33;
/*
#define SD SDA
*/
`

const MINI_V1 = `
static const uint8_t LED_BUILTIN = 35;
#define BUILTIN_LED LED_BUILTIN  // backward compatibility
#define LED_BUILTIN LED_BUILTIN  // allow testing #ifdef LED_BUILTIN
#define LEDB        LED_BUILTIN
#define LEDR        34
#define LEDG        33
static const uint8_t GPKEY = 0;
#define KEY_BUILTIN GPKEY
#define BT          GPKEY
static const uint8_t SDA = 36;
static const uint8_t SCL = 37;
`

const AVR_STANDART = `
#define NUM_DIGITAL_PINS            20
#define analogInputToDigitalPin(p)  ((p < 6) ? (p) + 14 : -1)
#define digitalPinToPCICR(p)    (((p) >= 0 && (p) <= 21) ? (&PCICR) : ((uint8_t *)0))
#define PIN_WIRE_SDA        (18)
#define PIN_WIRE_SCL        (19)
static const uint8_t SDA = PIN_WIRE_SDA;
static const uint8_t SCL = PIN_WIRE_SCL;
#define LED_BUILTIN 13
#define PIN_A0   (14)
static const uint8_t A0 = PIN_A0;
`

describe('kartKimligi ayrıştırma', () => {
  it('sanal RGB pinini, takma adları ve yorum içindeki tanımları doğru ayırır', () => {
    const t = pinTanimlariniTopla(MINI_V2)
    expect(pinCoz('LED_BUILTIN', t)).toEqual({ gpio: 33, sanal: true })
    expect(pinCoz('RGBLED', t)).toEqual({ gpio: 33, sanal: true })
    expect(t.has('SD')).toBe(false) // blok yorum içindeydi
    const { pinler, takmaAdlar } = pinleriAyikla(t)
    expect(takmaAdlar.get('RGB_BUILTIN')).toBe('LED_BUILTIN')
    expect(takmaAdlar.get('KEY_BUILTIN')).toBe('GPKEY')
    expect(pinler.get('SDA')).toEqual({ gpio: 36, sanal: false })
    expect(pinler.has('USB_VID')).toBe(false)
    expect(pinler.has('RGB_BRIGHTNESS')).toBe(false)
  })

  it('AVR: fonksiyon benzeri makroları atlar, PIN_* zincirini sayıya çözer', () => {
    const t = pinTanimlariniTopla(AVR_STANDART)
    expect(t.has('digitalPinToPCIC')).toBe(false)
    expect(t.has('analogInputToDigitalPin')).toBe(false)
    const { pinler } = pinleriAyikla(t)
    expect(pinler.get('SDA')?.gpio).toBe(18)
    expect(pinler.get('A0')?.gpio).toBe(14)
    expect(pinler.get('LED_BUILTIN')).toEqual({ gpio: 13, sanal: false })
    expect(pinler.has('NUM_DIGITAL_PINS')).toBe(false)
  })

  it('boards.txt içinden yalnızca istenen kartın anahtarlarını okur', () => {
    const m = boardsTxtOku(
      'deneyapkart.name=Deneyap Kart\ndeneyapkart1A.name=Deneyap Kart 1A\ndeneyapkart1A.build.variant=deneyapkart1A\n# yorum\n',
      'deneyapkart1A'
    )
    expect(m.get('name')).toBe('Deneyap Kart 1A')
    expect(m.get('build.variant')).toBe('deneyapkart1A')
    expect(m.size).toBe(2)
  })

  it('başlıktan sınıf ve herkese açık metot adlarını çıkarır', () => {
    const r = sinifVeMetotlar(`
class LSM6DSM : public LSM6DSMCore {
public:
    status_t begin(SensorSettings *pSettingsYouWanted = NULL);
    float readTempC(void);
    // float readGizli(void);
};`)
    expect(r.siniflar).toEqual(['LSM6DSM'])
    expect(r.metotlar).toEqual(['begin', 'readTempC'])
  })

  it('temel sınıfın alt düzey metotlarını atlar, eksen metotlarını birleştirir', () => {
    const r = sinifVeMetotlar(`
class LSM6DSMCore {
public:
    status_t readRegister(uint8_t*, uint8_t);
    status_t writeRegister(uint8_t, uint8_t);
};
class LSM6DSM : public LSM6DSMCore {
public:
    status_t begin(void);
    float readFloatAccelX(void);
    float readFloatAccelY(void);
    float readFloatAccelZ(void);
    float readTempC(void);
};`)
    expect(r.siniflar).toEqual(['LSM6DSM'])
    expect(r.metotlar).toEqual(['begin', 'readFloatAccelX/Y/Z', 'readTempC'])
  })
})

describe('kartKimligiOku (geçici çekirdek klasörü)', () => {
  let kok: string
  beforeAll(async () => {
    kok = await fs.mkdtemp(join(tmpdir(), 'kartkimligi-'))
    const eski = join(kok, 'packages', 'deneyap', 'hardware', 'esp32', '1.9.0')
    const yeni = join(kok, 'packages', 'deneyap', 'hardware', 'esp32', '2.0.1')
    for (const p of [eski, yeni]) {
      await fs.mkdir(join(p, 'variants', 'deneyapminiv2'), { recursive: true })
      await fs.mkdir(join(p, 'variants', 'deneyapmini'), { recursive: true })
      await fs.mkdir(join(p, 'cores', 'esp32'), { recursive: true })
      await fs.mkdir(join(p, 'libraries', 'Deneyap_IMU', 'src'), { recursive: true })
      await fs.mkdir(join(p, 'libraries', 'WiFi', 'src'), { recursive: true })
    }
    // Eski sürümde yanlış pin: en yeni sürüm seçilmeli
    await fs.writeFile(join(eski, 'boards.txt'), 'deneyapminiv2.build.variant=deneyapminiv2\n')
    await fs.writeFile(join(eski, 'variants', 'deneyapminiv2', 'pins_arduino.h'), 'static const uint8_t LED_BUILTIN = 99;')
    await fs.writeFile(
      join(yeni, 'boards.txt'),
      [
        'deneyapminiv2.name=Deneyap Mini v2',
        'deneyapminiv2.build.mcu=esp32s2',
        'deneyapminiv2.build.core=esp32',
        'deneyapminiv2.build.variant=deneyapminiv2',
        'deneyapmini.name=Deneyap Mini',
        'deneyapmini.build.core=esp32',
        'deneyapmini.build.variant=deneyapmini'
      ].join('\n')
    )
    await fs.writeFile(join(yeni, 'variants', 'deneyapminiv2', 'pins_arduino.h'), MINI_V2)
    await fs.writeFile(join(yeni, 'variants', 'deneyapmini', 'pins_arduino.h'), MINI_V1)
    await fs.writeFile(
      join(yeni, 'cores', 'esp32', 'esp32-hal-rgb-led.h'),
      'void neopixelWrite(uint8_t pin, uint8_t r, uint8_t g, uint8_t b);\n// void rgbLedWrite(uint8_t pin, uint8_t r, uint8_t g, uint8_t b);\n'
    )
    await fs.writeFile(
      join(yeni, 'cores', 'esp32', 'esp32-hal-ledc.h'),
      'uint32_t ledcSetup(uint8_t channel, uint32_t freq, uint8_t resolution_bits);\nvoid ledcAttachPin(uint8_t pin, uint8_t channel);\nvoid ledcWrite(uint8_t chan, uint32_t duty);\n'
    )
    await fs.writeFile(join(yeni, 'cores', 'esp32', 'esp32-hal.h'), 'float temperatureRead();\n')
    await fs.writeFile(
      join(yeni, 'libraries', 'Deneyap_IMU', 'src', 'lsm6dsm.h'),
      'class LSM6DSM {\npublic:\n  status_t begin(void);\n  float readTempC(void);\n};\n'
    )
    await fs.writeFile(join(yeni, 'libraries', 'WiFi', 'src', 'WiFi.h'), 'class WiFiClass {};')
  })
  afterAll(async () => {
    await fs.rm(kok, { recursive: true, force: true })
  })
  beforeEach(() => kartKimligiOnbelleginiTemizle())

  it('en yeni sürümü okur; adreslenebilir RGB, buton, API ve gömülü kütüphaneyi yazar', async () => {
    const k = await kartKimligiOku(kok, 'deneyap:esp32:deneyapminiv2:PartitionScheme=default')
    expect(k).not.toBeNull()
    expect(k!.surum).toBe('2.0.1')
    expect(k!.mcu).toBe('esp32s2')
    const m = kartKimligiMetni(k!)
    expect(m).toContain('Deneyap Mini v2')
    expect(m).toContain('fiziksel GPIO 33')
    expect(m).toContain('neopixelWrite(RGB_BUILTIN')
    expect(m).toContain('LED_BUILTIN (= BUILTIN_LED, RGB_BUILTIN, RGBLED)')
    expect(m).toContain('GPKEY (= KEY_BUILTIN, BUILTIN_KEY) = GPIO 0')
    expect(m).toMatch(/YOK \(çağırma, derlenmez\):[^\n]*rgbLedWrite/)
    expect(m).toMatch(/YOK[^\n]*ledcAttach\b/)
    expect(m).toContain('ledcSetup(kanal')
    expect(m).toContain('ortam/oda sıcaklığı ölçmez')
    expect(m).toContain('Deneyap_IMU: #include "lsm6dsm.h"; sınıf: LSM6DSM; metotlar: begin, readTempC')
    expect(m).toContain('Diğer gömülü kütüphaneler: WiFi')
    expect(m).toContain('I2C: SDA 36, SCL 37')
    expect(m).toContain('Dijital pin adları (ad=GPIO): D0=44 D14=33')
  })

  it('kısa mod pin listelerini ve standart kütüphaneleri atlar, kritik bilgiyi tutar', async () => {
    const k = (await kartKimligiOku(kok, 'deneyap:esp32:deneyapminiv2'))!
    const uzun = kartKimligiMetni(k)
    const kisa = kartKimligiMetni(k, { kisa: true })
    expect(kisa.length).toBeLessThan(uzun.length)
    expect(kisa).not.toContain('Dijital pin adları')
    expect(kisa).not.toContain('Diğer gömülü kütüphaneler')
    expect(kisa).toContain('fiziksel GPIO 33')
    expect(kisa).toContain('lsm6dsm.h')
  })

  it('ayrık RGB LED\'li kartta adreslenebilir LED fonksiyonlarını yasaklar', async () => {
    const m = kartKimligiMetni((await kartKimligiOku(kok, 'deneyap:esp32:deneyapmini'))!)
    expect(m).toContain('kırmızı LEDR = GPIO 34')
    expect(m).toContain('yeşil LEDG = GPIO 33')
    expect(m).toContain('mavi LEDB (= LED_BUILTIN) = GPIO 35')
    expect(m).toContain('neopixelWrite/Adafruit_NeoPixel KULLANMA')
    expect(m).toContain('GPKEY (= KEY_BUILTIN, BT)')
  })

  it('bilinmeyen kart, eksik çekirdek veya bozuk FQBN için null döner', async () => {
    expect(await kartKimligiOku(kok, 'deneyap:esp32:yokboyle')).toBeNull()
    expect(await kartKimligiOku(kok, 'esp32:esp32:esp32')).toBeNull()
    expect(await kartKimligiOku(kok, 'bozuk')).toBeNull()
    expect(await kartKimligiOku(join(kok, 'olmayan'), 'deneyap:esp32:deneyapmini')).toBeNull()
  })
})

describe('mcuPinKisitlari ve kartPinAnalizi', () => {
  const DENEYAP_KART = `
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
static const uint8_t TX = 1;
static const uint8_t RX = 3;
static const uint8_t IMUSD = 4;
static const uint8_t IMUSC = 15;
static const uint8_t D0 = 23;
static const uint8_t D1 = 22;
static const uint8_t D2 = 1;
static const uint8_t D3 = 3;
static const uint8_t D4 = 19;
static const uint8_t D5 = 18;
static const uint8_t D6 = 5;
static const uint8_t D7 = 0;
static const uint8_t D8 = 13;
static const uint8_t D9 = 12;
static const uint8_t D10 = 21;
static const uint8_t D11 = 14;
static const uint8_t D12 = 27;
static const uint8_t D13 = 26;
static const uint8_t D14 = 25;
static const uint8_t D15 = 33;
static const uint8_t A0 = 36;
static const uint8_t A1 = 39;
`

  function deneyapKartKimligi(): KartKimligi {
    const { pinler, takmaAdlar } = pinleriAyikla(pinTanimlariniTopla(DENEYAP_KART))
    return {
      fqbn: 'deneyap:esp32:deneyapkart',
      kartAdi: 'Deneyap Kart',
      platform: 'deneyap:esp32',
      surum: '2.0.1',
      varyant: 'deneyapkart',
      mcu: 'esp32',
      pinler,
      takmaAdlar,
      apiVar: ['neopixelWrite', 'ledcSetup', 'ledcAttachPin', 'ledcWrite', 'temperatureRead'],
      apiYok: ['rgbLedWrite', 'ledcAttach'],
      kutuphaneler: [],
      digerKutuphaneler: []
    }
  }

  it('çip ailesine göre flash, sadece-giriş ve USB kısıtlarını döner', () => {
    const e32 = mcuPinKisitlari('esp32')
    expect(e32.flash.has(6)).toBe(true)
    expect(e32.sadeceGiris.has(36)).toBe(true)
    expect(e32.usb.size).toBe(0)

    const s2 = mcuPinKisitlari('esp32s2')
    expect(s2.flash.has(28)).toBe(true)
    expect(s2.sadeceGiris.has(46)).toBe(true)
    expect(s2.usb.has(19)).toBe(true)

    const s3 = mcuPinKisitlari('esp32s3')
    expect(s3.flash.has(26)).toBe(true)
    expect(s3.strapping.has(45)).toBe(true)
    expect(s3.usb.has(20)).toBe(true)

    const c3 = mcuPinKisitlari('esp32c3')
    expect(c3.flash.has(14)).toBe(true)
    expect(c3.strapping.has(9)).toBe(true)
    expect(c3.usb.has(18)).toBe(true)

    const bilinmeyen = mcuPinKisitlari('cortex-m0')
    expect(bilinmeyen.flash.size).toBe(0)
    expect(bilinmeyen.sadeceGiris.size).toBe(0)
  })

  it('Deneyap Kart için SPI hat etiketlerini, özel SPI uyarısını, güvenli pinleri ve sadece-giriş pinleri çıkarır', () => {
    const k = deneyapKartKimligi()
    expect(gpioIcinKartEtiketi(k, 21)).toBe('D10')
    expect(gpioIcinKartEtiketi(k, 36)).toBe('A0')

    const analiz = kartPinAnalizi(k)
    expect(analiz.ozelSpi).toBe(true)
    expect(analiz.sadeceGirisPinler).toEqual(['A0 (GPIO 36)', 'A1 (GPIO 39)'])
    // Meşgul/strapping/sadece-giriş pinler güvenli pinlerde olmamalı
    expect(analiz.guvenliPinler).not.toContain('D4') // SCK
    expect(analiz.guvenliPinler).not.toContain('D5') // MISO
    expect(analiz.guvenliPinler).not.toContain('D6') // MOSI
    expect(analiz.guvenliPinler).not.toContain('D7') // GPKEY (GPIO 0)
    expect(analiz.guvenliPinler).not.toContain('D9') // strapping (GPIO 12)
    expect(analiz.guvenliPinler).not.toContain('D10') // SS
    expect(analiz.guvenliPinler).toEqual(['D0', 'D1', 'D8', 'D11', 'D12', 'D13'])

    const m = kartKimligiMetni(k)
    expect(m).toContain('SPI: MOSI 5 (= D6), MISO 18 (= D5), SCK 19 (= D4), SS 21 (= D10)')
    expect(m).toContain('SPI.begin(SCK, MISO, MOSI, SS)')
    expect(m).toContain('Pin adı kuralı: Bu kartta kart üstü pin makroları (D0..D15)')
    expect(m).toContain('Harici modül (CS/RST/DIO0/UART) için güvenli boş pinler: D0, D1, D8, D11, D12, D13.')
    expect(m).toContain('Yalnızca giriş (çıkış/CS/RST/SPI yapılamaz): A0 (GPIO 36), A1 (GPIO 39).')

    const kisa = kartKimligiMetni(k, { kisa: true })
    expect(kisa).not.toContain('Dijital pin adları')
    expect(kisa).toContain('Pin adı kuralı:')
    expect(kisa).toContain('Harici modül (CS/RST/DIO0/UART) için güvenli boş pinler:')
  })
})

// Kullanıcının makinesindeki gerçek kurulu çekirdekle (varsa) doğrulama
const GERCEK_VERI = join(process.env.APPDATA ?? '', 'Cloud IDE', 'arduino-cli-data')
const gercekDeneyap = existsSync(join(GERCEK_VERI, 'packages', 'deneyap', 'hardware', 'esp32'))

describe.runIf(gercekDeneyap)('kartKimligiOku (gerçek Deneyap çekirdeği)', () => {
  beforeEach(() => kartKimligiOnbelleginiTemizle())

  const beklenen: Array<[string, RegExp]> = [
    ['deneyap:esp32:deneyapkart', /mavi LEDB \(= LED_BUILTIN\) = GPIO 4\./],
    ['deneyap:esp32:deneyapmini', /kırmızı LEDR = GPIO 34/],
    ['deneyap:esp32:deneyapminiv2', /fiziksel GPIO 33/],
    ['deneyap:esp32:deneyapkartg', /fiziksel GPIO 10/],
    ['deneyap:esp32:deneyapkart1A', /fiziksel GPIO 13/],
    ['deneyap:esp32:deneyapkart1Av2', /fiziksel GPIO 48/],
    ['deneyap:esp32:deneyapkartv2', /fiziksel GPIO 46/]
  ]
  for (const [fqbn, desen] of beklenen) {
    it(`${fqbn} dahili LED'i doğru`, async () => {
      const k = await kartKimligiOku(GERCEK_VERI, fqbn)
      expect(k).not.toBeNull()
      const m = kartKimligiMetni(k!)
      expect(m).toMatch(desen)
      expect(m.length).toBeLessThan(4000)
      if (process.env.KART_KIMLIGI_YAZ) console.log(`\n${m}\n(${m.length} karakter)`)
    })
  }

  it('Deneyap Kart: IMU pinleri ve Deneyap_IMU sıcaklık metodu görünür', async () => {
    const m = kartKimligiMetni((await kartKimligiOku(GERCEK_VERI, 'deneyap:esp32:deneyapkart'))!)
    expect(m).toContain('dahili IMU')
    expect(m).toMatch(/Deneyap_IMU: #include "lsm6dsm.h"[^\n]*readTempC/)
  })

  it('bağlantı kılavuzu her Deneyap kartında D0 ve D1 adlarını çözer', async () => {
    for (const [fqbn] of beklenen) {
      const k = (await kartKimligiOku(GERCEK_VERI, fqbn))!
      const s = koddanBaglantiCikar(
        [{ dosya: 's.ino', icerik: 'const int TRIG = D0;\nconst int ECHO = D1;\nvoid loop() { pulseIn(ECHO, HIGH); digitalWrite(TRIG, 1); }' }],
        fqbn,
        k
      )
      expect(s.baglantilar.map((h) => `${h.bilesenPini}=${h.kartPini}`), fqbn).toEqual(
        expect.arrayContaining(['TRIG=D0', 'ECHO=D1'])
      )
    }
  })

  it('Kart G: buton GPIO 9', async () => {
    const m = kartKimligiMetni((await kartKimligiOku(GERCEK_VERI, 'deneyap:esp32:deneyapkartg'))!)
    expect(m).toMatch(/GPKEY \(=[^)]*\) = GPIO 9/)
  })
})
