import { describe, it, expect } from 'vitest'
import { derlemeOzellikleri, dosyaSistemiBolumu } from './dosyaSistemi'

describe('dosyaSistemiBolumu', () => {
  it('spiffs/littlefs bölümünün adresini ve boyutunu okur', () => {
    const csv = [
      '# Name,   Type, SubType, Offset,  Size, Flags',
      'nvs,      data, nvs,     0x9000,  0x5000,',
      'app0,     app,  ota_0,   0x10000, 0x140000,',
      'spiffs,   data, spiffs,  0x290000,0x160000,'
    ].join('\n')
    expect(dosyaSistemiBolumu(csv)).toEqual({ ofset: 0x290000, boyut: 0x160000 })
    expect(dosyaSistemiBolumu('fs, data, littlefs, 0x200000, 1M,')).toEqual({ ofset: 0x200000, boyut: 1048576 })
    expect(dosyaSistemiBolumu('app0, app, factory, 0x10000, 3M,')).toBeNull()
  })

  it('derleme özelliklerini ayrıştırır', () => {
    expect(derlemeOzellikleri('build.mcu=esp32s2\r\na.b=c=d\r\nbos')).toEqual({ 'build.mcu': 'esp32s2', 'a.b': 'c=d' })
  })
})
