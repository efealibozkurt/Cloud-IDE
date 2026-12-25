import { describe, expect, it } from 'vitest'
import { BOOTLOADER_DESENI } from '@shared/seriTeshis'
import { anlamliSatirlar, baudBul, yuklemeHatasiIpucu } from './yukleme'

describe('baudBul', () => {
  it('Serial.begin hızını bulur; yorumdakini yok sayar', () => {
    expect(baudBul('void setup(){ Serial.begin(115200); }')).toBe(115200)
    expect(baudBul('void setup(){ Serial . begin ( 9600 ) ; }')).toBe(9600)
    expect(baudBul('// Serial.begin(9600);\nvoid setup(){ Serial.begin(57600); }')).toBe(57600)
    expect(baudBul('/* Serial.begin(9600); */ void setup(){}')).toBeNull()
  })
  it('ESP32 biçimi (baud, config, rx, tx) ve sabit üzerinden tanım', () => {
    expect(baudBul('Serial.begin(115200, SERIAL_8N1, 3, 1);')).toBe(115200)
    expect(baudBul('#define SERI_HIZ 74880\nvoid setup(){ Serial.begin(SERI_HIZ); }')).toBe(74880)
    expect(baudBul('const long BAUD = 230400;\nvoid setup(){ Serial.begin(BAUD); }')).toBe(230400)
    expect(baudBul('void setup(){ Serial.begin(BILINMEYEN); }')).toBe(115200)
  })
  it('Serial.begin yoksa null (seri çıktı beklenmez)', () => {
    expect(baudBul('void setup(){ pinMode(13, OUTPUT); }')).toBeNull()
  })
})

describe('yuklemeHatasiIpucu', () => {
  it('ESP32 yükleme moduna girmedi → BOOT tuşu', () => {
    expect(yuklemeHatasiIpucu('A fatal error occurred: Failed to connect to ESP32: No serial data received.')).toMatch(/BOOT tuşunu/)
  })
  it('port meşgul / erişim engellendi', () => {
    expect(yuklemeHatasiIpucu("could not open port 'COM7': PermissionError(13, 'Access is denied.', None, 5)")).toMatch(/başka bir program/)
  })
  it('port bulunamadı', () => {
    expect(yuklemeHatasiIpucu("could not open port 'COM9': FileNotFoundError(2, 'The system cannot find the file specified.')")).toMatch(/başka bir program|port bulunamadı/)
    expect(yuklemeHatasiIpucu('Error: port COM9 not found')).toMatch(/port bulunamadı/)
  })
  it('AVR senkron hatası', () => {
    expect(yuklemeHatasiIpucu('avrdude: stk500_recv(): programmer is not responding')).toMatch(/Kart yanıt vermedi/)
  })
  it('bilinmeyen hata için null', () => {
    expect(yuklemeHatasiIpucu('bir şeyler oldu')).toBeNull()
  })
})

describe('anlamliSatirlar', () => {
  it('ESP32 önyükleyici satırlarını ayıklar', () => {
    const r = anlamliSatirlar(['ets Jun  8 2016 00:22:57', 'rst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)', 'load:0x3fff0030,len:1184', 'Merhaba', ''], BOOTLOADER_DESENI)
    expect(r).toEqual(['Merhaba'])
  })
})
