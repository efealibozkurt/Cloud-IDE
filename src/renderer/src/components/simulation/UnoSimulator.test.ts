import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import { UNO_PIN_ESLESMESI, UnoSimulator } from './UnoSimulator'

const hexDosyasi = (ad: string): string =>
  readFileSync(new URL(`./__fixtures__/${ad}.uno.hex`, import.meta.url), 'utf8')

const BLINK_HEX = hexDosyasi('blink')
const SERIAL_HEX = hexDosyasi('serial')
const ANALOG_HEX = hexDosyasi('analog')
const SERVO_HEX = hexDosyasi('servo')
const BUZZER_HEX = hexDosyasi('buzzer')
const HCSR04_HEX = hexDosyasi('hcsr04')
const LCD_HEX = hexDosyasi('lcd')
const BME280_HEX = hexDosyasi('bme280')
const BMP280_HEX = hexDosyasi('bmp280')
const MPU6050_HEX = hexDosyasi('mpu6050')
const HMC5883L_HEX = hexDosyasi('hmc5883l')
const QMC5883L_HEX = hexDosyasi('qmc5883l')
const GPS_HEX = hexDosyasi('gps')
const EEPROM_HEX = hexDosyasi('eeprom')
const WIRE_HEX = hexDosyasi('wire-tarama')

// blink.uno.hex kaynağı: D2 INPUT_PULLUP buton, D13 çıkış; buton basılıysa D13 yanar.
describe('UnoSimulator', () => {
  it('pin eşlemesi D0-D13 ve A0-A5 için tamdır', () => {
    expect(Object.keys(UNO_PIN_ESLESMESI)).toHaveLength(20)
    expect(UNO_PIN_ESLESMESI.D13).toEqual({ port: 'B', bit: 5 })
    expect(UNO_PIN_ESLESMESI.D2).toEqual({ port: 'D', bit: 2 })
    expect(UNO_PIN_ESLESMESI.A5).toEqual({ port: 'C', bit: 5 })
  })

  it('derlenmiş kodu çalıştırır: buton basılı değilken D13 düşük, basılınca yüksek olur', () => {
    const sim = new UnoSimulator(BLINK_HEX)
    sim.setPinLevels({ D2: true })
    sim.runFor(160000) // ~10 ms
    expect(sim.cevrimSayisi).toBeGreaterThan(0)
    // Pin çıkış yapılandırması oturana kadar birkaç ms daha çalıştır
    sim.runFor(160000)
    expect(sim.pinDurumu('D2').giris).toBe(true)
    expect(sim.pinDurumu('D13').cikis).toBe(true)
    expect(sim.pinDurumu('D13').yuksek).toBe(false)

    sim.setPinLevels({ D2: false })
    sim.runFor(320000) // 20 ms: delay(10) döngüsü yeni seviyeyi okusun
    expect(sim.pinDurumu('D13').yuksek).toBe(true)

    sim.setPinLevels({ D2: true })
    sim.runFor(320000)
    expect(sim.pinDurumu('D13').yuksek).toBe(false)
  })

  it('blink kodunda seri TX yoktur', () => {
    // blink.uno.hex içinde Serial yazımı yoktur; sayaç 0 kalır
    const sim = new UnoSimulator(BLINK_HEX)
    sim.runFor(160000)
    expect(sim.txSayisi).toBe(0)
  })

  it('Serial (9600) çıktı verir ve RX ile gelen baytı işler', () => {
    const sim = new UnoSimulator(SERIAL_HEX)
    sim.runFor(1_600_000) // ~100 ms
    expect(sim.baudHizi()).toBe(9600)
    expect(sim.txAl()).toContain('HAZIR')

    sim.serialGonder('A')
    sim.runFor(1_600_000)
    expect(sim.txAl()).toContain('GELEN:A')
    expect(sim.rxSayisi).toBe(1)
  })

  it('analogRead(A0): ADC kanalına uygulanan voltajı 10 bit olarak okur', () => {
    const sim = new UnoSimulator(ANALOG_HEX)
    sim.cevreAyarla({ analoglar: [{ kanal: 0, voltaj: 2.5 }] })
    sim.runFor(1_600_000)
    const ilk = Number(sim.txAl().trim().split(/\s+/).pop())
    expect(ilk).toBeGreaterThanOrEqual(510)
    expect(ilk).toBeLessThanOrEqual(513)

    // 5 V tam ölçek; loop'taki delay(100) geçilene kadar çalıştır
    sim.cevreAyarla({ analoglar: [{ kanal: 0, voltaj: 5 }] })
    sim.runFor(3_200_000)
    const satirlar = sim.txAl().trim().split(/\s+/).map(Number).filter((x) => !Number.isNaN(x))
    expect(satirlar[satirlar.length - 1]).toBeGreaterThanOrEqual(1022)
  })

  it('Servo kütüphanesi: attach(9) + write(90) sonrası D9 nabzı ~90 derece ölçülür', () => {
    const sim = new UnoSimulator(SERVO_HEX)
    sim.runFor(2_400_000) // ~150 ms
    const aci = sim.servoAcisi('D9')
    expect(aci).not.toBeNull()
    expect(aci!).toBeGreaterThanOrEqual(85)
    expect(aci!).toBeLessThanOrEqual(95)
  })

  it('tone(8, 440): buzzer çalıyor ve ölçülen frekans ~440 Hz', () => {
    const sim = new UnoSimulator(BUZZER_HEX)
    sim.runFor(1_600_000)
    const durum = sim.buzzerDurumu('D8')
    expect(durum.caliyor).toBe(true)
    expect(durum.frekans).toBeGreaterThanOrEqual(410)
    expect(durum.frekans).toBeLessThanOrEqual(470)
  })

  it('HC-SR04 + pulseIn: 100 cm mesafede ~100 cm okunur', () => {
    const sim = new UnoSimulator(HCSR04_HEX)
    sim.cevreAyarla({ hcsr04ler: [{ id: 'h1', trigPin: 'D9', echoPin: 'D10', mesafeCm: 100 }] })
    sim.runFor(2_400_000) // ~150 ms
    const sayilar = sim
      .txAl()
      .trim()
      .split(/\s+/)
      .map(Number)
      .filter((x) => !Number.isNaN(x))
    expect(sayilar.length).toBeGreaterThan(0)
    const okunan = sayilar[sayilar.length - 1]
    expect(okunan).toBeGreaterThanOrEqual(98)
    expect(okunan).toBeLessThanOrEqual(102)
  })

  it('BME280 I2C modeli: Adafruit kütüphanesi sıcaklık/nem/basınç okur', () => {
    const sim = new UnoSimulator(BME280_HEX)
    sim.cevreAyarla({ bme280ler: [{ id: 'b1', sicaklik: 25, nem: 60, basinc: 1008 }] })
    sim.runFor(9_000_000) // setup + birkaç ölçüm (~560 ms)
    const metin = sim.txAl()
    expect(metin).toContain('OK')
    const satirlar = metin.split(/\r?\n/).filter((x) => /^-?\d+[.,]\d+,-?\d+[.,]\d+,-?\d+[.,]\d+$/.test(x.trim()))
    expect(satirlar.length).toBeGreaterThan(0)
    const [sicaklik, nem, basinc] = satirlar[satirlar.length - 1].split(',').map((x) => Number(x.replace(',', '.')))
    expect(sicaklik).toBeCloseTo(25, 0)
    expect(nem).toBeCloseTo(60, 0)
    expect(basinc).toBeCloseTo(1008, 0)
  })

  it('BMP280 I2C modeli: Adafruit kütüphanesi sıcaklık ve basınç okur', () => {
    const sim = new UnoSimulator(BMP280_HEX)
    sim.cevreAyarla({ bmp280ler: [{ id: 'bmp', sicaklik: 25, basinc: 1008 }] })
    sim.runFor(9_000_000)
    const metin = sim.txAl()
    expect(metin).toContain('OK')
    const satirlar = metin.split(/\r?\n/).filter((x) => /^-?\d+[.,]\d+,-?\d+[.,]\d+$/.test(x.trim()))
    expect(satirlar.length).toBeGreaterThan(0)
    const [sicaklik, basinc] = satirlar[satirlar.length - 1].split(',').map((x) => Number(x.replace(',', '.')))
    expect(sicaklik).toBeCloseTo(25, 0)
    expect(basinc).toBeCloseTo(1008, 0)
  })

  it('MPU6050 I2C modeli: ivme değerleri m/s² olarak okunur', () => {
    const sim = new UnoSimulator(MPU6050_HEX)
    sim.cevreAyarla({ mpu6050ler: [{ id: 'mpu', ivmeX: 0.1, ivmeY: 0.2, ivmeZ: 0.95 }] })
    sim.runFor(12_000_000) // reset/init gecikmeleri + birkaç ölçüm
    const metin = sim.txAl()
    expect(metin).toContain('OK')
    const satirlar = metin.split(/\r?\n/).filter((x) => /^-?\d+[.,]\d+,-?\d+[.,]\d+,-?\d+[.,]\d+$/.test(x.trim()))
    expect(satirlar.length).toBeGreaterThan(0)
    const [x, y, z] = satirlar[satirlar.length - 1].split(',').map((v) => Number(v.replace(',', '.')))
    expect(x).toBeCloseTo(0.98, 1)
    expect(y).toBeCloseTo(1.96, 1)
    expect(z).toBeCloseTo(9.32, 1)
  })

  it('HMC5883L I2C pusula: manyetik alan µT olarak okunur', () => {
    const sim = new UnoSimulator(HMC5883L_HEX)
    sim.cevreAyarla({ hmc5883ler: [{ id: 'hmc', manyetikX: 30, manyetikY: 10, manyetikZ: -40 }] })
    sim.runFor(6_000_000)
    const metin = sim.txAl()
    expect(metin).toContain('OK')
    const satirlar = metin.split(/\r?\n/).filter((x) => /^-?\d+[.,]\d+,-?\d+[.,]\d+,-?\d+[.,]\d+$/.test(x.trim()))
    expect(satirlar.length).toBeGreaterThan(0)
    const [x, y, z] = satirlar[satirlar.length - 1].split(',').map((v) => Number(v.replace(',', '.')))
    expect(x).toBeCloseTo(30, 0)
    expect(y).toBeCloseTo(10, 0)
    expect(z).toBeCloseTo(-40, 0)
  })

  it('QMC5883L I2C pusula: ham X/Y/Z değerleri kütüphaneye doğru sırada gider', () => {
    const sim = new UnoSimulator(QMC5883L_HEX)
    sim.cevreAyarla({ qmc5883ler: [{ id: 'qmc', manyetikX: 30, manyetikY: 10, manyetikZ: -40 }] })
    sim.runFor(6_000_000)
    const metin = sim.txAl()
    expect(metin).toContain('OK')
    const satirlar = metin
      .split(/\r?\n/)
      .filter((x) => /^-?\d+,-?\d+,-?\d+$/.test(x.trim()))
    expect(satirlar.length).toBeGreaterThan(0)
    const [x, y, z] = satirlar[satirlar.length - 1].split(',').map(Number)
    expect(x).toBeCloseTo(900, 0)
    expect(y).toBeCloseTo(300, 0)
    expect(z).toBeCloseTo(-1200, 0)
  })

  it('GPS NEO-6M (Serial) modeli: NMEA cümleleri TinyGPS++ ile çözülür', () => {
    const sim = new UnoSimulator(GPS_HEX)
    sim.cevreAyarla({ gpsler: [{ id: 'gps', enlem: 41.01, boylam: 29.01, hizKmS: 10 }] })
    sim.runFor(40_000_000) // ~2.5 s: birkaç NMEA çifti
    const metin = sim.txAl()
    const satirlar = metin
      .split(/\r?\n/)
      .filter((x) => x.startsWith('KONUM,'))
    expect(satirlar.length).toBeGreaterThan(0)
    const [enlem, boylam, hiz] = satirlar[satirlar.length - 1].replace('KONUM,', '').split(',').map(Number)
    expect(enlem).toBeCloseTo(41.01, 1)
    expect(boylam).toBeCloseTo(29.01, 1)
    expect(hiz).toBeCloseTo(10, 0)
  })

  it('EEPROM kütüphanesi donmadan okur/yazar', () => {
    const sim = new UnoSimulator(EEPROM_HEX)
    sim.runFor(6_000_000)
    const metin = sim.txAl()
    expect(metin).toContain('ONCE:255')
    expect(metin).toContain('SONRA:42')
    expect(metin).toContain('IKI:123')
  })

  it('Wire (I2C) taraması aygıt yokken donmaz, BME280 varken 0x76 adresini bulur', () => {
    const bos = new UnoSimulator(WIRE_HEX)
    bos.runFor(6_000_000)
    const bosMetin = bos.txAl()
    expect(bosMetin).toContain('TARAMA_BITTI:0')

    const dolu = new UnoSimulator(WIRE_HEX)
    dolu.cevreAyarla({ bme280ler: [{ id: 'b', sicaklik: 25, nem: 50, basinc: 1013 }] })
    dolu.runFor(6_000_000)
    const doluMetin = dolu.txAl()
    expect(doluMetin).toContain('BULUNDU:118')
    expect(doluMetin).toContain('BULUNDU:119')
    expect(doluMetin).toContain('TARAMA_BITTI:2')
  })

  it('LiquidCrystal 16x2: iki satıra yazılan metin LCD tamponunda görünür', () => {
    const sim = new UnoSimulator(LCD_HEX)
    sim.cevreAyarla({
      lcdler: [{ id: 'lcd1', pinler: { rs: 'D12', e: 'D11', d4: 'D5', d5: 'D4', d6: 'D3', d7: 'D2' } }]
    })
    sim.runFor(1_600_000)
    const lcd = sim.lcdMetni('lcd1')
    expect(lcd).not.toBeNull()
    expect(lcd!.ekranAcik).toBe(true)
    expect(lcd!.satirlar[0].trimEnd()).toBe('Merhaba')
    expect(lcd!.satirlar[1].trimEnd()).toBe('Dunya 123')
  })
})

describe('blok izi', () => {
  // ldi r16,5 · out GPIOR0,r16 · ldi r16,9 · out GPIOR0,r16 · rjmp başa
  const komutlar = [0xe005, 0xbb0e, 0xe009, 0xbb0e, 0xcffb]
  const baytlar = komutlar.flatMap((k) => [k & 0xff, k >> 8])
  const kayit = [baytlar.length, 0, 0, 0, ...baytlar]
  const saglama = (256 - (kayit.reduce((a, b) => a + b, 0) % 256)) % 256
  const hex = `:${[...kayit, saglama].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()}\n:00000001FF\n`

  it('GPIOR0 yazımlarını sırayla bildirir ve istenirse o komutta durur', () => {
    const sim = new UnoSimulator(hex)
    const gorulen: number[] = []
    sim.blokDinle((no) => {
      gorulen.push(no)
      return true
    })
    expect(sim.runFor(16000)).toBe(true)
    expect(gorulen).toEqual([5])
    const durdugu = sim.cevrimSayisi
    expect(durdugu).toBeLessThan(10)
    expect(sim.runFor(16000)).toBe(true)
    expect(gorulen).toEqual([5, 9])
  })

  it('durdurmayan dinleyicide istenen süre kadar çalışır', () => {
    const sim = new UnoSimulator(hex)
    let sayi = 0
    sim.blokDinle(() => {
      sayi++
      return false
    })
    expect(sim.runFor(1000)).toBe(false)
    expect(sim.cevrimSayisi).toBeGreaterThanOrEqual(1000)
    expect(sayi).toBeGreaterThan(100)
  })
})
