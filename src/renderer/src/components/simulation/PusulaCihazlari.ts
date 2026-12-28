import type { I2CCihazi } from './I2CVeriyolu'

function sinirlaInt16(deger: number): number {
  return Math.max(-32768, Math.min(32767, Math.round(deger)))
}

/**
 * HMC5883L sanal pusula (0x1E).
 * Adafruit HMC5883 Unified kütüphanesi 0x03'ten 6 bayt okur:
 * X_MSB, X_LSB, Z_MSB, Z_LSB, Y_MSB, Y_LSB. Kütüphane X/Y için 1100, Z için 980
 * LSB/Gauss kabul eder; karttaki değerler µT olduğundan ham değer µT × 11 / 9.8'dir.
 */
export class Hmc5883lCihazi implements I2CCihazi {
  readonly adresler = [0x1e]
  private regs = new Uint8Array(16)
  private x = 30
  private y = 10
  private z = -40

  constructor() {
    this.regs[0x0a] = 0x48 // 'H'
    this.regs[0x0b] = 0x34 // '4'
    this.regs[0x0c] = 0x33 // '3'
  }

  degerleriAyarla(x: number, y: number, z: number): void {
    this.x = Math.max(-100, Math.min(100, x))
    this.y = Math.max(-100, Math.min(100, y))
    this.z = Math.max(-100, Math.min(100, z))
  }

  yaz(register: number, deger: number): void {
    this.regs[register & 0x0f] = deger & 0xff
  }

  oku(register: number): number {
    const xHam = sinirlaInt16((this.x * 1100) / 100)
    const yHam = sinirlaInt16((this.y * 1100) / 100)
    const zHam = sinirlaInt16((this.z * 980) / 100)
    switch (register) {
      case 0x03:
        return (xHam >> 8) & 0xff
      case 0x04:
        return xHam & 0xff
      case 0x05:
        return (zHam >> 8) & 0xff
      case 0x06:
        return zHam & 0xff
      case 0x07:
        return (yHam >> 8) & 0xff
      case 0x08:
        return yHam & 0xff
      default:
        return this.regs[register] ?? 0
    }
  }
}

/**
 * QMC5883L sanal pusula (0x0D).
 * QMC5883LCompass kütüphanesi 0x00'dan 6 bayt (X/Y/Z, küçük-endian) okur.
 * Varsayılan ±8G aralığında duyarlılık 3000 LSB/Gauss = 30 LSB/µT kabul edilir.
 */
export class Qmc5883lCihazi implements I2CCihazi {
  readonly adresler = [0x0d]
  private regs = new Uint8Array(16)
  private x = 30
  private y = 10
  private z = -40

  degerleriAyarla(x: number, y: number, z: number): void {
    this.x = Math.max(-100, Math.min(100, x))
    this.y = Math.max(-100, Math.min(100, y))
    this.z = Math.max(-100, Math.min(100, z))
  }

  yaz(register: number, deger: number): void {
    this.regs[register & 0x0f] = deger & 0xff
  }

  oku(register: number): number {
    const xHam = sinirlaInt16(this.x * 30)
    const yHam = sinirlaInt16(this.y * 30)
    const zHam = sinirlaInt16(this.z * 30)
    const veri = [xHam, yHam, zHam]
    if (register >= 0x00 && register <= 0x05) {
      const eksen = Math.floor(register / 2)
      const deger = veri[eksen]
      // Küçük-endian: çift adres düşük bayt, tek adres yüksek bayt
      return register % 2 === 0 ? deger & 0xff : (deger >> 8) & 0xff
    }
    if (register === 0x06) return 0x01 // veri hazır
    return this.regs[register] ?? 0
  }
}
