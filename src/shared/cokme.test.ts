import { describe, it, expect } from 'vitest'
import { addr2lineCiktisi, cokmeAdresleri, derlemeAraclari } from './cokme'

describe('cokmeAdresleri', () => {
  it('ESP32 backtrace ve PC satırını okur', () => {
    expect(
      cokmeAdresleri([
        "Guru Meditation Error: Core  1 panic'ed (StoreProhibited). Exception was unhandled.",
        'PC      : 0x400d15a2  PS      : 0x00060030  A0      : 0x800d15c4',
        'Backtrace:0x400d159f:0x3ffb1f40 0x400d15c1:0x3ffb1f60 0x400d2a11:0x3ffb1f80'
      ])
    ).toEqual(['0x400d15a2', '0x400d159f', '0x400d15c1', '0x400d2a11'])
  })

  it('C3 ve ESP8266 biçimlerini okur; sağlam çıktıda boş döner', () => {
    expect(cokmeAdresleri(['MEPC    : 0x42000a1c  RA      : 0x42000a40  SP : 0x3fc9'])).toEqual(['0x42000a1c', '0x42000a40'])
    expect(
      cokmeAdresleri(['epc1=0x40201058 epc2=0x00000000', '>>>stack>>>', '3fffffc0:  3fff0000 40201070 3ffee000 40100abc', '<<<stack<<<'])
    ).toEqual(['0x40201058', '0x40201070'])
    expect(cokmeAdresleri(['WiFi baglandi', 'adres 0x400d1234'])).toEqual([])
  })
})

describe('addr2lineCiktisi', () => {
  it('kareleri ve satır içine alınmış çağrıları okur, bilinmeyenleri atlar', () => {
    const k = addr2lineCiktisi(
      [
        '0x400d159f: cok() at C:\\proje\\a\\a.ino:2',
        ' (inlined by) setup() at C:\\proje\\a\\a.ino:3 (discriminator 1)',
        '0x40081234: ?? at ??:0'
      ].join('\n')
    )
    expect(k).toEqual([
      { adres: '0x400d159f', islev: 'cok()', dosya: 'C:\\proje\\a\\a.ino', satir: 2 },
      { adres: '0x400d159f', islev: 'setup()', dosya: 'C:\\proje\\a\\a.ino', satir: 3 }
    ])
  })
})

describe('derlemeAraclari', () => {
  it('ayrıntılı günlükten elf ve addr2line yolunu çıkarır', () => {
    const log = [
      '"C:\\\\tools\\\\bin/xtensa-esp32s2-elf-g++" "-Wl,--Map=x" -o "C:\\\\cache\\\\AB/a.ino.elf"',
      'son'
    ].join('\n')
    expect(derlemeAraclari(log)).toEqual({ elf: 'C:\\cache\\AB/a.ino.elf', addr2line: 'C:\\tools\\bin/xtensa-esp32s2-elf-addr2line' })
    expect(derlemeAraclari('/opt/bin/xtensa-lx106-elf-g++ -o /tmp/s/a.ino.elf x.o')).toEqual({
      elf: '/tmp/s/a.ino.elf',
      addr2line: '/opt/bin/xtensa-lx106-elf-addr2line'
    })
    expect(derlemeAraclari('avr-gcc only')).toBeNull()
  })
})
