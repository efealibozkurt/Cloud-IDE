import type { I2CCihazi } from './I2CVeriyolu'

function sinirlaInt16(deger: number): number {
  const yuvarlak = Math.round(deger)
  return Math.max(-32768, Math.min(32767, yuvarlak))
}

/**
 * MPU6050 için sanal I2C aygıtı (0x68 / 0x69).
 * Adafruit MPU6050 kütüphanesi WHO_AM_I (0x75 → 0x68) okur, reset ve yapılandırma
 * yazmaçlarını yazar, 0x3B'den 14 baytlık ölçüm bloğunu (ivme, sıcaklık, jiroskop)
 * okur. Kartta X/Y/Z ivme kaydırıcıları vardır; jiroskop sabit 0 döner.
 */
export class Mpu6050Cihazi implements I2CCihazi {
  readonly adresler = [0x68, 0x69]
  private regs = new Uint8Array(256)
  private ivme = { x: 0, y: 0, z: 1 }
  private ham = new Int16Array(7)

  constructor() {
    this.regs[0x75] = 0x68 // WHO_AM_I
    this.yenile()
  }

  degerleriAyarla(x: number, y: number, z: number): void {
    this.ivme = {
      x: Math.max(-2, Math.min(2, x)),
      y: Math.max(-2, Math.min(2, y)),
      z: Math.max(-2, Math.min(2, z))
    }
    this.yenile()
  }

  yaz(register: number, deger: number): void {
    if (register === 0x6b && (deger & 0x80) !== 0) {
      // Cihaz sıfırlama (PWR_MGMT_1 bit 7): kütüphane bu bitin temizlenmesini bekler
      this.regs[register] = 0
      return
    }
    this.regs[register] = deger & 0xff
    if (register === 0x1b || register === 0x1c) this.yenile()
  }

  oku(register: number): number {
    if (register === 0x75) return 0x68
    if (register >= 0x3b && register <= 0x48) {
      const indeks = register - 0x3b
      const deger = this.ham[Math.floor(indeks / 2)]
      return indeks % 2 === 0 ? (deger >> 8) & 0xff : deger & 0xff
    }
    return this.regs[register] ?? 0
  }

  private yenile(): void {
    // ACCEL_CONFIG (0x1C) bit 3-4: 0=±2g, 1=±4g, 2=±8g, 3=±16g
    const accelAralik = (this.regs[0x1c] >> 3) & 0x03
    const accelOlcek = [16384, 8192, 4096, 2048][accelAralik] ?? 16384
    this.ham[0] = sinirlaInt16(this.ivme.x * accelOlcek)
    this.ham[1] = sinirlaInt16(this.ivme.y * accelOlcek)
    this.ham[2] = sinirlaInt16(this.ivme.z * accelOlcek)
    // Sıcaklık: T = raw / 340 + 36.53 → 25 °C için sabit ham değer
    this.ham[3] = sinirlaInt16((25 - 36.53) * 340)
    // Jiroskop kanalları şimdilik sıfır
    this.ham[4] = 0
    this.ham[5] = 0
    this.ham[6] = 0
  }
}
