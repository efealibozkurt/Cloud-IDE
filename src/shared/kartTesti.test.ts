import { describe, it, expect } from 'vitest'
import { kartTestiCoz, kartTestiKodu } from './kartTesti'

describe('kartTestiKodu', () => {
  it('Wi-Fi yalnızca Wi-Fi olan kartlarda denenir', () => {
    expect(kartTestiKodu('deneyap:esp32:deneyapminiv2:PSRAM=disabled')).toContain('#include <WiFi.h>')
    expect(kartTestiKodu('esp8266:esp8266:nodemcuv2')).toContain('#include <ESP8266WiFi.h>')
    expect(kartTestiKodu('arduino:avr:uno')).not.toContain('WiFi')
  })
})

describe('kartTestiCoz', () => {
  it('tamamlanmış turu okur, sonraki yarım tur onu bozmaz', () => {
    const s = kartTestiCoz([
      'rst:0x1',
      '[TEST] BASLA',
      '[TEST] CIP ESP32-S2, 240 MHz',
      '[TEST] LED var',
      '[TEST] ADIM i2c',
      '[TEST] I2C 0x3C',
      '[TEST] I2C_SAYI 1',
      '[TEST] ADIM wifi',
      '[TEST] WIFI_SAYI 1',
      '[TEST] WIFI -61 Ev Agi',
      '[TEST] BITTI',
      '[TEST] BASLA'
    ])
    expect(s).toMatchObject({ bitti: true, led: true, i2c: ['0x3C'], wifi: { sayi: 1, aglar: [{ sinyal: -61, ad: 'Ev Agi' }] } })
  })

  it('yarıda kalan testte takılan adımı bildirir; test çıktısı yoksa null', () => {
    expect(kartTestiCoz(['[TEST] BASLA', '[TEST] ADIM wifi'])).toMatchObject({ bitti: false, adim: 'wifi' })
    expect(kartTestiCoz(['merhaba'])).toBeNull()
  })
})
