import { describe, expect, it } from 'vitest'
import {
  MODUL_KATALOGU,
  modulBaglantiGirdileri,
  modulKoduBirlestir,
  onerilenPinler
} from './modulKatalogu'

describe('modulKatalogu', () => {
  it('en az 10 yaygın modül içerir', () => {
    expect(MODUL_KATALOGU.length).toBeGreaterThanOrEqual(10)
  })

  it('ESP32 için flash/salt-giriş ve meşgul pinlerden kaçınır', () => {
    const dht = MODUL_KATALOGU.find((m) => m.id === 'dht22')!
    const pinler = onerilenPinler(dht, 'esp32:esp32:esp32', [4, 13, 14])
    const secilen = Number(pinler.DATA)
    expect(secilen).toBeGreaterThanOrEqual(0)
    expect([6, 7, 8, 9, 10, 11]).not.toContain(secilen)
    expect([34, 35, 36, 39]).not.toContain(secilen)
    expect([4, 13, 14]).not.toContain(secilen)
  })

  it('I2C ekran için kartın varsayılan SDA/SCL pinlerini seçer', () => {
    const oled = MODUL_KATALOGU.find((m) => m.id === 'oled-ssd1306')!
    expect(onerilenPinler(oled, 'arduino:avr:uno', [])).toEqual({ SDA: 'A4', SCL: 'A5' })
    expect(onerilenPinler(oled, 'esp32:esp32:esp32', [])).toEqual({ SDA: '21', SCL: '22' })
  })

  it('kodu bozmadan include, define ve setup() içine ekleme yapar', () => {
    const servo = MODUL_KATALOGU.find((m) => m.id === 'servo-sg90')!
    const orijinal = 'void setup() {\n  Serial.begin(115200);\n}\nvoid loop() {}\n'
    const sonuc = modulKoduBirlestir(orijinal, servo, { PWM: '9' })
    expect(sonuc).toContain('#include <Servo.h>')
    expect(sonuc).toContain('#define SERVO_SG90_PWM_PIN 9')
    expect(sonuc).toContain('servoMotor.attach(SERVO_SG90_PWM_PIN);')
    expect(sonuc).toContain('Serial.begin(115200);')
  })

  it('BAGLANTI.json çıktısına güç ve sinyal hatlarını ekler', () => {
    const dht = MODUL_KATALOGU.find((m) => m.id === 'dht22')!
    const kilavuz = modulBaglantiGirdileri(dht, { DATA: '4' }, null, 'Arduino Uno', 'arduino:avr:uno')
    expect(kilavuz.bilesenler.map((b) => b.ad)).toContain(dht.ad)
    expect(kilavuz.baglantilar.some((h) => h.bilesenPini === 'DATA' && h.kartPini === '4')).toBe(true)
    expect(kilavuz.baglantilar.some((h) => h.bilesenPini === 'GND')).toBe(true)
  })
})
