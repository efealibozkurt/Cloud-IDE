import type { I2CCihazi } from './I2CVeriyolu'

/**
 * BME280 için sanal I2C aygıtı.
 *
 * Adafruit BME280 kütüphanesi chip kimliğini (0xD0 → 0x60), kalibrasyon
 * katsayılarını (0x88.. ve 0xE1..) ve ölçüm verisini (0xF7..0xFE) I2C üzerinden
 * okur. Burada kalibrasyon katsayıları sabit tutulur; kullanıcının seçtiği
 * sıcaklık/nem/basınç hedeflerine karşılık gelen 20/16 bit ham ADC değerleri
 * kütüphanenin dengeleme (compensation) formülleri tersine çevrilerek bulunur.
 * Böylece gerçek `Adafruit_BME280` kodu simülasyonda anlamlı değerler okur.
 */

const KALIBRASYON = {
  T1: 27504,
  T2: 26435,
  T3: -1000,
  P1: 36477,
  P2: -10685,
  P3: 3024,
  P4: 2855,
  P5: 140,
  P6: -7,
  P7: 15500,
  P8: -14600,
  P9: 6000,
  H1: 75,
  H2: 362,
  H3: 0,
  H4: 313,
  H5: 50,
  H6: 30
} as const

const C = KALIBRASYON

function sicaklikHesapla(adcT: number): { sicaklik: number; tFine: bigint } {
  const adc = BigInt(adcT)
  let var1 = (adc / 8n) - (BigInt(C.T1) * 2n)
  var1 = (var1 * BigInt(C.T2)) / 2048n
  let var2 = adc / 16n - BigInt(C.T1)
  var2 = (((var2 * var2) / 4096n) * BigInt(C.T3)) / 16384n
  const tFine = var1 + var2
  const T = (tFine * 5n + 128n) / 256n
  return { sicaklik: Number(T) / 100, tFine }
}

function basincHesapla(adcP: number, tFine: bigint): number {
  let var1 = tFine - 128000n
  let var2 = var1 * var1 * BigInt(C.P6)
  var2 = var2 + (var1 * BigInt(C.P5) * 131072n)
  var2 = var2 + BigInt(C.P4) * 34359738368n
  var1 = ((var1 * var1 * BigInt(C.P3)) / 256n) + (var1 * BigInt(C.P2) * 4096n)
  const var3 = 140737488355328n
  var1 = ((var3 + var1) * BigInt(C.P1)) / 8589934592n
  if (var1 === 0n) return 0
  let var4 = 1048576n - BigInt(adcP)
  var4 = (((var4 * 2147483648n) - var2) * 3125n) / var1
  var1 = (BigInt(C.P9) * (var4 / 8192n) * (var4 / 8192n)) / 33554432n
  var2 = (BigInt(C.P8) * var4) / 524288n
  var4 = ((var4 + var1 + var2) / 256n) + (BigInt(C.P7) * 16n)
  return Number(var4) / 256
}

function nemHesapla(adcH: number, tFine: bigint): number {
  const var1 = tFine - 76800n
  let var2 = BigInt(adcH) * 16384n
  let var3 = BigInt(C.H4) * 1048576n
  let var4 = BigInt(C.H5) * var1
  let var5 = (((var2 - var3) - var4) + 16384n) / 32768n
  var2 = (var1 * BigInt(C.H6)) / 1024n
  var3 = (var1 * BigInt(C.H3)) / 2048n
  var4 = ((var2 * (var3 + 32768n)) / 1024n) + 2097152n
  var2 = ((var4 * BigInt(C.H2)) + 8192n) / 16384n
  var3 = var5 * var2
  var4 = ((var3 / 32768n) * (var3 / 32768n)) / 128n
  var5 = var3 - ((var4 * BigInt(C.H1)) / 16n)
  if (var5 < 0n) var5 = 0n
  if (var5 > 419430400n) var5 = 419430400n
  const H = var5 / 4096n
  return Number(H) / 1024
}

/** Monotonik bir fonksiyonda hedefe en yakın tam sayı ham değeri bulur */
function enYakinHam(hedef: number, alt: number, ust: number, hesapla: (ham: number) => number): number {
  const altDeger = hesapla(alt)
  const ustDeger = hesapla(ust)
  const artan = ustDeger >= altDeger
  let lo = alt
  let hi = ust
  let enIyi = alt
  let enIyiFark = Infinity
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2)
    const deger = hesapla(mid)
    const fark = Math.abs(deger - hedef)
    if (fark < enIyiFark) {
      enIyiFark = fark
      enIyi = mid
    }
    if (deger === hedef) break
    if ((deger < hedef) === artan) lo = mid + 1
    else hi = mid - 1
  }
  return enIyi
}

export class Bme280Cihazi implements I2CCihazi {
  readonly adresler = [0x76, 0x77]
  private regs = new Uint8Array(256)
  private sicaklik = 24
  private nem = 50
  private basinc = 1013

  /** chipId: 0x60 BME280 (nem + basınç), 0x58 BMP280 (yalnız sıcaklık + basınç) */
  constructor(chipId = 0x60) {
    this.kalibrasyonuYaz()
    this.regs[0xd0] = chipId
    this.regs[0xf3] = 0x00 // status: hazır
    this.degerleriAyarla(this.sicaklik, this.nem, this.basinc)
  }

  degerleriAyarla(sicaklik: number, nem: number, basinc: number): void {
    this.sicaklik = Math.max(-40, Math.min(85, sicaklik))
    this.nem = Math.max(0, Math.min(100, nem))
    this.basinc = Math.max(300, Math.min(1100, basinc))

    const adcT = enYakinHam(this.sicaklik, 0, 0xfffff, (ham) => sicaklikHesapla(ham).sicaklik)
    const { tFine } = sicaklikHesapla(adcT)
    const adcP = enYakinHam(this.basinc * 100, 0, 0xfffff, (ham) => basincHesapla(ham, tFine))
    const adcH = enYakinHam(this.nem, 0, 0xffff, (ham) => nemHesapla(ham, tFine))

    this.yirmiBitYaz(0xfa, adcT) // sıcaklık
    this.yirmiBitYaz(0xf7, adcP) // basınç
    this.regs[0xfd] = (adcH >> 8) & 0xff
    this.regs[0xfe] = adcH & 0xff
  }

  yaz(register: number, deger: number): void {
    // Yapılandırma / kontrol yazmaçlarını sakla; soft reset isteğinde veri tazele
    if (register === 0xe0 && deger === 0xb6) {
      this.kalibrasyonuYaz()
      this.degerleriAyarla(this.sicaklik, this.nem, this.basinc)
      return
    }
    if (register >= 0xe0 && register <= 0xf5 && register !== 0xf3) {
      this.regs[register] = deger & 0xff
    }
  }

  oku(register: number): number {
    if (register === 0xf3) return 0
    return this.regs[register] ?? 0
  }

  private kalibrasyonuYaz(): void {
    const u16 = (adres: number, deger: number): void => {
      const d = deger & 0xffff
      this.regs[adres] = d & 0xff
      this.regs[adres + 1] = (d >> 8) & 0xff
    }
    u16(0x88, C.T1)
    u16(0x8a, C.T2)
    u16(0x8c, C.T3)
    u16(0x8e, C.P1)
    u16(0x90, C.P2)
    u16(0x92, C.P3)
    u16(0x94, C.P4)
    u16(0x96, C.P5)
    u16(0x98, C.P6)
    u16(0x9a, C.P7)
    u16(0x9c, C.P8)
    u16(0x9e, C.P9)
    this.regs[0xa1] = C.H1 & 0xff
    u16(0xe1, C.H2)
    this.regs[0xe3] = C.H3 & 0xff
    this.regs[0xe4] = (C.H4 >> 4) & 0xff
    this.regs[0xe5] = ((C.H5 & 0x0f) << 4) | (C.H4 & 0x0f)
    this.regs[0xe6] = (C.H5 >> 4) & 0xff
    this.regs[0xe7] = C.H6 & 0xff
    // Kalibrasyon okunurken meşgul biti kapalı kalsın
    this.regs[0xf3] = 0
  }

  private yirmiBitYaz(adres: number, ham: number): void {
    const deger = ham << 4
    this.regs[adres] = (deger >> 16) & 0xff
    this.regs[adres + 1] = (deger >> 8) & 0xff
    this.regs[adres + 2] = deger & 0xff
  }
}
