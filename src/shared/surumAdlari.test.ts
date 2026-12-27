import { describe, expect, it } from 'vitest'
import { SURUM_ADLARI, sonrakiSurumAdi, surumAdiBul } from './surumAdlari'

describe('sürüm kod adları', () => {
  it('1.x sürümleri ve eski 0.x sürümleri Stratus', () => {
    expect(surumAdiBul('0.1.9').ad).toBe('Stratus')
    expect(surumAdiBul('1.9.1').ad).toBe('Stratus')
    expect(surumAdiBul('v1.10.0').ad).toBe('Stratus')
  })

  it('bulut yalnızca büyük sürümle değişir', () => {
    expect(surumAdiBul('2.0.0').ad).toBe('Cumulus')
    expect(surumAdiBul('3.0.7').ad).toBe('Altostratus')
    expect(surumAdiBul('4.2.0').ad).toBe('Nimbostratus')
    expect(surumAdiBul('5.0.0').ad).toBe('Cumulonimbus')
  })

  it('5 ve sonrası son kod adında kalır, tanınmayan metin Stratus olur', () => {
    expect(surumAdiBul('7.2.1').ad).toBe('Cumulonimbus')
    expect(surumAdiBul('belirsiz').ad).toBe('Stratus')
  })

  it('sıradaki bulutu verir, sonuncuda null döner', () => {
    expect(sonrakiSurumAdi('1.9.1')?.ad).toBe('Cumulus')
    expect(sonrakiSurumAdi('5.0.0')).toBeNull()
  })

  it('başlangıç sürümleri artan sırada', () => {
    for (let i = 1; i < SURUM_ADLARI.length; i++) {
      expect(SURUM_ADLARI[i - 1].baslangic).toBeLessThan(SURUM_ADLARI[i].baslangic)
    }
  })
})
