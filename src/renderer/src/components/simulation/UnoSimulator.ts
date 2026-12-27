import {
  AVRUSART,
  AVRIOPort,
  AVRTimer,
  CPU,
  PinState,
  avrInstruction,
  portBConfig,
  portCConfig,
  portDConfig,
  timer0Config,
  timer1Config,
  timer2Config,
  usart0Config
} from 'avr8js'
import { intelHexCoz } from '@shared/avrHex'

/** Arduino Uno (ATmega328P) pin → port/bit eşlemesi */
export const UNO_PIN_ESLESMESI: Record<string, { port: 'B' | 'C' | 'D'; bit: number }> = {
  D0: { port: 'D', bit: 0 },
  D1: { port: 'D', bit: 1 },
  D2: { port: 'D', bit: 2 },
  D3: { port: 'D', bit: 3 },
  D4: { port: 'D', bit: 4 },
  D5: { port: 'D', bit: 5 },
  D6: { port: 'D', bit: 6 },
  D7: { port: 'D', bit: 7 },
  D8: { port: 'B', bit: 0 },
  D9: { port: 'B', bit: 1 },
  D10: { port: 'B', bit: 2 },
  D11: { port: 'B', bit: 3 },
  D12: { port: 'B', bit: 4 },
  D13: { port: 'B', bit: 5 },
  A0: { port: 'C', bit: 0 },
  A1: { port: 'C', bit: 1 },
  A2: { port: 'C', bit: 2 },
  A3: { port: 'C', bit: 3 },
  A4: { port: 'C', bit: 4 },
  A5: { port: 'C', bit: 5 }
}

export interface UnoPinDurumu {
  /** Çıkış yüksek (veya PWM örneklemesinde o an yüksek) */
  yuksek: boolean
  /** Çıkış düşük */
  dusuk: boolean
  /** Pin çıkış olarak yapılandırılmış */
  cikis: boolean
  /** Pin giriş olarak yapılandırılmış */
  giris: boolean
}

/**
 * Arduino Uno için avr8js tabanlı gerçek AVR simülatörü.
 * Derlenmiş Intel HEX'i ATmega328P olarak çalıştırır; dijital pin durumlarını
 * ve seri port TX etkinliğini dışarı verir. Harici butonlar `setPinLevels` ile
 * pin giriş seviyelerine yansıtılır.
 */
export class UnoSimulator {
  private cpu: CPU
  private portlar: Record<'B' | 'C' | 'D', AVRIOPort>
  private usart: AVRUSART
  private sonSeviyeler: Record<string, boolean> = {}
  /** Seri porta yazılan toplam bayt (TX etkinliği göstergesi için) */
  txSayisi = 0

  constructor(hexMetin: string) {
    const progMem = new Uint16Array(32 * 1024)
    this.cpu = new CPU(progMem, 2048)
    const baytlar = intelHexCoz(hexMetin, this.cpu.progBytes.length)
    this.cpu.progBytes.set(baytlar.subarray(0, this.cpu.progBytes.length))
    this.portlar = {
      B: new AVRIOPort(this.cpu, portBConfig),
      C: new AVRIOPort(this.cpu, portCConfig),
      D: new AVRIOPort(this.cpu, portDConfig)
    }
    new AVRTimer(this.cpu, timer0Config)
    new AVRTimer(this.cpu, timer1Config)
    new AVRTimer(this.cpu, timer2Config)
    this.usart = new AVRUSART(this.cpu, usart0Config, 16_000_000)
    this.usart.onByteTransmit = () => {
      this.txSayisi++
    }
    // Boşta girişler pull-up'lı kabul edilir; buton bağlantıları ayrıca uygulanır
    const varsayilan = Object.fromEntries(Object.keys(UNO_PIN_ESLESMESI).map((p) => [p, true]))
    this.setPinLevels(varsayilan)
  }

  /** Pin giriş seviyelerini uygular (true = yüksek). Değişmeyenler için yazma yapılmaz. */
  setPinLevels(seviyeler: Record<string, boolean>): void {
    for (const [pin, deger] of Object.entries(seviyeler)) {
      if (this.sonSeviyeler[pin] === deger) continue
      const eslesme = UNO_PIN_ESLESMESI[pin]
      if (!eslesme) continue
      this.sonSeviyeler[pin] = deger
      this.portlar[eslesme.port].setPin(eslesme.bit, deger)
    }
  }

  /** Belirtilen çevrim sayısı kadar CPU'yu çalıştırır */
  runFor(cevrim: number): void {
    const hedef = this.cpu.cycles + Math.max(0, Math.floor(cevrim))
    while (this.cpu.cycles < hedef) {
      avrInstruction(this.cpu)
      this.cpu.tick()
    }
  }

  /** Pinin anlık durumu (çıkış/giriş + yüksek/düşük) */
  pinDurumu(pinId: string): UnoPinDurumu {
    const eslesme = UNO_PIN_ESLESMESI[pinId]
    if (!eslesme) return { yuksek: false, dusuk: false, cikis: false, giris: false }
    const durum = this.portlar[eslesme.port].pinState(eslesme.bit)
    const cikis = durum === PinState.High || durum === PinState.Low
    return {
      yuksek: durum === PinState.High,
      dusuk: durum === PinState.Low,
      cikis,
      giris: !cikis
    }
  }

  /** CPU'nun toplam çalıştırdığı çevrim sayısı (test/ölçüm için) */
  get cevrimSayisi(): number {
    return this.cpu.cycles
  }
}
