import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, describe, expect, it } from 'vitest'
import type { CompileResult } from '@shared/types'
import { sketchiDenetle } from './kodDenetimi'
import { pinleriAyikla, pinTanimlariniTopla, type KartKimligi } from './kartKimligi'

function miniV2(): KartKimligi {
  const { pinler, takmaAdlar } = pinleriAyikla(
    pinTanimlariniTopla('static const uint8_t LED_BUILTIN = SOC_GPIO_PIN_COUNT + 33;\n#define RGB_BUILTIN LED_BUILTIN\nstatic const uint8_t GPKEY = 0;\n')
  )
  return {
    fqbn: 'deneyap:esp32:deneyapminiv2',
    kartAdi: 'Deneyap Mini v2',
    platform: 'deneyap:esp32',
    surum: '2.0.1',
    varyant: 'deneyapminiv2',
    pinler,
    takmaAdlar,
    apiVar: ['neopixelWrite'],
    apiYok: ['rgbLedWrite'],
    kutuphaneler: [],
    digerKutuphaneler: []
  }
}

const basarili: CompileResult = { success: true, errors: [], log: '' }

describe('sketchiDenetle (yapay zekâsız kod denetimi)', () => {
  const kok = mkdtempSync(join(tmpdir(), 'kod-denetimi-'))
  afterAll(() => rmSync(kok, { recursive: true, force: true }))

  it('kartta çalışmayacak kodu uyarı olarak, dosya ve satırıyla verir', async () => {
    const klasor = mkdtempSync(join(kok, 'Proje'))
    writeFileSync(join(klasor, 'yardim.h'), '// yardımcı\n')
    writeFileSync(
      join(klasor, 'Proje.ino'),
      '#include <Adafruit_NeoPixel.h>\n// Adafruit_NeoPixel yorum\nAdafruit_NeoPixel p(1, RGB_BUILTIN, NEO_GRB);\nvoid setup(){ p.begin(); }\nvoid loop(){}\n'
    )
    const r = await sketchiDenetle({ kimlikGetir: async () => miniV2() }, { klasor, board: { fqbn: 'deneyap:esp32:deneyapminiv2' }, sonuc: basarili })
    expect(r.kod.uyarilar).toHaveLength(1)
    expect(r.kod.uyarilar[0]).toMatchObject({ dosya: join(klasor, 'Proje.ino'), satir: 3, sutun: 1 })
    expect(r.kod.uyarilar[0].mesaj).toContain('fiziksel pin 33')
  })

  it('derleme hatasına kart ipucu üretir; kimlik ve kütüphane yoksa sessiz kalır', async () => {
    const klasor = mkdtempSync(join(kok, 'Hata'))
    writeFileSync(join(klasor, 'Hata.ino'), 'void setup(){ neopixelWrite(D_RGB,0,0,9); }\nvoid loop(){}\n')
    const hatali: CompileResult = {
      success: false,
      log: '',
      errors: [{ dosya: join(klasor, 'Hata.ino'), satir: 1, sutun: 29, tur: 'error', mesaj: "'D_RGB' was not declared in this scope", hamMetin: '' }]
    }
    const r = await sketchiDenetle({ kimlikGetir: async () => miniV2() }, { klasor, board: { fqbn: 'x:y:z' }, sonuc: hatali })
    expect(r.kod.ipuclari[0]).toContain("'D_RGB' bu kartta (Deneyap Mini v2) tanımlı DEĞİL")
    const bos = await sketchiDenetle({}, { klasor, board: { fqbn: 'x:y:z' }, sonuc: hatali })
    expect(bos.kod).toEqual({ ipuclari: [], uyarilar: [] })
  })

  it('kimlik okuma hatası ya da olmayan klasör derlemeyi bozmaz', async () => {
    const r = await sketchiDenetle(
      { kimlikGetir: async () => Promise.reject(new Error('bozuk')) },
      { klasor: join(kok, 'yok'), board: { fqbn: 'x:y:z' }, sonuc: basarili }
    )
    expect(r.kod).toEqual({ ipuclari: [], uyarilar: [] })
    const r2 = await sketchiDenetle({ kimlikGetir: async () => miniV2() }, { klasor: join(kok, 'yok'), board: { fqbn: 'x:y:z' }, sonuc: basarili })
    expect(r2.kod).toEqual({ ipuclari: [], uyarilar: [] })
  })
})
