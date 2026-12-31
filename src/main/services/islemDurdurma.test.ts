import { describe, expect, it } from 'vitest'
import { ArduinoCliService, OperationCancelledError } from './ArduinoCliService'

/** Servisin sınanan iki yüzü: özel çalıştırıcı `surecIzle` ve `cancelOperation` */
interface Izleyici {
  cancelOperation(operationId: string): boolean
  surecIzle(komut: string, args: string[], operationId: string, onLog?: (satir: string) => void): Promise<unknown>
}

const yeniServis = (): Izleyici => new ArduinoCliService('', {} as never) as unknown as Izleyici

const yasiyor = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

// arduino-cli gibi davranır: çıktısını paylaşmayan bir alt süreç (esptool) başlatıp bekler
const ALT_SURECLI = `
const alt = require('child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore' })
console.log(alt.pid)
setTimeout(() => {}, 30000)
`

describe('derleme/yükleme durdurma', () => {
  it('süreci alt süreçleriyle birlikte kapatır', async () => {
    const servis = yeniServis()
    let altPid = 0
    const sonuc = servis.surecIzle(process.execPath, ['-e', ALT_SURECLI], 'islem-1', (satir) => (altPid = Number(satir)))
    await expect.poll(() => altPid, { timeout: 10_000 }).toBeGreaterThan(0)

    expect(servis.cancelOperation('islem-1')).toBe(true)
    await expect(sonuc).rejects.toBeInstanceOf(OperationCancelledError)
    await expect.poll(() => yasiyor(altPid), { timeout: 10_000 }).toBe(false)
  }, 30_000)

  it('süreç başlamadan gelen durdurma isteğinde hiç başlatmaz', async () => {
    const servis = yeniServis()
    expect(servis.cancelOperation('islem-2')).toBe(false)
    await expect(servis.surecIzle('olmayan-komut', [], 'islem-2')).rejects.toBeInstanceOf(OperationCancelledError)
  })
})
