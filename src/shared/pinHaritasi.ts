import { kartProfili } from './pinCheck'

/**
 * Seçili kartın pin haritası: hangi pinin hangi işleve (PWM, analog, kesme, I2C…) sahip olduğu.
 * Özellikler mümkün olduğunca pin denetimiyle aynı kart profilinden türetilir, böylece ikisi çelişmez.
 * Yalnızca Arduino Uno/Nano/Mega, klasik ESP32 ve ESP8266 için veri vardır.
 */

export type PinOzellik = 'pwm' | 'adc' | 'dac' | 'kesme' | 'i2c' | 'spi' | 'uart' | 'dokunmatik' | 'sadece-giris' | 'flash' | 'strapping'

export interface HaritaPini {
  numara: number
  /** Kartın üzerinde yazan ad (A0, GPIO4 (D2) …) */
  etiket: string
  ozellikler: PinOzellik[]
  /** Fare ile üzerine gelince gösterilen kısa açıklama */
  not?: string
}

export interface PinHaritasi {
  kartAdi: string
  gruplar: Array<{ ad: string; pinler: HaritaPini[] }>
}

export const OZELLIK_ADI: Record<PinOzellik, string> = {
  pwm: 'PWM (analogWrite)',
  adc: 'Analog giriş',
  dac: 'Analog çıkış (DAC)',
  kesme: 'Dış kesme',
  i2c: 'I2C',
  spi: 'SPI',
  uart: 'Seri (UART)',
  dokunmatik: 'Dokunmatik',
  'sadece-giris': 'Yalnızca giriş',
  flash: 'Flash belleğe bağlı, kullanmayın',
  strapping: 'Önyükleme pini'
}

function avrHaritasi(fqbn: string): PinHaritasi | null {
  const profil = kartProfili(fqbn)
  if (!profil || !profil.pwm || !profil.kesme) return null
  const mega = profil.ad === 'Arduino Mega'
  const nano = profil.ad === 'Arduino Nano'
  const dijitalSon = mega ? 53 : 13
  const analogIlk = mega ? 54 : 14
  const analogSayisi = mega ? 16 : nano ? 8 : 6

  const dijital: HaritaPini[] = []
  for (let p = 0; p <= dijitalSon; p++) {
    const oz: PinOzellik[] = []
    if (profil.pwm(p)) oz.push('pwm')
    if (profil.kesme(p)) oz.push('kesme')
    const seri = mega ? [0, 1, 14, 15, 16, 17, 18, 19] : [0, 1]
    if (seri.includes(p)) oz.push('uart')
    if (mega ? p >= 50 && p <= 53 : p >= 10 && p <= 13) oz.push('spi')
    if (mega && (p === 20 || p === 21)) oz.push('i2c')
    dijital.push({ numara: p, etiket: `D${p}`, ozellikler: oz, not: p === 13 ? 'Dahili LED (LED_BUILTIN)' : p <= 1 ? 'USB seri ile paylaşılır' : undefined })
  }
  const analog: HaritaPini[] = []
  for (let n = 0; n < analogSayisi; n++) {
    const oz: PinOzellik[] = ['adc']
    if (!mega && (n === 4 || n === 5)) oz.push('i2c')
    if (nano && n >= 6) oz.push('sadece-giris')
    analog.push({ numara: analogIlk + n, etiket: `A${n}`, ozellikler: oz, not: !mega && n === 4 ? 'I2C SDA' : !mega && n === 5 ? 'I2C SCL' : undefined })
  }
  return {
    kartAdi: profil.ad,
    gruplar: [
      { ad: 'Dijital pinler', pinler: dijital },
      { ad: 'Analog pinler', pinler: analog }
    ]
  }
}

const ESP32_ADC1 = [32, 33, 34, 35, 36, 37, 38, 39]
const ESP32_ADC2 = [0, 2, 4, 12, 13, 14, 15, 25, 26, 27]
const ESP32_DOKUNMATIK = [0, 2, 4, 12, 13, 14, 15, 27, 32, 33]

function esp32Haritasi(): PinHaritasi {
  const pinler: HaritaPini[] = []
  for (let p = 0; p <= 39; p++) {
    if ([20, 24, 28, 29, 30, 31].includes(p)) continue
    const flash = p >= 6 && p <= 11
    const sadeceGiris = p >= 34
    const oz: PinOzellik[] = []
    if (flash) {
      oz.push('flash')
    } else {
      if (!sadeceGiris) oz.push('pwm')
      oz.push('kesme')
      if (ESP32_ADC1.includes(p) || ESP32_ADC2.includes(p)) oz.push('adc')
      if (p === 25 || p === 26) oz.push('dac')
      if (ESP32_DOKUNMATIK.includes(p)) oz.push('dokunmatik')
      if (p === 21 || p === 22) oz.push('i2c')
      if ([5, 18, 19, 23].includes(p)) oz.push('spi')
      if (p === 1 || p === 3) oz.push('uart')
      if (sadeceGiris) oz.push('sadece-giris')
      if ([0, 2, 5, 12, 15].includes(p)) oz.push('strapping')
    }
    const adc2 = ESP32_ADC2.includes(p)
    pinler.push({
      numara: p,
      etiket: `GPIO${p}`,
      ozellikler: oz,
      not: adc2 && !flash ? 'ADC2: Wi-Fi açıkken analogRead çalışmaz' : p === 21 ? 'Varsayılan I2C SDA' : p === 22 ? 'Varsayılan I2C SCL' : p === 2 ? 'Çoğu kartta dahili LED' : undefined
    })
  }
  return { kartAdi: 'ESP32', gruplar: [{ ad: 'GPIO pinleri', pinler }] }
}

const NODEMCU_ETIKETLERI: Record<number, string> = { 16: 'D0', 5: 'D1', 4: 'D2', 0: 'D3', 2: 'D4', 14: 'D5', 12: 'D6', 13: 'D7', 15: 'D8', 3: 'RX', 1: 'TX' }

function esp8266Haritasi(fqbn: string): PinHaritasi {
  const nodemcuTipi = /nodemcu|d1_mini|wemos|d1\b/i.test(fqbn.split(':')[2] ?? '')
  const pinler: HaritaPini[] = []
  for (let p = 0; p <= 16; p++) {
    const flash = p >= 6 && p <= 11
    const oz: PinOzellik[] = []
    if (flash) {
      oz.push('flash')
    } else {
      if (p !== 16) oz.push('pwm', 'kesme')
      if (p === 4 || p === 5) oz.push('i2c')
      if (p >= 12 && p <= 15) oz.push('spi')
      if (p === 1 || p === 3) oz.push('uart')
      if ([0, 2, 15].includes(p)) oz.push('strapping')
    }
    const takma = nodemcuTipi ? NODEMCU_ETIKETLERI[p] : undefined
    pinler.push({
      numara: p,
      etiket: takma ? `GPIO${p} (${takma})` : `GPIO${p}`,
      ozellikler: oz,
      not: p === 16 ? 'Kesme ve PWM desteklemez' : p === 4 ? 'Varsayılan I2C SDA' : p === 5 ? 'Varsayılan I2C SCL' : undefined
    })
  }
  pinler.push({ numara: 17, etiket: 'A0', ozellikler: ['adc'], not: 'Tek analog giriş (0–1 V, kartta bölücü varsa 3,3 V)' })
  return { kartAdi: 'ESP8266', gruplar: [{ ad: 'GPIO pinleri', pinler }] }
}


/** STM32F407 (LQFP100) GPIO pinleri: PA0–PA15, PB0–PB15, PC0–PC15, PD0–PD15, PE0–PE15, PH0–PH1 */
function stm32Haritasi(): PinHaritasi {
  const pinler: HaritaPini[] = []
  const ekle = (ad: string, ozellikler: PinOzellik[], not?: string): void => {
    pinler.push({ numara: pinler.length, etiket: ad, ozellikler, not })
  }
  const portEkle = (port: string, kurallar: Record<number, [PinOzellik[], string?]>): void => {
    for (let n = 0; n < 16; n++) {
      const kural = kurallar[n] ?? [[], undefined]
      ekle(`${port}${n}`, kural[0], kural[1])
    }
  }

  portEkle('PA', {
    0: [['adc', 'pwm', 'uart'], 'UART4_TX / TIM2_CH1'],
    1: [['adc', 'pwm', 'uart'], 'UART4_RX / TIM2_CH2'],
    2: [['adc', 'pwm', 'uart'], 'USART2_TX'],
    3: [['adc', 'pwm', 'uart'], 'USART2_RX'],
    4: [['adc', 'spi', 'dac'], 'SPI1 NSS / DAC_OUT1'],
    5: [['adc', 'pwm', 'spi', 'dac'], 'SPI1 SCK / DAC_OUT2 · LED (bazı F407 kartları)'],
    6: [['adc', 'pwm', 'spi'], 'SPI1 MISO'],
    7: [['adc', 'pwm', 'spi'], 'SPI1 MOSI'],
    8: [['pwm', 'i2c'], 'I2C3 SCL'],
    9: [['pwm', 'uart'], 'USART1_TX'],
    10: [['pwm', 'uart'], 'USART1_RX'],
    11: [['pwm'], 'USB OTG FS DM'],
    12: [['pwm'], 'USB OTG FS DP'],
    13: [[], 'SWDIO (SWD hata ayıklama)'],
    14: [[], 'SWCLK (SWD hata ayıklama)'],
    15: [['pwm', 'spi'], 'SPI3 NSS / JTAG TDI']
  })
  portEkle('PB', {
    0: [['adc', 'pwm'], 'TIM3_CH3'],
    1: [['adc', 'pwm'], 'TIM3_CH4'],
    2: [['pwm'], 'BOOT1'],
    3: [['pwm', 'spi'], 'SPI3 SCK / JTAG TDO'],
    4: [['pwm', 'spi'], 'SPI3 MISO / NJTRST'],
    5: [['pwm', 'spi'], 'SPI3 MOSI'],
    6: [['pwm', 'i2c', 'uart'], 'I2C1 SCL / USART1_TX'],
    7: [['pwm', 'i2c', 'uart'], 'I2C1 SDA / USART1_RX'],
    8: [['pwm', 'i2c'], 'I2C1 SCL (alternatif)'],
    9: [['pwm', 'i2c'], 'I2C1 SDA (alternatif)'],
    10: [['pwm', 'i2c', 'uart'], 'I2C2 SCL / USART3_TX'],
    11: [['pwm', 'i2c', 'uart'], 'I2C2 SDA / USART3_RX'],
    12: [['spi'], 'SPI2 NSS'],
    13: [['pwm', 'spi'], 'SPI2 SCK'],
    14: [['pwm', 'spi'], 'SPI2 MISO'],
    15: [['pwm', 'spi'], 'SPI2 MOSI']
  })
  portEkle('PC', {
    0: [['adc']],
    1: [['adc']],
    2: [['adc']],
    3: [['adc']],
    4: [['adc']],
    5: [['adc']],
    6: [['pwm'], 'TIM3_CH1'],
    7: [['pwm'], 'TIM3_CH2'],
    8: [['pwm'], 'TIM3_CH3'],
    9: [['pwm', 'i2c'], 'TIM3_CH4 / I2C3 SDA'],
    10: [['spi', 'uart'], 'SPI3 SCK / USART3_TX'],
    11: [['spi', 'uart'], 'SPI3 MISO / USART3_RX'],
    12: [['spi', 'uart'], 'SPI3 MOSI / USART3_CK'],
    13: [[], 'Kullanıcı LED (bazı F407 kartları) / RTC'],
    14: [[], 'OSC32_IN (32 kHz kristal)'],
    15: [[], 'OSC32_OUT (32 kHz kristal)']
  })
  portEkle('PD', {
    5: [['uart'], 'USART2_TX'],
    6: [['uart'], 'USART2_RX'],
    8: [['uart'], 'USART3_TX'],
    9: [['uart'], 'USART3_RX'],
    12: [['pwm'], 'TIM4_CH1 · Discovery LED'],
    13: [['pwm'], 'TIM4_CH2 · Discovery LED'],
    14: [['pwm'], 'TIM4_CH3 · Discovery LED'],
    15: [['pwm'], 'TIM4_CH4 · Discovery LED']
  })
  portEkle('PE', {
    0: [['uart'], 'UART8_RX'],
    1: [['uart'], 'UART8_TX'],
    5: [['pwm'], 'TIM9_CH1'],
    6: [['pwm'], 'TIM9_CH2'],
    9: [['pwm'], 'TIM1_CH1'],
    11: [['pwm'], 'TIM1_CH2'],
    13: [['pwm'], 'TIM1_CH3'],
    14: [['pwm'], 'TIM1_CH4']
  })
  ekle('PH0', [], 'HSE_IN (8 MHz kristal)')
  ekle('PH1', [], 'HSE_OUT (8 MHz kristal)')
  return { kartAdi: 'STM32F407', gruplar: [{ ad: 'GPIO pinleri', pinler }] }
}

/** STM32F103C8T6 (BluePill, LQFP48): PA0–PA15, PB0–PB15, PC13–PC15 */
function stm32F103Haritasi(): PinHaritasi {
  const pinler: HaritaPini[] = []
  const ekle = (ad: string, ozellikler: PinOzellik[], not?: string): void => {
    pinler.push({ numara: pinler.length, etiket: ad, ozellikler, not })
  }
  const portEkle = (port: string, kurallar: Record<number, [PinOzellik[], string?]>): void => {
    for (let n = 0; n < 16; n++) {
      const kural = kurallar[n] ?? [[], undefined]
      ekle(`${port}${n}`, kural[0], kural[1])
    }
  }
  portEkle('PA', {
    0: [['adc', 'pwm'], 'ADC12_IN0 / TIM2_CH1'],
    1: [['adc', 'pwm'], 'ADC12_IN1 / TIM2_CH2'],
    2: [['adc', 'pwm', 'uart'], 'ADC12_IN2 / USART2_TX'],
    3: [['adc', 'pwm', 'uart'], 'ADC12_IN3 / USART2_RX'],
    4: [['adc', 'pwm', 'spi'], 'ADC12_IN4 / SPI1 NSS'],
    5: [['adc', 'pwm', 'spi'], 'ADC12_IN5 / SPI1 SCK'],
    6: [['adc', 'pwm', 'spi'], 'ADC12_IN6 / SPI1 MISO'],
    7: [['adc', 'pwm', 'spi'], 'ADC12_IN7 / SPI1 MOSI'],
    8: [['pwm'], 'TIM1_CH1'],
    9: [['pwm', 'uart'], 'USART1_TX'],
    10: [['pwm', 'uart'], 'USART1_RX'],
    11: [['pwm'], 'USB DM'],
    12: [['pwm'], 'USB DP'],
    13: [[], 'SWDIO (SWD hata ayıklama)'],
    14: [[], 'SWCLK (SWD hata ayıklama)'],
    15: [['pwm'], 'JTAG TDI']
  })
  portEkle('PB', {
    0: [['adc', 'pwm'], 'ADC12_IN8 / TIM3_CH3'],
    1: [['adc', 'pwm'], 'ADC12_IN9 / TIM3_CH4'],
    2: [[], 'BOOT1'],
    3: [['pwm'], 'JTAG TDO'],
    4: [['pwm'], 'NJTRST'],
    5: [['pwm'], 'TIM3_CH2'],
    6: [['pwm', 'i2c'], 'I2C1 SCL / TIM4_CH1'],
    7: [['pwm', 'i2c'], 'I2C1 SDA / TIM4_CH2'],
    8: [['pwm'], 'TIM4_CH3'],
    9: [['pwm'], 'TIM4_CH4'],
    10: [['pwm', 'uart'], 'USART3_TX'],
    11: [['pwm', 'uart'], 'USART3_RX'],
    12: [['spi'], 'SPI2 NSS'],
    13: [['spi', 'pwm'], 'SPI2 SCK'],
    14: [['spi', 'pwm'], 'SPI2 MISO'],
    15: [['spi', 'pwm'], 'SPI2 MOSI']
  })
  ekle('PC13', [], 'BluePill kart üstü LED (aktif LOW)')
  ekle('PC14', [], 'OSC32_IN (32 kHz kristal)')
  ekle('PC15', [], 'OSC32_OUT (32 kHz kristal)')
  return { kartAdi: 'STM32F103C8T6', gruplar: [{ ad: 'GPIO pinleri', pinler }] }
}

/** STM32F401/F411 BlackPill (LQFP48): PA0–PA15, PB0–PB15, PC13–PC15 */
function stm32BlackPillHaritasi(ad: string): PinHaritasi {
  const pinler: HaritaPini[] = []
  const ekle = (pinAdi: string, ozellikler: PinOzellik[], not?: string): void => {
    pinler.push({ numara: pinler.length, etiket: pinAdi, ozellikler, not })
  }
  const portEkle = (port: string, kurallar: Record<number, [PinOzellik[], string?]>): void => {
    for (let n = 0; n < 16; n++) {
      const kural = kurallar[n] ?? [[], undefined]
      ekle(`${port}${n}`, kural[0], kural[1])
    }
  }
  portEkle('PA', {
    0: [['adc', 'pwm', 'uart'], 'TIM2_CH1 / UART4_TX'],
    1: [['adc', 'pwm', 'uart'], 'TIM2_CH2 / UART4_RX'],
    2: [['adc', 'pwm', 'uart'], 'USART2_TX'],
    3: [['adc', 'pwm', 'uart'], 'USART2_RX'],
    4: [['adc', 'pwm', 'spi'], 'SPI1 NSS'],
    5: [['adc', 'pwm', 'spi'], 'SPI1 SCK'],
    6: [['adc', 'pwm', 'spi'], 'SPI1 MISO'],
    7: [['adc', 'pwm', 'spi'], 'SPI1 MOSI'],
    8: [['pwm', 'i2c'], 'I2C3 SCL / TIM1_CH1'],
    9: [['pwm', 'uart'], 'USART1_TX'],
    10: [['pwm', 'uart'], 'USART1_RX'],
    11: [['pwm'], 'USB DM'],
    12: [['pwm'], 'USB DP'],
    13: [[], 'SWDIO (SWD hata ayıklama)'],
    14: [[], 'SWCLK (SWD hata ayıklama)'],
    15: [['pwm'], 'JTAG TDI']
  })
  portEkle('PB', {
    0: [['adc', 'pwm'], 'TIM3_CH3'],
    1: [['adc', 'pwm'], 'TIM3_CH4'],
    2: [[], 'BOOT1'],
    3: [['pwm', 'spi'], 'SPI3 SCK / JTAG TDO'],
    4: [['pwm', 'spi'], 'SPI3 MISO / NJTRST'],
    5: [['pwm', 'spi'], 'SPI3 MOSI'],
    6: [['pwm', 'i2c', 'uart'], 'I2C1 SCL / USART1_TX'],
    7: [['pwm', 'i2c', 'uart'], 'I2C1 SDA / USART1_RX'],
    8: [['pwm', 'i2c'], 'I2C1 SCL'],
    9: [['pwm', 'i2c'], 'I2C1 SDA'],
    10: [['pwm', 'i2c', 'spi'], 'SPI2 SCK / I2C2 SCL'],
    11: [['pwm', 'i2c', 'spi'], 'SPI2 MISO / I2C2 SDA'],
    12: [['spi'], 'SPI2 NSS'],
    13: [['pwm', 'spi'], 'SPI2 SCK'],
    14: [['pwm', 'spi'], 'SPI2 MISO'],
    15: [['pwm', 'spi'], 'SPI2 MOSI']
  })
  ekle('PC13', [], 'BlackPill kart üstü LED (aktif LOW)')
  ekle('PC14', [], 'OSC32_IN (32 kHz kristal)')
  ekle('PC15', [], 'OSC32_OUT (32 kHz kristal)')
  return { kartAdi: ad, gruplar: [{ ad: 'GPIO pinleri', pinler }] }
}

export function pinHaritasi(fqbn: string | null | undefined): PinHaritasi | null {
  if (!fqbn) return null
  if (/^STMicroelectronics:stm32:GenF1(:|$)/i.test(fqbn)) return stm32F103Haritasi()
  if (/^STMicroelectronics:stm32:GenF4.*pnum=BLACKPILL_F401/i.test(fqbn)) return stm32BlackPillHaritasi('STM32F401CCU6')
  if (/^STMicroelectronics:stm32:GenF4.*pnum=BLACKPILL_F411/i.test(fqbn)) return stm32BlackPillHaritasi('STM32F411CEU6')
  if (/^STMicroelectronics:stm32:(GenF4|DiscoF407VG)(:|$)/i.test(fqbn)) return stm32Haritasi()
  const profil = kartProfili(fqbn)
  if (!profil) return null
  if (profil.ad === 'ESP32') return esp32Haritasi()
  if (profil.ad === 'ESP8266') return esp8266Haritasi(fqbn)
  return avrHaritasi(fqbn)
}
