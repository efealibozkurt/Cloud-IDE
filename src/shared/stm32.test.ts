import { describe, expect, it } from 'vitest'
import { STM32F407_PNUM, STM32_GENF4_FQBN, stm32F407Mi, stm32Mi } from './stm32'

describe('stm32 sabitleri', () => {
  it('GenF4 FQBN ve STM32F407 pnum değerleri tanımlıdır', () => {
    expect(STM32_GENF4_FQBN).toBe('STMicroelectronics:stm32:GenF4')
    expect(STM32F407_PNUM).toBe('BLACK_F407VG')
  })

  it('stm32Mi tüm STM32 FQBN’lerini, stm32F407Mi yalnız F407/GenF4 kartlarını tanır', () => {
    expect(stm32Mi('STMicroelectronics:stm32:GenF4:pnum=BLACK_F407VG')).toBe(true)
    expect(stm32Mi('STMicroelectronics:stm32:DiscoF407VG')).toBe(true)
    expect(stm32Mi('arduino:avr:mega')).toBe(false)
    expect(stm32F407Mi('STMicroelectronics:stm32:GenF4')).toBe(true)
    expect(stm32F407Mi('STMicroelectronics:stm32:DiscoF407VG')).toBe(true)
    expect(stm32F407Mi('STMicroelectronics:stm32:GenF1')).toBe(false)
    expect(stm32F407Mi(null)).toBe(false)
  })
})

describe('STM32 profilleri', () => {
  it('chipid ve FQBN/pnum eşlemeleri diğer aileleri de tanır', async () => {
    const m = await import('./stm32')
    expect(m.stm32ProfilChipId('0x413')?.pnum).toBe('BLACK_F407VG')
    expect(m.stm32ProfilChipId('0x410')?.pnum).toBe('BLUEPILL_F103C8')
    expect(m.stm32ProfilChipId('0x423')?.pnum).toBe('BLACKPILL_F401CC')
    expect(m.stm32ProfilChipId('0x431')?.pnum).toBe('BLACKPILL_F411CE')
    expect(m.stm32ProfilFqbn('STMicroelectronics:stm32:GenF1:pnum=BLUEPILL_F103C8')?.id).toBe('stm32f103')
    expect(m.stm32ProfilFqbn('STMicroelectronics:stm32:GenF4:pnum=BLACKPILL_F411CE')?.flashKb).toBe(512)
    expect(m.stm32ProfilFqbn('STMicroelectronics:stm32:GenF4')?.id).toBe('stm32f407')
    expect(m.stm32ProfilChipId('0x499')).toBeNull()
  })

  it('görsel simülasyon kartı yalnız STM32F407 için; F103/BlackPill için tanım null', async () => {
    const { kartSimulasyonuTanimla } = await import('./kartSimulasyonu')
    expect(kartSimulasyonuTanimla('STMicroelectronics:stm32:GenF4:pnum=BLACK_F407VG')).not.toBeNull()
    expect(kartSimulasyonuTanimla('STMicroelectronics:stm32:GenF4:pnum=BLACKPILL_F411CE')).toBeNull()
    expect(kartSimulasyonuTanimla('STMicroelectronics:stm32:GenF1:pnum=BLUEPILL_F103C8')).toBeNull()
  })
})
