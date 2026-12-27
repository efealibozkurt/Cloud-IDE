import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import { UNO_PIN_ESLESMESI, UnoSimulator } from './UnoSimulator'

const BLINK_HEX = readFileSync(new URL('./__fixtures__/blink.uno.hex', import.meta.url), 'utf8')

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
})
