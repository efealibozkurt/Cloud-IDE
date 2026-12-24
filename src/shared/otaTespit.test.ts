import { describe, expect, it } from 'vitest'
import {
  arduinoOtaKoduEkle,
  firmwareBinSec,
  otaHazirlikDenetle,
  otaHedefDogrula,
  ozelIpv4Mu,
  varsayilanOtaPortu
} from './otaTespit'

describe('otaTespit', () => {
  it('yalnızca özel ağ ve .local adreslerine izin verir', () => {
    expect(ozelIpv4Mu('192.168.1.42')).toBe(true)
    expect(ozelIpv4Mu('10.0.0.5')).toBe(true)
    expect(ozelIpv4Mu('172.16.10.2')).toBe(true)
    expect(ozelIpv4Mu('169.254.1.1')).toBe(true)
    expect(ozelIpv4Mu('8.8.8.8')).toBe(false)
    expect(ozelIpv4Mu('172.32.0.1')).toBe(false)
    expect(ozelIpv4Mu('127.0.0.1')).toBe(false)
    expect(ozelIpv4Mu('127.0.0.1', true)).toBe(true)

    expect(otaHedefDogrula('192.168.1.12').ok).toBe(true)
    expect(otaHedefDogrula('deneyap-sera.local').ok).toBe(true)
    expect(otaHedefDogrula('http://192.168.1.50/update').ok).toBe(true)
    expect(otaHedefDogrula('example.com').ok).toBe(false)
    expect(otaHedefDogrula('8.8.8.8').ok).toBe(false)
  })

  it('derleme çıktısından yardımcı .bin dosyalarını eleyip ana firmware imajını seçer', () => {
    const dosyalar = [
      '/tmp/build/AkilliSera.ino.bootloader.bin',
      '/tmp/build/AkilliSera.ino.partitions.bin',
      '/tmp/build/AkilliSera.ino.merged.bin',
      '/tmp/build/AkilliSera.ino.bin',
      '/tmp/build/littlefs.bin'
    ]
    expect(firmwareBinSec(dosyalar, 'AkilliSera', 'firmware')).toBe('/tmp/build/AkilliSera.ino.bin')
    expect(firmwareBinSec(dosyalar, 'AkilliSera', 'filesystem')).toBe('/tmp/build/littlefs.bin')
  })

  it('ArduinoOTA ve ElegantOTA hazırlığını doğru tespit eder', () => {
    const eksik = otaHazirlikDenetle([
      { dosya: 'a.ino', icerik: '#include <WiFi.h>\n#include <ArduinoOTA.h>\nvoid setup(){WiFi.begin();ArduinoOTA.begin();}\nvoid loop(){}' }
    ])
    expect(eksik.hazir).toBe(false)
    expect(eksik.onerilenProtokol).toBe('arduino-ota')
    expect(eksik.eksikler.some((e) => e.includes('ArduinoOTA.handle'))).toBe(true)

    const tam = otaHazirlikDenetle([
      { dosya: 'a.ino', icerik: '#include <WiFi.h>\n#include <ArduinoOTA.h>\nvoid setup(){WiFi.begin();ArduinoOTA.begin();}\nvoid loop(){ArduinoOTA.handle();}' }
    ])
    expect(tam.hazir).toBe(true)
    expect(tam.eksikler).toHaveLength(0)

    const http = otaHazirlikDenetle([
      { dosya: 'a.ino', icerik: '#include <WiFi.h>\n#include <ElegantOTA.h>\nvoid setup(){WiFi.begin();ElegantOTA.begin(&server);}\nvoid loop(){ElegantOTA.loop();}' }
    ])
    expect(http.hazir).toBe(true)
    expect(http.onerilenProtokol).toBe('http-update')
  })

  it('varsayılan OTA portlarını karta ve protokole göre belirler', () => {
    expect(varsayilanOtaPortu('arduino-ota', 'esp32:esp32:esp32')).toBe(3232)
    expect(varsayilanOtaPortu('arduino-ota', 'esp8266:esp8266:nodemcuv2')).toBe(8266)
    expect(varsayilanOtaPortu('http-update', 'esp32:esp32:esp32')).toBe(80)
  })

  it('arduinoOtaKoduEkle mevcut kodu bozmadan include/setup/loop ekler', () => {
    const orijinal = '#include <WiFi.h>\nvoid setup() {\n  WiFi.begin("a", "b");\n}\nvoid loop() {\n  delay(10);\n}\n'
    const sonuc = arduinoOtaKoduEkle(orijinal)
    expect(sonuc).toContain('#include <ArduinoOTA.h>')
    expect(sonuc).toContain('ArduinoOTA.begin();')
    expect(sonuc).toContain('ArduinoOTA.handle();')
    expect(sonuc).toContain('WiFi.begin("a", "b");')
  })
})
