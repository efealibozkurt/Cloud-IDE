import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { promises as fs } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { BoardSkillEngine, SABIT_KART_PROFILLERI, modelleriBirlestir, modeliEslestir } from './BoardSkillEngine'
import { kartKimligiOnbelleginiTemizle } from './kartKimligi'
import type { ArduinoCliService } from './ArduinoCliService'
import type { BoardModelVariant } from '@shared/types'

const deneyapModelleri = (): BoardModelVariant[] => SABIT_KART_PROFILLERI.find((p) => p.family === 'deneyap')!.models

describe('modeliEslestir', () => {
  const modeller = deneyapModelleri()
  it.each([
    ['deneyap:esp32:deneyapkart', 'deneyap_kart'],
    ['deneyap:esp32:deneyapkartg', 'deneyap_g'],
    ['deneyap:esp32:deneyapkart1A', 'deneyap_1a'],
    ['deneyap:esp32:deneyapkart1Av2', 'deneyap_1a_v2'],
    ['deneyap:esp32:deneyapkartv2', 'deneyap_kart_v2'],
    ['deneyap:esp32:deneyapmini', 'deneyap_mini'],
    ['deneyap:esp32:deneyapminiv2:PartitionScheme=default', 'deneyap_mini_v2']
  ])('%s → %s (alt dize çakışması yok)', (fqbn, id) => {
    expect(modeliEslestir(modeller, fqbn)?.id).toBe(id)
  })

  it('ESP32 genel FQBN alt dizesi S3 kartını yutmaz', () => {
    const esp = SABIT_KART_PROFILLERI.find((p) => p.family === 'esp32')!.models
    expect(modeliEslestir(esp, 'esp32:esp32:esp32s3')?.id).toBe('esp32_s3')
    expect(modeliEslestir(esp, 'esp32:esp32:esp32')?.id).toBe('esp32_wroom')
  })

  it('tam eşleşme yoksa eski alt dize eşleşmesine düşer (kullanıcı modelleri)', () => {
    const m = [{ id: 'ozel', name: 'Özel', fqbnMatch: ['kartim'], features: [], pins: [] }]
    expect(modeliEslestir(m, 'satici:arch:kartim_pro')?.id).toBe('ozel')
    expect(modeliEslestir(m, '')).toBeUndefined()
  })
})

describe('modelleriBirlestir (eski kayıt göçü)', () => {
  // v0.1.8 ve öncesinde arayüzden bir model kaydedilince tüm aile o anki varsayılanlarla kopyalanıyordu
  const eskiKayit = {
    selectedModelId: 'deneyap_mini',
    isCustom: true,
    models: [
      { id: 'deneyap_1a', name: 'Deneyap Kart (1A)', fqbnMatch: ['deneyapkart', 'deneyapkart1a'], features: ['Dahili Adreslenebilir RGB LED (D_RGB)'], pins: ['D0', 'D_RGB'] },
      { id: 'deneyap_g', name: 'Deneyap Kart G', fqbnMatch: ['deneyapkartg'], features: ['Dahili RGB LED (LEDR, LEDG, LEDB)'], pins: ['LEDR'] },
      {
        id: 'deneyap_mini',
        name: 'Benim Minim',
        isCustom: true,
        fqbnMatch: ['deneyapmini', 'deneyapminiv2'],
        features: ['Dahili Adreslenebilir RGB LED', 'Röle modülüm D3 pininde'],
        pins: ['D0', 'D_RGB', 'ROLE (D3)'],
        rules: ['Dahili IMU için #include <deneyap.h> ve if (!IMU.begin()) kontrolü yap.', 'Röleyi LOW ile çek.']
      },
      { id: 'deneyap_kamera', name: 'Deneyap Kart Kamera', fqbnMatch: ['deneyapcamera'], features: [], pins: [] }
    ] as BoardModelVariant[]
  }

  it('değiştirilmemiş kopyaları günceller, özel modelden yalnızca bilinen yanlışları atar', () => {
    const m = modelleriBirlestir('deneyap', eskiKayit)
    const ka = m.find((x) => x.id === 'deneyap_1a')!
    expect(ka.fqbnMatch).toEqual(['deneyap:esp32:deneyapkart1a'])
    expect(JSON.stringify(ka)).not.toContain('D_RGB')
    expect(m.find((x) => x.id === 'deneyap_g')!.features.join(' ')).toContain('GPIO 10')

    const ozel = m.find((x) => x.id === 'deneyap_mini')!
    expect(ozel.name).toBe('Benim Minim')
    expect(ozel.pins).toEqual(['D0', 'ROLE (D3)'])
    expect(ozel.features).toContain('Röle modülüm D3 pininde')
    expect(ozel.rules).toEqual(['Röleyi LOW ile çek.'])
  })

  it('sonradan eklenen varsayılanları ekler, kullanıcının sildiğini geri getirmez', () => {
    const ids = modelleriBirlestir('deneyap', eskiKayit).map((x) => x.id)
    expect(ids).toEqual(expect.arrayContaining(['deneyap_kart', 'deneyap_kart_v2', 'deneyap_mini_v2']))
    // Eski kayıtta 1A v2 vardı ama kullanıcı silmişti
    expect(ids).not.toContain('deneyap_1a_v2')
  })

  it('gorulenVarsayilanlar olan kayıtta listede olmayan yeni varsayılan eklenir', () => {
    const ids = modelleriBirlestir('deneyap', {
      models: [{ id: 'deneyap_g', name: 'G', features: [], pins: [] }],
      gorulenVarsayilanlar: ['deneyap_g', 'deneyap_mini']
    }).map((x) => x.id)
    expect(ids).toContain('deneyap_kart')
    expect(ids).not.toContain('deneyap_mini')
  })
})

describe('getBoardSkillProfile + kart kimliği', () => {
  let kok: string
  beforeAll(async () => {
    kok = await fs.mkdtemp(join(tmpdir(), 'boardskill-'))
    const p = join(kok, 'packages', 'deneyap', 'hardware', 'esp32', '2.0.1')
    await fs.mkdir(join(p, 'variants', 'deneyapkartg'), { recursive: true })
    await fs.mkdir(join(p, 'cores', 'esp32'), { recursive: true })
    await fs.writeFile(join(p, 'boards.txt'), 'deneyapkartg.name=Deneyap Kart G\ndeneyapkartg.build.variant=deneyapkartg\ndeneyapkartg.build.core=esp32\n')
    await fs.writeFile(
      join(p, 'variants', 'deneyapkartg', 'pins_arduino.h'),
      'static const uint8_t LED_BUILTIN = SOC_GPIO_PIN_COUNT + 10;\n#define RGB_BUILTIN LED_BUILTIN\nstatic const uint8_t GPKEY = 9;\nstatic const uint8_t SDA = 8;\nstatic const uint8_t SCL = 2;\nstatic const uint8_t D0 = 21;\n'
    )
    await fs.writeFile(join(p, 'cores', 'esp32', 'esp32-hal-rgb-led.h'), 'void neopixelWrite(uint8_t pin, uint8_t r, uint8_t g, uint8_t b);\n')
  })
  afterAll(async () => {
    await fs.rm(kok, { recursive: true, force: true })
  })
  beforeEach(() => kartKimligiOnbelleginiTemizle())

  const cli = (dataDir: string | null): ArduinoCliService => ({ getDataDir: () => dataDir }) as unknown as ArduinoCliService

  it('kimlik başa konur, elle yazılmış pin/özellik listesi yerine geçer, kurallar korunur', async () => {
    const motor = new BoardSkillEngine(cli(kok))
    const m = await motor.getBoardSkillProfile({ name: 'Deneyap Kart G', fqbn: 'deneyap:esp32:deneyapkartg' })
    expect(m.startsWith('[KART KİMLİĞİ: Deneyap Kart G')).toBe(true)
    expect(m).toContain('fiziksel GPIO 10')
    expect(m).toContain('GPKEY = GPIO 9')
    expect(m).toContain('[HEDEF KART GENEL PROFİLİ: Deneyap Kart Ailesi -> Deneyap Kart G]')
    expect(m).not.toContain('Kullanılabilir Pin Haritası')
    expect(m).not.toContain('Öne Çıkan Donanım Özellikleri')
    expect(m).toContain('Buton GPIO 9 üzerindedir')
    expect(m).toContain('Dijital pin adları')
    const kisa = await motor.getBoardSkillProfile({ fqbn: 'deneyap:esp32:deneyapkartg' }, { kisa: true })
    expect(kisa).not.toContain('Dijital pin adları')
    expect(kisa).toContain('fiziksel GPIO 10')
  })

  it('çekirdek yoksa eski profil (pin haritası + özellikler) aynen döner', async () => {
    for (const motor of [new BoardSkillEngine(cli(null)), new BoardSkillEngine(), new BoardSkillEngine(cli(join(kok, 'yok')))]) {
      const m = await motor.getBoardSkillProfile({ fqbn: 'deneyap:esp32:deneyapkartg' })
      expect(m).not.toContain('KART KİMLİĞİ')
      expect(m).toContain('Kullanılabilir Pin Haritası')
      expect(m).toContain('Dahili adreslenebilir RGB LED (RGB_BUILTIN, GPIO 10)')
      expect(m).not.toContain('D_RGB')
    }
  })

  it('hiçbir varsayılan Deneyap modeli D_RGB ya da deneyap.h+IMU önermez', () => {
    const metin = JSON.stringify(deneyapModelleri())
    expect(metin).not.toMatch(/D_RGB/)
    expect(metin).not.toMatch(/deneyap\.h/)
  })

  it('özel kullanıcı modelinde kullanıcının pinleri uyarıyla birlikte korunur', async () => {
    const klasor = await fs.mkdtemp(join(tmpdir(), 'boardskill-ozel-'))
    await fs.writeFile(
      join(klasor, 'custom_board_profiles.json'),
      JSON.stringify({
        deneyap: {
          selectedModelId: 'deneyap_g',
          gorulenVarsayilanlar: deneyapModelleri().map((m) => m.id),
          models: [{ ...deneyapModelleri().find((m) => m.id === 'deneyap_g')!, isCustom: true, pins: ['ROLE (D0)'] }]
        }
      })
    )
    const motor = new BoardSkillEngine(cli(kok), undefined, undefined, klasor)
    const m = await motor.getBoardSkillProfile({ fqbn: 'deneyap:esp32:deneyapkartg' })
    expect(m).toContain('Kullanıcının not ettiği pinler')
    expect(m).toContain('ROLE (D0)')
    expect(m).toContain('kart kimliği (derleyicinin gördüğü) geçerlidir')
    await fs.rm(klasor, { recursive: true, force: true })
  })
})
