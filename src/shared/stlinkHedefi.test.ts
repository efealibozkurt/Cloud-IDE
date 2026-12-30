import { describe, expect, it } from 'vitest'
import { chipIdBilgisi, stlinkCiktiCoz, stlinkHedefMetni } from './stlinkHedefi'

const GERCEK_CIKTI = `Found 1 stlink programmers
  version:    V2J36
  serial:     57FF71064967485658231087
  flash:      1048576 (pagesize: 16384)
  sram:       196608
  chipid:     0x413
  dev-type:   STM32F4x5_F4x7
`

describe('stlinkHedefi', () => {
  it('gerçek st-info çıktısından STM32F405/407 (Cortex-M4F) hedefini okur', () => {
    const hedef = stlinkCiktiCoz(GERCEK_CIKTI)
    expect(hedef).not.toBeNull()
    expect(hedef).toMatchObject({
      chipId: '0x413',
      devType: 'STM32F4x5_F4x7',
      aile: 'STM32F405/407/415/417',
      cekirdek: 'Cortex-M4F',
      flashKb: 1024,
      sramKb: 192,
      stlinkSurumu: 'V2J36'
    })
    expect(stlinkHedefMetni(hedef!)).toBe(
      'STM32F405/407/415/417 (0x413) · Cortex-M4F · 1024 KB Flash · 192 KB SRAM'
    )
  })

  it('hedef MCU yoksa (chipid satırı yoksa) null döner', () => {
    const cikti = `Found 1 stlink programmers
  version:    V2J36
  serial:     57FF71064967485658231087
`
    expect(stlinkCiktiCoz(cikti)).toBeNull()
    expect(stlinkCiktiCoz('stlink: open failed')).toBeNull()
  })

  it('bilinmeyen chipid’de dev-type’ı aile olarak kullanır, çekirdeği boş bırakır', () => {
    const cikti = `Found 1 stlink programmers
  flash:      262144
  sram:       65536
  chipid:     0x999
  dev-type:   STM32XYZ
`
    const hedef = stlinkCiktiCoz(cikti)!
    expect(hedef.aile).toBe('STM32XYZ')
    expect(hedef.cekirdek).toBeNull()
    expect(hedef.flashKb).toBe(256)
    expect(hedef.sramKb).toBe(64)
    expect(stlinkHedefMetni(hedef)).toBe('STM32XYZ (0x999) · 256 KB Flash · 64 KB SRAM')
  })

  it('chip ID tablosu yaygın STM32 ailelerini doğru çekirdeğe eşler', () => {
    expect(chipIdBilgisi('0x410')?.cekirdek).toBe('Cortex-M3')
    expect(chipIdBilgisi('413')?.mcu).toBe('STM32F405/407/415/417')
    expect(chipIdBilgisi('0X449')?.cekirdek).toBe('Cortex-M7')
    expect(chipIdBilgisi('0x440')?.cekirdek).toBe('Cortex-M0')
    expect(chipIdBilgisi('0x460')?.cekirdek).toBe('Cortex-M0+')
    expect(chipIdBilgisi('0x482')?.cekirdek).toBe('Cortex-M33')
    expect(chipIdBilgisi('0x999')).toBeNull()
  })
})
