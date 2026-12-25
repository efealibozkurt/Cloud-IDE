import { beforeEach, describe, expect, it, vi } from 'vitest'

const { portOrnekleri, SahtePort } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { EventEmitter: EE } = require('events') as typeof import('events')
  const ornekler = new Map<string, SahtePortSinifi>()

  class SahtePortSinifi extends EE {
    path: string
    baudRate: number
    isOpen = false
    yazilanlar: string[] = []

    constructor(ayar: { path: string; baudRate: number }) {
      super()
      this.path = ayar.path
      this.baudRate = ayar.baudRate
      ornekler.set(ayar.path, this)
    }

    static acilamayanlar = new Set<string>()

    open(cb: (err: Error | null) => void): void {
      if (SahtePortSinifi.acilamayanlar.has(this.path)) {
        cb(new Error('Opening ' + this.path + ': File not found'))
        return
      }
      this.isOpen = true
      cb(null)
    }

    /** Kablo çekildi / kart yeniden başladı: bilerek kapatılmadan port kapanır */
    kop(): void {
      this.isOpen = false
      this.emit('close')
    }

    close(cb: (err: Error | null) => void): void {
      this.isOpen = false
      this.emit('close')
      cb(null)
    }

    write(data: string, cb: (err: Error | null) => void): void {
      this.yazilanlar.push(data)
      cb(null)
    }

    veriGonder(metin: string): void {
      this.emit('data', Buffer.from(metin, 'utf8'))
    }
  }

  return { portOrnekleri: ornekler, SahtePort: SahtePortSinifi }
})

const { listedekiPortlar } = vi.hoisted(() => ({ listedekiPortlar: new Set<string>() }))

vi.mock('serialport', () => ({
  SerialPort: Object.assign(SahtePort, {
    list: vi.fn(async () => [...listedekiPortlar].map((path) => ({ path })))
  })
}))

import { SerialService } from './SerialService'
import { DeviceLock } from './DeviceLock'

describe('SerialService tampon ve canlı dinleme', () => {
  let service: SerialService

  beforeEach(() => {
    portOrnekleri.clear()
    service = new SerialService()
  })

  it('parça parça gelen verileri satırlara bölüp tampona yazar', async () => {
    await service.open('COM3', 115200)
    const p = portOrnekleri.get('COM3')!
    p.veriGonder('Merhaba ')
    expect(service.sonSatirlar()).toEqual([])
    p.veriGonder('Dunya\r\nIkinci satir\n')

    const satirlar = service.sonSatirlar()
    expect(satirlar.map((s) => s.satir)).toEqual(['Merhaba Dunya', 'Ikinci satir'])
    expect(satirlar[0].port).toBe('COM3')
  })

  it('1000 satırlık dairesel tampon sınırını korur', async () => {
    await service.open('COM3', 115200)
    const p = portOrnekleri.get('COM3')!
    const paket = Array.from({ length: 1250 }, (_, i) => `satir-${i}`).join('\n') + '\n'
    p.veriGonder(paket)

    const son = service.sonSatirlar({ limit: 300 })
    expect(son).toHaveLength(300)
    expect(son[0].satir).toBe('satir-950')
    expect(son[299].satir).toBe('satir-1249')
  })

  it('port filtresi ve tamponuTemizle doğru çalışır', async () => {
    await service.open('COM3', 115200)
    await service.open('COM4', 9600)
    portOrnekleri.get('COM3')!.veriGonder('port3-a\nport3-b\n')
    portOrnekleri.get('COM4')!.veriGonder('port4-a\n')

    expect(service.sonSatirlar({ port: 'COM4' }).map((s) => s.satir)).toEqual(['port4-a'])

    service.tamponuTemizle('COM3')
    expect(service.sonSatirlar({ port: 'COM3' })).toEqual([])
    expect(service.sonSatirlar({ port: 'COM4' })).toHaveLength(1)

    service.tamponuTemizle()
    expect(service.sonSatirlar()).toEqual([])
  })

  it('satirBekle canlı satırları toplar, limite veya zaman aşımına göre döner', async () => {
    await service.open('COM3', 115200)
    const p = portOrnekleri.get('COM3')!

    const bekle = service.satirBekle({ port: 'COM3', sureMs: 400, enFazlaSatir: 2 })
    setTimeout(() => {
      p.veriGonder('yanit-1\nyanit-2\nyanit-3\n')
    }, 10)

    const sonuc = await bekle
    expect(sonuc.map((s) => s.satir)).toEqual(['yanit-1', 'yanit-2'])
  })

  it('satirBekle AbortSignal ile hemen iptal edilir', async () => {
    await service.open('COM3', 115200)
    const ac = new AbortController()
    const bekle = service.satirBekle({ port: 'COM3', sureMs: 3000, signal: ac.signal })
    setTimeout(() => ac.abort(), 15)
    const sonuc = await bekle
    expect(sonuc).toEqual([])
  })
})

describe('SerialService otomatik yeniden bağlanma', () => {
  let service: SerialService
  const bekle = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

  beforeEach(() => {
    portOrnekleri.clear()
    listedekiPortlar.clear()
    SahtePort.acilamayanlar.clear()
    service = new SerialService({ yoklamaMs: 20, azamiBeklemeMs: 2000 })
  })

  it('kopan port geri gelince aynı baud ile kendiliğinden açılır', async () => {
    await service.open('COM3', 9600)
    let durumOlayi = 0
    service.on('status', () => durumOlayi++)
    listedekiPortlar.clear() // kart çıkarıldı
    portOrnekleri.get('COM3')!.kop()
    expect(service.isOpen('COM3')).toBe(false)
    expect(service.yenidenBaglananlar()).toEqual(['COM3'])
    await bekle(80)
    expect(service.isOpen('COM3')).toBe(false) // port listede yokken açmayı denemez
    listedekiPortlar.add('COM3') // kart geri takıldı
    await bekle(80)
    expect(service.isOpen('COM3')).toBe(true)
    expect(service.baudAl('COM3')).toBe(9600)
    expect(service.yenidenBaglananlar()).toEqual([])
    expect(durumOlayi).toBeGreaterThanOrEqual(2)
    await service.closeAll()
  })

  it('port listede olup henüz açılamıyorsa denemeye devam eder', async () => {
    await service.open('COM4', 115200)
    portOrnekleri.get('COM4')!.kop()
    listedekiPortlar.add('COM4')
    SahtePort.acilamayanlar.add('COM4') // sürücü henüz hazır değil
    await bekle(80)
    expect(service.isOpen('COM4')).toBe(false)
    expect(service.yenidenBaglananlar()).toEqual(['COM4'])
    SahtePort.acilamayanlar.delete('COM4')
    await bekle(80)
    expect(service.isOpen('COM4')).toBe(true)
    await service.closeAll()
  })

  it('bilerek kapatılan port beklenmez; bekleyen port close ile bırakılır (Beklemeyi durdur)', async () => {
    await service.open('COM5', 115200)
    await service.close('COM5')
    expect(service.yenidenBaglananlar()).toEqual([])
    await service.open('COM5', 115200)
    portOrnekleri.get('COM5')!.kop()
    expect(service.yenidenBaglananlar()).toEqual(['COM5'])
    await service.close('COM5')
    expect(service.yenidenBaglananlar()).toEqual([])
    listedekiPortlar.add('COM5')
    await bekle(60)
    expect(service.isOpen('COM5')).toBe(false)
  })

  it('azami bekleme süresi dolunca vazgeçer', async () => {
    service = new SerialService({ yoklamaMs: 20, azamiBeklemeMs: 50 })
    await service.open('COM6', 115200)
    portOrnekleri.get('COM6')!.kop()
    await bekle(120)
    expect(service.yenidenBaglananlar()).toEqual([])
  })

  it('DeviceLock: bekleyen portu yükleme sırasında açmaz, yüklemeden sonra açar', async () => {
    const kilit = new DeviceLock(service)
    await service.open('COM7', 74880)
    portOrnekleri.get('COM7')!.kop()
    listedekiPortlar.add('COM7')
    let yuklemeSirasindaAcikti = true
    await kilit.runUpload('COM7', async () => {
      await bekle(80) // yoklama bu sırada portu kapmamalı
      yuklemeSirasindaAcikti = service.isOpen('COM7')
      return true
    })
    expect(yuklemeSirasindaAcikti).toBe(false)
    expect(service.isOpen('COM7')).toBe(true)
    expect(service.baudAl('COM7')).toBe(74880)
    await service.closeAll()
  })

  it('DeviceLock: yüklemeden sonra port hemen açılamazsa (yerel USB yeniden başlıyor) beklemeye alır', async () => {
    const kilit = new DeviceLock(service)
    await service.open('COM8', 115200)
    await kilit.runUpload('COM8', async () => {
      SahtePort.acilamayanlar.add('COM8') // kart yeniden numaralanıyor
      return true
    })
    expect(service.isOpen('COM8')).toBe(false)
    expect(service.yenidenBaglananlar()).toEqual(['COM8'])
    listedekiPortlar.add('COM8')
    SahtePort.acilamayanlar.delete('COM8')
    await bekle(80)
    expect(service.isOpen('COM8')).toBe(true)
    await service.closeAll()
  })
})
