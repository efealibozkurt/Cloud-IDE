import { describe, expect, it } from 'vitest'
import { UYGULAMA_DEMOLARI } from './demolar'
import { kartSimulasyonuTanimla, zamanliDeseniCikar } from './kartSimulasyonu'

describe('UYGULAMA_DEMOLARI', () => {
  it('Demo_Flasor: STM32F407 polis flaşörü (PD14/PD15) ve 8 adımlı zamanlı desen', () => {
    const demo = UYGULAMA_DEMOLARI.find((d) => d.ad === 'Demo_Flasor')
    expect(demo).toBeDefined()
    expect(demo!.fqbn).toBe('STMicroelectronics:stm32:GenF4')
    expect(demo!.boardOptions?.pnum).toBe('BLACK_F407VG')
    expect(demo!.icerik).toContain('PD14')
    expect(demo!.icerik).toContain('PD15')
    expect(demo!.icerik).toContain('pinMode(PD14, OUTPUT)')
    const tanim = kartSimulasyonuTanimla(demo!.fqbn!)!
    const desen = zamanliDeseniCikar(demo!.icerik, tanim)
    expect(desen).not.toBeNull()
    expect(desen!.adimlar).toHaveLength(8)
    expect(desen!.adimlar[0].gecikmeMs).toBe(120)
    expect(desen!.adimlar[0].yazimlar).toContainEqual({ pin: 'PD14', seviye: 'HIGH' })
    expect(desen!.adimlar[4].yazimlar).toContainEqual({ pin: 'PD15', seviye: 'HIGH' })
  })
})
