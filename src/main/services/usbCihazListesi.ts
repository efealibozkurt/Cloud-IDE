import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { usbCihaziBul, type UsbCihazi } from '@shared/usbCihazlari'

/** Linux'ta USB cihazlarının sysfs kökü */
export const VARSAYILAN_USB_SYSFS = '/sys/bus/usb/devices'

async function sysfsOku(dosya: string): Promise<string | undefined> {
  try {
    const deger = (await readFile(dosya, 'utf8')).replace(/\0/g, '').trim()
    return deger.length > 0 ? deger : undefined
  } catch {
    return undefined
  }
}

/** Yazdırılamayan/binary seri numaralarını gizle (bazı cihazlar ham bayt yazar) */
function yazdirilabilir(metin: string | undefined): string | undefined {
  if (!metin) return undefined
  return /^[\x20-\x7E]+$/.test(metin) ? metin : undefined
}

/**
 * USB üzerinden bağlı cihazları listeler; seri port oluşturmayan programlayıcı ve
 * hata ayıklayıcıları da (ör. ST-Link V2) VID/PID'leriyle tanır.
 *
 * Linux'ta /sys/bus/usb/devices kullanılır. Diğer platformlarda (şimdilik) boş liste
 * döner; test için sysfsKok parametresi geçilebilir.
 */
export async function usbCihazlariniListele(sysfsKok: string = VARSAYILAN_USB_SYSFS): Promise<UsbCihazi[]> {
  if (sysfsKok === VARSAYILAN_USB_SYSFS && process.platform !== 'linux') return []
  let adlar: string[]
  try {
    adlar = await readdir(sysfsKok)
  } catch {
    return []
  }
  const cihazlar: UsbCihazi[] = []
  for (const ad of adlar) {
    // Arayüzler ("3-9:1.0") ve kök hub'lar ("usb3") cihaz kaydı değildir
    if (ad.includes(':') || ad.startsWith('usb')) continue
    const dizin = join(sysfsKok, ad)
    const vid = await sysfsOku(join(dizin, 'idVendor'))
    const pid = await sysfsOku(join(dizin, 'idProduct'))
    if (!vid || !pid) continue
    const busMetni = await sysfsOku(join(dizin, 'busnum'))
    const bus = busMetni && /^\d+$/.test(busMetni) ? Number(busMetni) : null
    cihazlar.push({
      bus,
      yol: ad,
      vendorId: vid.toUpperCase(),
      productId: pid.toUpperCase(),
      urunAdi: await sysfsOku(join(dizin, 'product')),
      uretici: await sysfsOku(join(dizin, 'manufacturer')),
      seriNo: yazdirilabilir(await sysfsOku(join(dizin, 'serial'))),
      tanim: usbCihaziBul(vid, pid)
    })
  }
  return cihazlar.sort(
    (a, b) => (a.bus ?? 999) - (b.bus ?? 999) || a.yol.localeCompare(b.yol, 'en', { numeric: true })
  )
}
