import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import { promises as fs } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import {
  acilistaSurulenPinAdlari,
  kartKimligiMetni,
  kartKimligiOku,
  kartKimligiOnbelleginiTemizle,
  psramGuvenliFqbn
} from './kartKimligi'
import { aracCalistir, type ToolContext } from './agent/tools'

// Deneyap 2.0.1 variantdkminiv2.cpp'den kesit: D9 = GPIO 26 = ESP32-S2 PSRAM CS
const INIT_VARIANT = `
#include "Arduino.h"
static const uint8_t DK_GPIO_PINS[] = {
    D0, D9, // yorum
    A0
};
static const uint8_t DK_GPIO_PIN_COUNT = 3;
extern "C" void initVariant() {
    for (uint8_t i = 0; i < DK_GPIO_PIN_COUNT; i++) {
        pinMode(DK_GPIO_PINS[i], OUTPUT);
        digitalWrite(DK_GPIO_PINS[i], LOW);
    }
}
`
const PINLER = 'static const uint8_t D0 = 44;\nstatic const uint8_t D9 = 26;\nstatic const uint8_t A0 = 7;\n'

describe('acilistaSurulenPinAdlari', () => {
  it('dizi döngüsünü ve doğrudan pinMode çağrısını okur', () => {
    expect(acilistaSurulenPinAdlari(INIT_VARIANT)).toEqual(['D0', 'D9', 'A0'])
    expect(acilistaSurulenPinAdlari('void initVariant() { pinMode(5, OUTPUT); pinMode(D1, INPUT); }')).toEqual(['5'])
    expect(acilistaSurulenPinAdlari('void setup() { pinMode(5, OUTPUT); }')).toEqual([])
  })
})

describe('PSRAM çakışan kart', () => {
  let kok: string
  const MINI = 'deneyap:esp32:deneyapminiv2'

  beforeAll(async () => {
    kok = await fs.mkdtemp(join(tmpdir(), 'psram-'))
    const surum = join(kok, 'packages', 'deneyap', 'hardware', 'esp32', '2.0.1')
    const kartlar: Array<[string, string, boolean, string]> = [
      // kart, çip, PSRAM menüsü, initVariant
      ['deneyapminiv2', 'esp32s2', true, INIT_VARIANT],
      ['menusuz', 'esp32s2', false, INIT_VARIANT],
      ['baskacip', 'esp32s3', true, INIT_VARIANT.replace('D9,', '')],
      ['temiz', 'esp32s2', true, ''],
      ['kapaligelen', 'esp32s2', true, INIT_VARIANT]
    ]
    const boards: string[] = []
    for (const [kart, mcu, menu, cpp] of kartlar) {
      boards.push(`${kart}.name=${kart}`, `${kart}.build.mcu=${mcu}`, `${kart}.build.variant=${kart}`)
      const secenekler = [`${kart}.menu.PSRAM.enabled=Enabled`, `${kart}.menu.PSRAM.disabled=Disabled`]
      if (menu) boards.push(...(kart === 'kapaligelen' ? secenekler.reverse() : secenekler))
      await fs.mkdir(join(surum, 'variants', kart), { recursive: true })
      await fs.writeFile(join(surum, 'variants', kart, 'pins_arduino.h'), PINLER)
      if (cpp) await fs.writeFile(join(surum, 'variants', kart, 'variant.cpp'), cpp)
    }
    await fs.writeFile(join(surum, 'boards.txt'), boards.join('\n'))
  })
  afterAll(async () => {
    await fs.rm(kok, { recursive: true, force: true })
  })
  beforeEach(() => kartKimligiOnbelleginiTemizle())

  it('seçim yoksa PSRAM=disabled ekler ve diğer seçenekleri korur', async () => {
    const r = await psramGuvenliFqbn(kok, `${MINI}:PartitionScheme=huge`)
    expect(r.fqbn).toBe(`${MINI}:PartitionScheme=huge,PSRAM=disabled`)
    expect(r.not).toContain('GPIO 26')
  })

  it('kullanıcının açık seçimine dokunmaz; açıksa uyarır', async () => {
    const acik = await psramGuvenliFqbn(kok, `${MINI}:PSRAM=enabled`)
    expect(acik.fqbn).toBe(`${MINI}:PSRAM=enabled`)
    expect(acik.not).toContain('UYARI')
    expect(await psramGuvenliFqbn(kok, `${MINI}:PSRAM=disabled`)).toEqual({ fqbn: `${MINI}:PSRAM=disabled` })
  })

  it('PSRAM hattını sürmeyen, menüsü olmayan ya da kurulu olmayan kartı değiştirmez', async () => {
    for (const f of ['deneyap:esp32:menusuz', 'deneyap:esp32:baskacip', 'deneyap:esp32:temiz', 'arduino:avr:uno']) {
      expect(await psramGuvenliFqbn(kok, f)).toEqual({ fqbn: f })
    }
  })

  it('paket PSRAM\'i zaten kapalı getiriyorsa bir şey eklemez, elle açılırsa uyarır', async () => {
    const f = 'deneyap:esp32:kapaligelen'
    expect(await psramGuvenliFqbn(kok, f)).toEqual({ fqbn: f })
    expect((await psramGuvenliFqbn(kok, `${f}:PSRAM=enabled`)).not).toContain('UYARI')
  })

  it('kart kimliği uyarıyı kısa modda da yazar', async () => {
    const k = (await kartKimligiOku(kok, MINI))!
    expect(k.psramCakismasi).toEqual({ pin: 'D9', gpio: 26, varsayilanAcik: true })
    expect(kartKimligiMetni(k, { kisa: true })).toContain('PSRAM AÇIKKEN Wi-Fi bağlanmaz')
    expect(kartKimligiMetni(k)).toContain('OUTPUT LOW yapar: D0 D9 A0')
  })
})

describe('set_board_option aracı', () => {
  const secenekler = [
    {
      option: 'PSRAM',
      label: 'PSRAM',
      values: [{ value: 'enabled', label: 'Enabled' }, { value: 'disabled', label: 'Disabled' }],
      varsayilan: 'enabled'
    }
  ]
  const baglam = (izin: ToolContext['permission'], onay = true) => {
    const kaydet = vi.fn()
    const emit = vi.fn()
    const ctx = {
      runId: 't',
      arduino: { kartSecenekleri: async () => secenekler },
      board: { name: 'Deneyap Mini v2', fqbn: 'deneyap:esp32:deneyapminiv2' },
      permission: izin,
      emit,
      istekOnay: vi.fn(async () => ({ approved: onay })),
      kartAyariKaydet: kaydet
    } as unknown as ToolContext
    return { ctx, kaydet, emit }
  }

  it('ayarı değiştirir, kaydeder ve sonraki derlemeler için FQBN\'yi günceller; varsayılana dönüşü siler', async () => {
    const { ctx, kaydet, emit } = baglam('full-auto')
    const r = await aracCalistir(ctx, 'set_board_option', { option: 'psram', value: 'Disabled' })
    expect(r.ok).toBe(true)
    expect(ctx.board!.fqbn).toBe('deneyap:esp32:deneyapminiv2:PSRAM=disabled')
    expect(kaydet).toHaveBeenCalledWith('deneyap:esp32:deneyapminiv2', 'PSRAM', 'disabled')
    expect(emit).toHaveBeenCalledWith(expect.objectContaining({ type: 'board_option', value: 'disabled' }))

    await aracCalistir(ctx, 'set_board_option', { option: 'PSRAM', value: 'enabled' })
    expect(ctx.board!.fqbn).toBe('deneyap:esp32:deneyapminiv2')
    expect(kaydet).toHaveBeenLastCalledWith('deneyap:esp32:deneyapminiv2', 'PSRAM', null)
  })

  it('onay reddedilirse ya da değer geçersizse hiçbir şey değiştirmez', async () => {
    const { ctx, kaydet } = baglam('auto-edit', false)
    expect((await aracCalistir(ctx, 'set_board_option', { option: 'PSRAM', value: 'disabled' })).ok).toBe(false)
    expect((await aracCalistir(ctx, 'set_board_option', { option: 'PSRAM', value: 'yok' })).output).toContain('enabled | disabled')
    expect(kaydet).not.toHaveBeenCalled()
    expect(ctx.board!.fqbn).toBe('deneyap:esp32:deneyapminiv2')
  })
})
