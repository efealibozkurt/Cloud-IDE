import { describe, expect, it } from 'vitest'
import { pinHaritasi } from './pinHaritasi'

const pinler = (fqbn: string) => pinHaritasi(fqbn)!.gruplar.flatMap((g) => g.pinler)
const ozellikli = (fqbn: string, oz: string) => pinler(fqbn).filter((p) => (p.ozellikler as string[]).includes(oz)).map((p) => p.numara)

describe('pinHaritasi', () => {
  it('bilinmeyen kart için null döner', () => {
    expect(pinHaritasi(null)).toBeNull()
    expect(pinHaritasi('rp2040:rp2040:rpipico')).toBeNull()
    expect(pinHaritasi('esp32:esp32:esp32s3')).toBeNull()
  })

  it('Uno: PWM, kesme, I2C ve analog pinleri doğru', () => {
    const f = 'arduino:avr:uno'
    expect(ozellikli(f, 'pwm')).toEqual([3, 5, 6, 9, 10, 11])
    expect(ozellikli(f, 'kesme')).toEqual([2, 3])
    expect(ozellikli(f, 'i2c')).toEqual([18, 19]) // A4, A5
    expect(ozellikli(f, 'adc')).toEqual([14, 15, 16, 17, 18, 19])
    expect(pinler(f).find((p) => p.numara === 14)?.etiket).toBe('A0')
  })

  it('Nano: A6/A7 yalnızca giriş', () => {
    expect(ozellikli('arduino:avr:nano', 'sadece-giris')).toEqual([20, 21])
  })

  it('Mega: 54 dijital + 16 analog pin, PWM 2–13 ve 44–46', () => {
    const f = 'arduino:avr:mega'
    expect(pinler(f)).toHaveLength(54 + 16)
    expect(ozellikli(f, 'pwm')).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 44, 45, 46])
  })

  it('ESP32: flash pinleri işaretli, 34–39 yalnızca giriş ve PWM yok, DAC 25/26', () => {
    const f = 'esp32:esp32:esp32'
    expect(ozellikli(f, 'flash')).toEqual([6, 7, 8, 9, 10, 11])
    expect(ozellikli(f, 'sadece-giris')).toEqual([34, 35, 36, 37, 38, 39])
    expect(ozellikli(f, 'pwm')).not.toContain(34)
    expect(ozellikli(f, 'dac')).toEqual([25, 26])
    expect(ozellikli(f, 'i2c')).toEqual([21, 22])
  })

  it('pin denetimi ile tutarlı: haritada flash olan her pin denetimde hata verir', async () => {
    const { pinleriDenetle } = await import('./pinCheck')
    for (const p of ozellikli('esp32:esp32:esp32', 'flash')) {
      const sorun = pinleriDenetle([{ dosya: 'a.ino', icerik: `void setup(){ pinMode(${p}, OUTPUT); }` }], 'esp32:esp32:esp32')
      expect(sorun.some((s) => s.tur === 'error')).toBe(true)
    }
  })

  it('ESP8266: NodeMCU takma adları, GPIO16 kesme/PWM yok, A0', () => {
    const f = 'esp8266:esp8266:nodemcuv2'
    expect(pinler(f).find((p) => p.numara === 4)?.etiket).toBe('GPIO4 (D2)')
    expect(ozellikli(f, 'pwm')).not.toContain(16)
    expect(ozellikli(f, 'kesme')).not.toContain(16)
    expect(ozellikli(f, 'adc')).toEqual([17])
    expect(ozellikli(f, 'flash')).toEqual([6, 7, 8, 9, 10, 11])
  })

  it('STM32F103 (GenF1) BluePill 35 pini ve temel özellikleri', () => {
    const h = pinHaritasi('STMicroelectronics:stm32:GenF1:pnum=BLUEPILL_F103C8')
    expect(h?.kartAdi).toBe('STM32F103C8T6')
    const tum = h!.gruplar.flatMap((g) => g.pinler)
    expect(tum).toHaveLength(35)
    const bul = (etiket: string) => tum.find((p) => p.etiket === etiket)
    expect(bul('PA5')?.ozellikler).toEqual(expect.arrayContaining(['adc', 'pwm', 'spi']))
    expect(bul('PB6')?.ozellikler).toEqual(expect.arrayContaining(['i2c', 'pwm']))
    expect(bul('PA13')?.not).toContain('SWDIO')
    expect(bul('PC13')?.not).toContain('BluePill')
  })

  it('BlackPill (pnum=BLACKPILL_*) F401/F411 pin haritasını seçer', () => {
    const f401 = pinHaritasi('STMicroelectronics:stm32:GenF4:pnum=BLACKPILL_F401CC')
    expect(f401?.kartAdi).toBe('STM32F401CCU6')
    expect(f401!.gruplar.flatMap((g) => g.pinler)).toHaveLength(35)
    const f411 = pinHaritasi('STMicroelectronics:stm32:GenF4:pnum=BLACKPILL_F411CE')
    expect(f411?.kartAdi).toBe('STM32F411CEU6')
  })

  it('STM32F407 (GenF4) 82 GPIO pinini ve çekirdek özelliklerini içerir', () => {
    const h = pinHaritasi('STMicroelectronics:stm32:GenF4:pnum=BLACK_F407VG')
    expect(h).not.toBeNull()
    expect(h!.kartAdi).toBe('STM32F407')
    const tumPinler = h!.gruplar.flatMap((g) => g.pinler)
    expect(tumPinler).toHaveLength(82)
    const bul = (etiket: string) => tumPinler.find((p) => p.etiket === etiket)
    expect(bul('PA5')?.ozellikler).toEqual(expect.arrayContaining(['adc', 'pwm', 'spi']))
    expect(bul('PA9')?.ozellikler).toContain('uart')
    expect(bul('PB6')?.ozellikler).toEqual(expect.arrayContaining(['i2c', 'uart']))
    expect(bul('PC10')?.ozellikler).toEqual(expect.arrayContaining(['spi', 'uart']))
    expect(bul('PA4')?.ozellikler).toContain('dac')
    expect(bul('PA5')?.ozellikler).toContain('dac')
    expect(bul('PA13')?.not).toContain('SWDIO')
    expect(bul('PH1')).toBeDefined()
    expect(tumPinler[0].numara).toBe(0)
    expect(tumPinler[81].numara).toBe(81)
  })
})
