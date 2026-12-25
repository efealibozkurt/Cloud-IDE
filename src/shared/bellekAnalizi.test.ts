import { describe, expect, it } from 'vitest'
import { avrKartiMi, kaynakBellekAnalizi } from './bellekAnalizi'

describe('kaynakBellekAnalizi', () => {
  it('AVR kartlarını doğru tanır', () => {
    expect(avrKartiMi('arduino:avr:uno')).toBe(true)
    expect(avrKartiMi('arduino:avr:nano:cpu=atmega328old')).toBe(true)
    expect(avrKartiMi('esp32:esp32:esp32')).toBe(false)
    expect(avrKartiMi('deneyap:esp32:deneyapminiv2')).toBe(false)
  })

  it('global dizileri ve PROGMEM/F() fırsatlarını bulur, yorumları yok sayar', () => {
    const sonuc = kaynakBellekAnalizi(
      [
        {
          dosya: 'proje.ino',
          icerik: [
            '// char yoksay[999];',
            'uint8_t tampon[256];',
            'const uint8_t tablo[64] = {0};',
            'const uint8_t flashTablo[128] PROGMEM = {0};',
            'int ornekler[10];',
            'void setup() {',
            '  int yerel[500];',
            '  Serial.println("Merhaba Cloud IDE!");',
            '  Serial.println(F("Zaten Flash bellekte"));',
            '}'
          ].join('\n')
        }
      ],
      'arduino:avr:uno'
    )

    expect(sonuc.avrMi).toBe(true)
    expect(sonuc.diziler.map((d) => d.ad)).toEqual(['tampon', 'flashTablo', 'tablo', 'ornekler'])
    expect(sonuc.diziler.find((d) => d.ad === 'ornekler')?.tahminiBayt).toBe(20)
    expect(sonuc.toplamProgmemBayt).toBe(128)
    expect(sonuc.toplamRamDiziBayt).toBe(256 + 64 + 20)
    expect(sonuc.fMakrosuEksikSayisi).toBe(1)
    expect(sonuc.ipuclari.some((i) => i.tur === 'progmem-dizi' && i.satir === 3)).toBe(true)
    expect(sonuc.ipuclari.some((i) => i.tur === 'f-makrosu' && i.satir === 8)).toBe(true)
  })

  it('32-bit kartlarda int boyutunu 4 bayt olarak hesaplar', () => {
    const sonuc = kaynakBellekAnalizi([{ dosya: 'a.ino', icerik: 'int veri[10];' }], 'esp32:esp32:esp32')
    expect(sonuc.diziler[0]?.tahminiBayt).toBe(40)
    expect(sonuc.ipuclari).toHaveLength(0)
  })
})
