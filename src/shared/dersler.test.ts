import { describe, expect, it } from 'vitest'
import { blokDosyasiOku } from './bloktanKod'
import { DERSLER, dersKarti, dersKontrol, type DersKarti } from './dersler'
import { pinleriDenetle } from './pinCheck'
import { turkceMi } from './turkceKod'

const KARTLAR: DersKarti[] = ['uno', 'deneyapmini', 'deneyapkart', 'deneyapv2', 'deneyapg', 'esp32', 'esp32yeni', 'esp8266']

describe('hazır dersler', () => {
  it('kimlikler ve proje adları benzersiz, proje adları geçerli', () => {
    expect(new Set(DERSLER.map((d) => d.id)).size).toBe(DERSLER.length)
    expect(new Set(DERSLER.map((d) => d.projeAdi)).size).toBe(DERSLER.length)
    for (const d of DERSLER) expect(d.projeAdi).toMatch(/^[A-Za-z0-9_]{1,60}$/)
  })

  describe.each(KARTLAR)('%s', (kart) => {
    it.each(DERSLER.map((d) => [d.id, d] as const))('%s: çözüm bütün adımları geçer, başlangıç geçmez', (_id, ders) => {
      const icerik = ders.icerik(kart)
      const cozum = dersKontrol(icerik, icerik.cozum)
      const baslangic = dersKontrol(icerik, icerik.baslangic)
      expect(cozum.filter((s) => s === false)).toEqual([])
      expect(cozum.some((s) => s === true)).toBe(true)
      expect(baslangic.filter((s) => s === true)).toEqual([])
      expect(turkceMi(icerik.baslangic)).toBe(true)
      expect(turkceMi(icerik.cozum)).toBe(true)
    })
  })

  it('blok derslerinin dosyaları blok editöründe açılır', () => {
    for (const d of DERSLER.slice(0, -1)) {
      const dosya = blokDosyasiOku(d.icerik('uno').baslangic)
      expect(dosya?.elleDegismis).toBe(false)
    }
  })

  it('Uno bağlantıları pin denetiminden hatasız geçer', () => {
    for (const d of DERSLER) {
      const sorunlar = pinleriDenetle([{ dosya: 'ders.ino', icerik: d.icerik('uno').cozum }], 'arduino:avr:uno')
      expect(sorunlar, d.id).toEqual([])
    }
  })

  it('karta göre pin takımını seçer', () => {
    expect(dersKarti(null)).toBe('uno')
    expect(dersKarti('arduino:avr:nano')).toBe('uno')
    expect(dersKarti('deneyap:esp32:deneyapminiv2')).toBe('deneyapmini')
    expect(dersKarti('deneyap:esp32:deneyapmini')).toBe('deneyapmini')
    expect(dersKarti('deneyap:esp32:deneyapkart')).toBe('deneyapkart')
    expect(dersKarti('deneyap:esp32:deneyapkart1A')).toBe('deneyapkart')
    expect(dersKarti('deneyap:esp32:deneyapkartv2')).toBe('deneyapv2')
    expect(dersKarti('deneyap:esp32:deneyapkart1Av3')).toBe('deneyapv2')
    expect(dersKarti('deneyap:esp32:deneyapkartg:CDCOnBoot=cdc')).toBe('deneyapg')
    expect(dersKarti('esp32:esp32:esp32')).toBe('esp32')
    expect(dersKarti('esp32:esp32:esp32s3:CDCOnBoot=cdc')).toBe('esp32yeni')
    expect(dersKarti('esp8266:esp8266:nodemcuv2')).toBe('esp8266')
  })
})
