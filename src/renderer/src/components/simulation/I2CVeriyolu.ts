import type { AVRTWI, TWIEventHandler } from 'avr8js'

/** TWI (I2C) hattına bağlanan sanal aygıtların ortak arayüzü */
export interface I2CCihazi {
  /** 7 bit I2C adresleri (ör. BME280 için 0x76, 0x77) */
  adresler: number[]
  /** Aygıta yazılan bayt (register yazımı) */
  yaz(register: number, deger: number): void
  /** Aygıttan okunan bayt */
  oku(register: number): number
}

/**
 * avr8js TWI master'ının olaylarını sanal I2C aygıtlarına yönlendirir.
 * Wire kütüphanesi `write(reg)` + tekrar başlangıç + `read(n)` yaptığında
 * register işaretçisi korunur; birden fazla baytlık okuma/yazma desteklenir.
 */
export class I2CVeriyolu implements TWIEventHandler {
  private cihazlar: I2CCihazi[] = []
  private aktif: I2CCihazi | null = null
  private ilkBayt = true
  private isaretci = 0

  constructor(private twi: AVRTWI) {}

  cihazEkle(cihaz: I2CCihazi): void {
    if (!this.cihazlar.includes(cihaz)) this.cihazlar.push(cihaz)
  }

  cihazKaldir(cihaz: I2CCihazi): void {
    this.cihazlar = this.cihazlar.filter((c) => c !== cihaz)
    if (this.aktif === cihaz) this.aktif = null
  }

  cihazlariTemizle(): void {
    this.cihazlar = []
    this.aktif = null
  }

  start(): void {
    this.twi.completeStart()
  }

  stop(): void {
    this.aktif = null
    this.twi.completeStop()
  }

  connectToSlave(addr: number, write: boolean): void {
    this.aktif = this.cihazlar.find((c) => c.adresler.includes(addr)) ?? null
    this.ilkBayt = true
    // Okuma isteğinde register işaretçisi önceki yazma işleminden korunur
    if (this.aktif && write) {
      // yeni yazma işlemi: ilk bayt register adresi olacak
    }
    this.twi.completeConnect(Boolean(this.aktif))
  }

  writeByte(value: number): void {
    if (!this.aktif) {
      this.twi.completeWrite(false)
      return
    }
    if (this.ilkBayt) {
      this.isaretci = value & 0xff
      this.ilkBayt = false
      this.twi.completeWrite(true)
      return
    }
    this.aktif.yaz(this.isaretci, value & 0xff)
    this.isaretci = (this.isaretci + 1) & 0xff
    this.twi.completeWrite(true)
  }

  readByte(): void {
    if (!this.aktif) {
      this.twi.completeRead(0xff)
      return
    }
    const deger = this.aktif.oku(this.isaretci) & 0xff
    this.isaretci = (this.isaretci + 1) & 0xff
    this.twi.completeRead(deger)
  }
}
