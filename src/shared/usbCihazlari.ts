/**
 * USB üzerinden bağlanan bilinen programlayıcı / hata ayıklayıcı (debugger) cihazları.
 *
 * Bu cihazlar seri port oluşturmaz; `serialport` listesinde ve kart/yükleme portu
 * seçicide görünmezler. Buna karşın USB VID/PID'leri bilindiği için Cloud IDE
 * bunları USB cihazı olarak tanıyıp kullanıcıya adı, türü ve USB yolu ile bildirir.
 */

export type UsbCihazTuru = 'programlayici' | 'debugger'

export interface UsbCihazTanimi {
  /** USB üretici kimliği (4 haneli büyük harf onaltılık) */
  vid: string
  /** USB ürün kimliği (4 haneli büyük harf onaltılık) */
  pid: string
  /** Kullanıcıya gösterilen ad */
  ad: string
  /** Ne işe yaradığına dair kısa açıklama */
  aciklama: string
  tur: UsbCihazTuru
}

export interface UsbCihazi {
  /** USB veri yolu numarası (Linux sysfs busnum); bilinmiyorsa null */
  bus: number | null
  /** Fiziksel USB yolu, ör. "3-9" (Linux sysfs cihaz adı) */
  yol: string
  vendorId: string
  productId: string
  /** Cihazın kendisi tarafından bildirilen ürün adı (sysfs product) */
  urunAdi?: string
  uretici?: string
  seriNo?: string
  /** Bilinen cihaz tablosundaki tanım; bilinmeyen bir USB cihazıysa null */
  tanim: UsbCihazTanimi | null
}

const TABLO: UsbCihazTanimi[] = [
  {
    vid: '0483',
    pid: '3748',
    ad: 'ST-Link V2 programlayıcı',
    aciklama: 'STM32/STM8 kartları için USB programlayıcı ve hata ayıklayıcı. Seri port oluşturmaz; yükleme portu olarak görünmez.',
    tur: 'programlayici'
  },
  {
    vid: '0483',
    pid: '374B',
    ad: 'ST-Link V2-1 (Nucleo/Discovery)',
    aciklama: 'Nucleo ve Discovery kartlarındaki tümleşik ST-Link/V2-1 programlayıcı. Seri port oluşturmaz.',
    tur: 'programlayici'
  },
  {
    vid: '0483',
    pid: '374E',
    ad: 'ST-Link V3 programlayıcı',
    aciklama: 'STM32 kartları için USB programlayıcı ve hata ayıklayıcı. Seri port oluşturmaz.',
    tur: 'programlayici'
  },
  {
    vid: '0483',
    pid: '374F',
    ad: 'ST-Link V3 programlayıcı',
    aciklama: 'STM32 kartları için USB programlayıcı ve hata ayıklayıcı. Seri port oluşturmaz.',
    tur: 'programlayici'
  },
  {
    vid: '0483',
    pid: '3752',
    ad: 'ST-Link V3 (modül)',
    aciklama: 'ST-Link V3 modülü; programlayıcı/hata ayıklayıcı. Seri port oluşturmaz.',
    tur: 'programlayici'
  },
  {
    vid: '0483',
    pid: '3754',
    ad: 'ST-Link V3 (modül)',
    aciklama: 'ST-Link V3 modülü; programlayıcı/hata ayıklayıcı. Seri port oluşturmaz.',
    tur: 'programlayici'
  },
  {
    vid: '1366',
    pid: '0101',
    ad: 'SEGGER J-Link',
    aciklama: 'SEGGER J-Link JTAG/SWD hata ayıklayıcı. Seri port oluşturmaz.',
    tur: 'debugger'
  },
  {
    vid: '1366',
    pid: '0105',
    ad: 'SEGGER J-Link',
    aciklama: 'SEGGER J-Link JTAG/SWD hata ayıklayıcı. Seri port oluşturmaz.',
    tur: 'debugger'
  },
  {
    vid: '0D28',
    pid: '0204',
    ad: 'CMSIS-DAP debugger',
    aciklama: 'ARM CMSIS-DAP / DAPLink hata ayıklayıcı. Seri port oluşturmaz.',
    tur: 'debugger'
  },
  {
    vid: '16C0',
    pid: '05DC',
    ad: 'USBasp programlayıcı',
    aciklama: 'AVR kartları için USBasp ISP programlayıcı. Seri port oluşturmaz.',
    tur: 'programlayici'
  },
  {
    vid: '1781',
    pid: '0C9F',
    ad: 'USBtinyISP programlayıcı',
    aciklama: 'AVR kartları için USBtinyISP programlayıcı. Seri port oluşturmaz.',
    tur: 'programlayici'
  },
  {
    vid: '03EB',
    pid: '2104',
    ad: 'AVRISP mkII programlayıcı',
    aciklama: 'Atmel AVRISP mkII ISP programlayıcı. Seri port oluşturmaz.',
    tur: 'programlayici'
  },
  {
    vid: '03EB',
    pid: '2141',
    ad: 'Atmel-ICE debugger',
    aciklama: 'Atmel-ICE hata ayıklayıcı/programlayıcı. Seri port oluşturmaz.',
    tur: 'debugger'
  },
  {
    vid: '0483',
    pid: 'DF11',
    ad: 'STM32 DFU yükleyici',
    aciklama: 'STM32 DFU bootloader modu; USB yükleme için DFU aracı gerekir. Seri port oluşturmaz.',
    tur: 'programlayici'
  }
]

function normalizeKimlik(deger: string | undefined): string {
  return (deger ?? '')
    .replace(/^0x/i, '')
    .replace(/[^0-9a-f]/gi, '')
    .toUpperCase()
    .padStart(4, '0')
}

/** USB VID/PID'den bilinen programlayıcı/debugger tanımını bulur; bilinmiyorsa null. */
export function usbCihaziBul(vendorId: string | undefined, productId: string | undefined): UsbCihazTanimi | null {
  if (!vendorId || !productId) return null
  const v = normalizeKimlik(vendorId)
  const p = normalizeKimlik(productId)
  return TABLO.find((t) => t.vid === v && t.pid === p) ?? null
}

/** Bir USB cihazını listede/state'te ayırt etmek için anahtar (VID:PID@yol). */
export function usbCihaziAnahtari(cihaz: Pick<UsbCihazi, 'vendorId' | 'productId' | 'yol'>): string {
  return `${cihaz.vendorId}:${cihaz.productId}@${cihaz.yol}`
}

/** Kullanıcıya gösterilecek ad: bilinen tanım → cihazın ürün adı → VID:PID. */
export function usbCihaziGorunenAd(
  cihaz: Pick<UsbCihazi, 'tanim' | 'urunAdi' | 'vendorId' | 'productId'>
): string {
  return cihaz.tanim?.ad ?? cihaz.urunAdi ?? `USB cihazı ${cihaz.vendorId}:${cihaz.productId}`
}

/** Bilinen tüm USB cihaz tanımlarının kopyası (belge/test amaçlı). */
export function usbCihazTanimlari(): UsbCihazTanimi[] {
  return TABLO.map((t) => ({ ...t }))
}

/** USB'den tanınan cihaz bir ST-Link programlayıcı mı (hedef MCU sorgulanabilir)? */
export function stlinkMi(cihaz: Pick<UsbCihazi, 'vendorId' | 'productId'>): boolean {
  return cihaz.vendorId === '0483' && ['3748', '374B', '374E', '374F', '3752', '3754'].includes(cihaz.productId)
}

/** USB'den tanınan cihaz STM32 DFU bootloader mi? (ST-Link yokken DFU ile yükleme için) */
export function dfuMi(cihaz: Pick<UsbCihazi, 'vendorId' | 'productId'>): boolean {
  return cihaz.vendorId === '0483' && cihaz.productId === 'DF11'
}
