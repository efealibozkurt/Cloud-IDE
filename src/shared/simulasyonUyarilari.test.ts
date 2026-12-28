import { describe, expect, it } from 'vitest'
import { desteklenmeyenOzellikler } from './simulasyonUyarilari'

describe('desteklenmeyenOzellikler', () => {
  it('desteklenen kütüphaneler ve analogRead/EEPROM/Wire için uyarı vermez', () => {
    const kod = `
      #include <Wire.h>
      #include <EEPROM.h>
      #include <Servo.h>
      #include <LiquidCrystal.h>
      void setup() { Serial.begin(9600); Wire.begin(); EEPROM.read(0); }
      void loop() { int x = analogRead(A0); tone(8, 440); pulseIn(9, HIGH); }
    `
    expect(desteklenmeyenOzellikler(kod)).toEqual([])
  })

  it('SPI, SoftwareSerial, OLED, DHT ve OneWire gibi desteklenmeyenleri yakalar', () => {
    const kod = `
      #include <SPI.h>
      #include <SoftwareSerial.h>
      #include <Adafruit_SSD1306.h>
      #include <DHT.h>
      #include <OneWire.h>
      SoftwareSerial gps(4, 3);
    `
    expect(desteklenmeyenOzellikler(kod)).toEqual([
      'SPI (SPI.h)',
      'SoftwareSerial',
      'OLED / grafik ekran',
      'DHT sensörü',
      'OneWire / DS18B20'
    ])
  })

  it('yorum içindeki include satırlarını uyarı saymaz, boş kodda boş liste döner', () => {
    expect(desteklenmeyenOzellikler('// #include <SPI.h>\n/* #include <DHT.h> */\n')).toEqual([])
    expect(desteklenmeyenOzellikler('')).toEqual([])
  })
})
