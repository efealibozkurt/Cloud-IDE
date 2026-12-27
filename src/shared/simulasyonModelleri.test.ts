import { describe, expect, it } from 'vitest'
import {
  SIMULASYON_MODEL_KATALOGU,
  analogGercekDeger,
  kutuphaneIcinSimulasyonModeli,
  modelDegerMetni,
  modelVarsayilanDegerleri,
  simulasyonModeliBul
} from './simulasyonModelleri'

describe('simulasyonModelleri', () => {
  it('katalog kimlikleri benzersiz ve tüm modeller geçerli bileşen türünde', () => {
    const kimlikler = SIMULASYON_MODEL_KATALOGU.map((m) => m.id)
    expect(new Set(kimlikler).size).toBe(kimlikler.length)
    expect(SIMULASYON_MODEL_KATALOGU.length).toBeGreaterThanOrEqual(13)
    for (const m of SIMULASYON_MODEL_KATALOGU) {
      expect(['analog-sensor', 'dijital-sensor', 'bme280']).toContain(m.bilesenTuru)
      expect(m.ad.length).toBeGreaterThan(0)
      expect(m.pinRolleri.length).toBeGreaterThan(0)
    }
  })

  it('kütüphane adından modele eşleme büyük/küçük harf duyarsız çalışır', () => {
    expect(kutuphaneIcinSimulasyonModeli('Adafruit BME280 Library')?.id).toBe('bme280')
    expect(kutuphaneIcinSimulasyonModeli('  adafruit bme280 library ')?.id).toBe('bme280')
    expect(kutuphaneIcinSimulasyonModeli('Servo')).toBeUndefined()
    expect(kutuphaneIcinSimulasyonModeli('')).toBeUndefined()
  })

  it('BME280 varsayılan değerleri ve pinleri tanımlıdır', () => {
    const bme = simulasyonModeliBul('bme280')!
    expect(bme.kutuphaneler).toContain('Adafruit BME280 Library')
    expect(bme.varsayilanPinler).toEqual({ sda: 'A4', scl: 'A5' })
    expect(modelVarsayilanDegerleri(bme)).toEqual({ sicaklik: 24, nem: 50, basinc: 1013 })
  })

  it('analog model yüzdesini gerçek birime çevirir', () => {
    const ntc = simulasyonModeliBul('ntc-sicaklik')!
    expect(analogGercekDeger(ntc, 0)).toBe(-20)
    expect(analogGercekDeger(ntc, 50)).toBe(40)
    expect(analogGercekDeger(ntc, 100)).toBe(100)
    expect(modelDegerMetni(ntc, 50)).toBe('40.0 °C')
    const gaz = simulasyonModeliBul('mq2-gaz')!
    expect(analogGercekDeger(gaz, 10)).toBe(100)
    expect(modelDegerMetni(gaz, 10)).toBe('100 ppm')
  })

  it('dijital modelin analog aralığı yoktur, pin rolü tek sinyaldir', () => {
    const alev = simulasyonModeliBul('alev-sensoru')!
    expect(alev.davranis).toBe('dijital-sensor')
    expect(alev.analog).toBeUndefined()
    expect(alev.pinRolleri).toHaveLength(1)
  })
})
