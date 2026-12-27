import { describe, expect, it } from 'vitest'
import {
  EN_FAZLA_BILESEN,
  bilesenEklenebilirMi,
  bilesenKartKutusu,
  girisSeviyeleri,
  kartSimulasyonuTanimla,
  koddaKullanilanPinler,
  simulasyonKartTuru,
  simulasyonYuksekligi,
  yeniBilesen,
  type SimBilesen
} from './kartSimulasyonu'

describe('kartSimulasyonu', () => {
  it('FQBN eşleşmesi: Uno ve klasik ESP32 tanınır, diğerleri tanınmaz', () => {
    expect(simulasyonKartTuru('arduino:avr:uno')).toBe('uno')
    expect(simulasyonKartTuru('arduino:avr:uno:cpu=atmega328')).toBe('uno')
    expect(simulasyonKartTuru('arduino:avr:nano')).toBeNull()
    expect(simulasyonKartTuru('esp32:esp32:esp32')).toBe('esp32')
    expect(simulasyonKartTuru('esp32:esp32:esp32doit-devkit-v1')).toBe('esp32')
    expect(simulasyonKartTuru('esp32:esp32:esp32s3')).toBeNull()
    expect(simulasyonKartTuru(null)).toBeNull()
  })

  it('ESP32 DevKit tanımı 28 GPIO pini (flash pinleri hariç) ve görsel motor içerir', () => {
    const tanim = kartSimulasyonuTanimla('esp32:esp32:esp32')!
    expect(tanim).not.toBeNull()
    expect(tanim.tur).toBe('esp32')
    expect(tanim.motor).toBe('gorsel')
    expect(tanim.pinler).toHaveLength(28)
    expect(tanim.bilesenBaslangici).toBeGreaterThan(318)
    for (const yasak of [6, 7, 8, 9, 10, 11]) {
      expect(tanim.pinler.some((p) => p.numara === yasak)).toBe(false)
    }
    const gpio2 = tanim.pinler.find((p) => p.id === 'GPIO2')!
    const gpio36 = tanim.pinler.find((p) => p.id === 'GPIO36')!
    expect(gpio2.x).toBeGreaterThan(320)
    expect(gpio36.x).toBeLessThan(100)
    expect(bilesenKartKutusu(0, tanim.bilesenBaslangici).y).toBe(tanim.bilesenBaslangici)
  })

  it('Uno tanımı 20 pini (D0-D13, A0-A5) doğru konumlarla içerir', () => {
    const tanim = kartSimulasyonuTanimla('arduino:avr:uno')
    expect(tanim).not.toBeNull()
    expect(tanim!.tur).toBe('uno')
    expect(tanim!.pinler).toHaveLength(20)
    const d13 = tanim!.pinler.find((p) => p.id === 'D13')
    expect(d13).toBeDefined()
    expect(d13!.numara).toBe(13)
    expect(d13!.x).toBeGreaterThan(300)
    expect(d13!.y).toBeGreaterThan(200)
    const a5 = tanim!.pinler.find((p) => p.id === 'A5')
    expect(a5).toBeDefined()
    expect(a5!.numara).toBe(19)
    expect(a5!.y).toBeGreaterThan(250)
    expect(new Set(tanim!.pinler.map((p) => p.id)).size).toBe(20)
  })

  it('bileşen sınırı ve aynı pine aynı tür ekleme engellenir', () => {
    const bos: SimBilesen[] = []
    expect(bilesenEklenebilirMi(bos, 'led', 'D13')).toBeNull()
    const bir = [yeniBilesen(bos, 'led', 'D13')]
    expect(bir[0].tur).toBe('led')
    expect(bir[0].renk).toBe('sari')
    expect(bir[0].etiket).toBe('LED')
    expect(bir[0].id).toBeTruthy()
    expect(bilesenEklenebilirMi(bir, 'led', 'D13')).toContain('zaten')
    expect(bilesenEklenebilirMi(bir, 'led', 'D12')).toBeNull()
    expect(bilesenEklenebilirMi(bir, 'buton', 'D13')).toBeNull()
    const dolu = Array.from({ length: EN_FAZLA_BILESEN }, (_, i) => yeniBilesen(bos, 'led', `D${i}`))
    expect(bilesenEklenebilirMi(dolu, 'buton', 'D13')).toContain('En fazla')
    const ikinci = yeniBilesen([...bir, yeniBilesen(bir, 'led', 'D12')], 'led', 'D11')
    expect(ikinci.etiket).toBe('LED 3')
    const buton = yeniBilesen(bos, 'buton', 'D2')
    expect(buton.gerilim).toBe('gnd')
  })

  it('giriş seviyeleri: GND butonu boşta yüksek/basılı düşük, VCC butonu tersi', () => {
    const tanim = kartSimulasyonuTanimla('arduino:avr:uno')!
    const gndButon = yeniBilesen([], 'buton', 'D2')
    const led = yeniBilesen([gndButon], 'led', 'D13')
    expect(girisSeviyeleri([gndButon, led], tanim.pinler, new Set()).D2).toBe(true)
    expect(girisSeviyeleri([gndButon, led], tanim.pinler, new Set([gndButon.id])).D2).toBe(false)
    const vccButon: SimBilesen = { ...yeniBilesen([], 'buton', 'D3'), gerilim: 'vcc' }
    expect(girisSeviyeleri([vccButon], tanim.pinler, new Set()).D3).toBe(false)
    expect(girisSeviyeleri([vccButon], tanim.pinler, new Set([vccButon.id])).D3).toBe(true)
    // bileşen olmayan pinler boşta yüksek (pull-up varsayımı)
    expect(girisSeviyeleri([], tanim.pinler, new Set()).D4).toBe(true)
  })

  it('Deneyap Mini v2 tanımı 23 pini (D0-D14, A0-A7), görsel motor ve takma ad taramasını içerir', () => {
    expect(simulasyonKartTuru('deneyap:esp32:deneyapminiv2')).toBe('deneyap-mini-v2')
    expect(simulasyonKartTuru('deneyap:esp32:deneyapminiv2:PartitionScheme=default')).toBe('deneyap-mini-v2')
    expect(simulasyonKartTuru('deneyap:esp32:deneyapmini')).toBeNull()
    const tanim = kartSimulasyonuTanimla('deneyap:esp32:deneyapminiv2')!
    expect(tanim).not.toBeNull()
    expect(tanim.tur).toBe('deneyap-mini-v2')
    expect(tanim.motor).toBe('gorsel')
    expect(tanim.ad).toBe('Deneyap Mini v2')
    expect(tanim.pinler).toHaveLength(23)
    expect(tanim.pinler.find((p) => p.id === 'D0')).toMatchObject({ numara: 44 })
    expect(tanim.pinler.find((p) => p.id === 'D14')).toMatchObject({ numara: 33 })
    expect(tanim.pinler.find((p) => p.id === 'D13')).toMatchObject({ numara: 0 })
    expect(tanim.pinler.find((p) => p.id === 'A7')).toMatchObject({ numara: 16 })
    expect(tanim.pinler.find((p) => p.id === 'D7')!.ozellikler).toContain('i2c')
    expect(tanim.pinler.find((p) => p.id === 'D4')!.ozellikler).toContain('spi')
    expect(tanim.bilesenBaslangici).toBeGreaterThan(318)
    const kod = 'void setup(){ pinMode(LED_BUILTIN, OUTPUT); digitalWrite(RGB_BUILTIN, HIGH); digitalRead(GPKEY); Serial.begin(115200); }'
    const kullanilan = koddaKullanilanPinler(kod, tanim)
    expect(kullanilan.has('D14')).toBe(true) // LED_BUILTIN / RGB_BUILTIN
    expect(kullanilan.has('D13')).toBe(true) // GPKEY
    expect(kullanilan.has('A0')).toBe(false)
    expect(koddaKullanilanPinler('// D4 yorumda\nint x = 1;', tanim).has('D4')).toBe(false)
  })

  it('bileşen kartları iki sütunda yerleşir ve yükseklik büyür', () => {
    expect(bilesenKartKutusu(0)).toMatchObject({ x: 20, y: 318 })
    expect(bilesenKartKutusu(1)).toMatchObject({ x: 218, y: 318 })
    expect(bilesenKartKutusu(2).y).toBeGreaterThan(318)
    expect(simulasyonYuksekligi(0)).toBeLessThan(simulasyonYuksekligi(3))
    expect(simulasyonYuksekligi(3)).toBeGreaterThan(simulasyonYuksekligi(0))
    expect(simulasyonYuksekligi(5)).toBeGreaterThan(simulasyonYuksekligi(4))
  })
})
