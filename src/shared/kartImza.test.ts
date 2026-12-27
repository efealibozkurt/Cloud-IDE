import { describe, expect, it } from 'vitest'
import { imzadanKart, imzaNormallestir } from './kartImza'

describe('kartImza', () => {
  it('ATmega2560 imzasını Mega 2560 olarak tanır', () => {
    expect(imzaNormallestir('0x1e,0x98,0x1')).toBe('1e9801')
    expect(imzadanKart('0x1e,0x98,0x1')).toEqual({
      fqbn: 'arduino:avr:mega',
      ad: 'Arduino Mega 2560',
      mcu: 'ATmega2560'
    })
    expect(imzadanKart('1E 98 01')?.mcu).toBe('ATmega2560')
  })

  it('ATmega1280 imzasını Mega 1280 olarak tanır', () => {
    expect(imzadanKart('0x1e,0x97,0x3')?.ad).toBe('Arduino Mega 1280')
  })

  it('bilinmeyen veya bozuk imzalar için null döner', () => {
    expect(imzadanKart('0x1e,0x95,0x0f')).toBeNull()
    expect(imzadanKart('')).toBeNull()
    expect(imzadanKart('0x1e,0x98')).toBeNull()
    expect(imzaNormallestir('0x1e,0xGG,0x1')).toBeNull()
  })
})
