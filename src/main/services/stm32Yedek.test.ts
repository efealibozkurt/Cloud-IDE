import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { ArduinoCliService } from './ArduinoCliService'
import type { SettingsService } from './SettingsService'

interface Cagri {
  komut: string
  args: string[]
}

describe('STM32 yükleme öncesi Flash yedeği', () => {
  let dizin: string
  let servis: ArduinoCliService
  let cagrilar: Cagri[]

  beforeEach(async () => {
    dizin = await mkdtemp(join(tmpdir(), 'stm32-yedek-test-'))
    cagrilar = []
    servis = new ArduinoCliService(dizin, {} as SettingsService)
    // Test için arduino-cli ortamı ve st-flash süreç çağrısı taklit edilir
    ;(servis as unknown as { ortam: { dataDir: string } }).ortam = { dataDir: join(dizin, 'arduino-cli-data') }
    const derleme = join(dizin, 'arduino-cli-data', 'stm32-derleme', 'Demo')
    await mkdir(derleme, { recursive: true })
    await writeFile(join(derleme, 'Demo.ino.bin'), Buffer.from([1, 2, 3, 4]))
    ;(servis as unknown as { surecIzle: (k: string, a: string[]) => Promise<{ stdout: string; stderr: string; kod: number }> }).surecIzle =
      async (komut: string, args: string[]) => {
        cagrilar.push({ komut, args })
        if (args[0] === 'read') {
          await writeFile(args[1], Buffer.alloc(1024 * 1024, 0xaa))
          return { stdout: 'read ok', stderr: '', kod: 0 }
        }
        return { stdout: 'Flash written and verified! jolly good!', stderr: '', kod: 0 }
      }
  })

  afterEach(async () => {
    await rm(dizin, { recursive: true, force: true })
  })

  it('yazmadan önce 1 MB Flash yedeği okur, sonra yazar', async () => {
    const sonuc = await (servis as unknown as { stm32Yukle: (s: string, f: string, o: string, l?: (x: string) => void) => Promise<{ success: boolean }> }).stm32Yukle(
      '/tmp/proje/Demo',
      'STMicroelectronics:stm32:GenF4:pnum=BLACK_F407VG',
      'op-1',
      () => {}
    )
    expect(sonuc.success).toBe(true)
    expect(cagrilar).toHaveLength(2)
    expect(cagrilar[0]).toMatchObject({ komut: 'st-flash', args: ['read', expect.any(String), '0x08000000', '0x100000'] })
    expect(cagrilar[1].args).toEqual(['--reset', 'write', expect.stringContaining('Demo.ino.bin'), '0x08000000'])
    // Yedek dosyası kalıcı dizinde ve 1 MB
    const yedekler = await servis.stm32Yedekleri()
    expect(yedekler).toHaveLength(1)
    expect(yedekler[0].dosya).toMatch(/^stm32f407-yedek-\d{8}-\d{6}(?:-\d+)?\.bin$/)
    expect(yedekler[0].boyut).toBe(1024 * 1024)
    const dosyalar = await readdir(join(dizin, 'stm32-yedek'))
    expect(dosyalar).toEqual([yedekler[0].dosya])
  })

  it('yedek alınamazsa karta yazmaz ve hata döner', async () => {
    ;(servis as unknown as { surecIzle: (k: string, a: string[]) => Promise<{ stdout: string; stderr: string; kod: number }> }).surecIzle =
      async (komut: string, args: string[]) => {
        cagrilar.push({ komut, args })
        return { stdout: '', stderr: 'read error: target not responding', kod: 1 }
      }
    const sonuc = await (servis as unknown as { stm32Yukle: (s: string, f: string, o: string) => Promise<{ success: boolean; topLevelError?: string }> }).stm32Yukle('/tmp/proje/Demo', 'STMicroelectronics:stm32:GenF4:pnum=BLACK_F407VG', 'op-2')
    expect(sonuc.success).toBe(false)
    expect(sonuc.topLevelError).toContain('yedeği alınamadı')
    // read dışında write çağrısı yok
    expect(cagrilar.filter((c) => c.args.includes('write'))).toHaveLength(0)
    expect(await servis.stm32Yedekleri()).toHaveLength(0)
  })

  it('başka STM32 ailesinde (F103 BluePill) kendi Flash boyutu kadar yedek alır', async () => {
    // F103 için okuma 64 KB olmalı; test mock'u 1 MB yazsa da dosya en az 64 KB olur
    const sonuc = await (servis as unknown as { stm32Yukle: (s: string, f: string, o: string) => Promise<{ success: boolean }> }).stm32Yukle(
      '/tmp/proje/Demo',
      'STMicroelectronics:stm32:GenF1:pnum=BLUEPILL_F103C8',
      'op-f103'
    )
    expect(sonuc.success).toBe(true)
    expect(cagrilar[0].args[3]).toBe('0x10000')
    const yedekler = await servis.stm32Yedekleri()
    expect(yedekler[0].dosya).toMatch(/^stm32f103-yedek-\d{8}-\d{6}(?:-\d+)?\.bin$/)
  })

  it('en yeni yedeği geri yükler; dosya adı verilirse onu seçer', async () => {
    // iki farklı yedek oluştur
    const yedekDizini = join(dizin, 'stm32-yedek')
    await mkdir(yedekDizini, { recursive: true })
    await writeFile(join(yedekDizini, 'stm32f407-yedek-20261227-101010.bin'), Buffer.alloc(1024 * 1024, 1))
    await writeFile(join(yedekDizini, 'stm32f407-yedek-20261228-111111.bin'), Buffer.alloc(1024 * 1024, 2))
    const liste = await servis.stm32Yedekleri()
    expect(liste).toHaveLength(2)

    const sonuc = await servis.stm32YedekGeriYukle('op-3')
    expect(sonuc.success).toBe(true)
    expect(cagrilar[0].args).toEqual(['--reset', 'write', expect.stringContaining('20261228-111111'), '0x08000000'])
    expect(sonuc.log).toContain('Geri yüklenen yedek')

    const eski = await servis.stm32YedekGeriYukle('op-4', 'stm32f407-yedek-20261227-101010.bin')
    expect(eski.success).toBe(true)
    expect(cagrilar[1].args[2]).toContain('20261227-101010')
  })

  it('yedek yoksa hata döner', async () => {
    const sonuc = await servis.stm32YedekGeriYukle('op-5')
    expect(sonuc.success).toBe(false)
    expect(sonuc.topLevelError).toContain('yedeği bulunamadı')
  })

  it('geçersiz dosya adını yedeğe kabul etmez', async () => {
    const sonuc = await servis.stm32YedekGeriYukle('op-6', '../settings.json')
    expect(sonuc.success).toBe(false)
  })
})
