import { afterEach, describe, expect, it } from 'vitest'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { usbCihazlariniListele } from './usbCihazListesi'

describe('usbCihazlariniListele (sysfs)', () => {
  let kok: string | null = null

  afterEach(async () => {
    if (kok) await rm(kok, { recursive: true, force: true })
    kok = null
  })

  async function sysfsKur(): Promise<string> {
    kok = await mkdtemp(join(tmpdir(), 'cloudide-usb-'))
    // Gerçek bir ST-Link V2 kaydı
    const cihaz = join(kok, '3-9')
    await mkdir(cihaz, { recursive: true })
    await writeFile(join(cihaz, 'idVendor'), '0483\n')
    await writeFile(join(cihaz, 'idProduct'), '3748\n')
    await writeFile(join(cihaz, 'product'), 'STM32 STLink\n')
    await writeFile(join(cihaz, 'manufacturer'), 'STMicroelectronics\n')
    await writeFile(join(cihaz, 'busnum'), '3\n')
    // Bazı cihazlarda seri numarası ham bayt içerir; gösterilmemeli
    await writeFile(join(cihaz, 'serial'), Buffer.from([0x57, 0xff, 0x71, 0x0a]))
    // Arayüz ve kök hub cihaz sayılmamalı
    await mkdir(join(kok, '3-9:1.0'), { recursive: true })
    await writeFile(join(kok, '3-9:1.0', 'idVendor'), '0483\n')
    await mkdir(join(kok, 'usb3'), { recursive: true })
    await writeFile(join(kok, 'usb3', 'idVendor'), '1d6b\n')
    await writeFile(join(kok, 'usb3', 'idProduct'), '0002\n')
    return kok
  }

  it('ST-Link V2 cihazını sysfs alanlarıyla ve tanımıyla okur; arayüz/kök hub atlanır', async () => {
    const liste = await usbCihazlariniListele(await sysfsKur())
    expect(liste).toHaveLength(1)
    expect(liste[0]).toMatchObject({
      bus: 3,
      yol: '3-9',
      vendorId: '0483',
      productId: '3748',
      urunAdi: 'STM32 STLink',
      uretici: 'STMicroelectronics'
    })
    expect(liste[0].seriNo).toBeUndefined()
    expect(liste[0].tanim?.ad).toBe('ST-Link V2 programlayıcı')
  })

  it('olmayan sysfs dizininde boş liste döner', async () => {
    expect(await usbCihazlariniListele('/tmp/cloudide-olmayan-usb-sysfs-xyz')).toEqual([])
  })
})
