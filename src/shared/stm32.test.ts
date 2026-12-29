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
