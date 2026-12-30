import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtemp, mkdir, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { ArduinoCliService } from './ArduinoCliService'
import type { SettingsService } from './SettingsService'

describe('STM32 DFU yükleme', () => {
  let dizin: string
  let servis: ArduinoCliService
  let cagrilar: Array<{ komut: string; args: string[] }>

  beforeEach(async () => {
    dizin = await mkdtemp(join(tmpdir(), 'stm32-dfu-test-'))
    cagrilar = []
    servis = new ArduinoCliService(dizin, {} as SettingsService)
    ;(servis as unknown as { ortam: { dataDir: string } }).ortam = { dataDir: join(dizin, 'arduino-cli-data') }
    const derleme = join(dizin, 'arduino-cli-data', 'stm32-derleme', 'Demo')
    await mkdir(derleme, { recursive: true })
    await writeFile(join(derleme, 'Demo.ino.bin'), Buffer.from([1, 2, 3, 4]))
  })

  afterEach(async () => {
    await rm(dizin, { recursive: true, force: true })
  })

  it('dfu: portuyla dfu-util -a 0 -s 0x08000000:leave -D <bin> çalıştırır', async () => {
    ;(servis as unknown as { surecIzle: (k: string, a: string[]) => Promise<{ stdout: string; stderr: string; kod: number }> }).surecIzle =
      async (komut: string, args: string[]) => {
        cagrilar.push({ komut, args })
        return { stdout: 'Download done.', stderr: '', kod: 0 }
      }
    const sonuc = await servis.upload('/tmp/proje/Demo', 'STMicroelectronics:stm32:GenF4:pnum=BLACK_F407VG', 'dfu:3-9', 'op-dfu', () => {})
    expect(sonuc.success).toBe(true)
    expect(cagrilar).toHaveLength(1)
    expect(cagrilar[0].komut).toBe('dfu-util')
    expect(cagrilar[0].args.slice(0, 5)).toEqual(['-a', '0', '-s', '0x08000000:leave', '-D'])
    expect(cagrilar[0].args[5]).toContain('Demo.ino.bin')
  })

  it('dfu-util yoksa kurulum ipucu içeren hata döner', async () => {
    ;(servis as unknown as { surecIzle: (k: string, a: string[]) => Promise<{ stdout: string; stderr: string; kod: number }> }).surecIzle =
      async () => {
        const hata = new Error('spawn dfu-util ENOENT') as NodeJS.ErrnoException
        hata.code = 'ENOENT'
        throw hata
      }
    const sonuc = await servis.upload('/tmp/proje/Demo', 'STMicroelectronics:stm32:GenF4:pnum=BLACK_F407VG', 'dfu:3-9', 'op-dfu2', () => {})
    expect(sonuc.success).toBe(false)
    expect(sonuc.topLevelError).toContain('dnf install dfu-util')
  })
})
