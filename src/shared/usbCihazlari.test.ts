import { describe, expect, it } from 'vitest'
import { stlinkMi, usbCihaziAnahtari, usbCihaziBul, usbCihaziGorunenAd, usbCihazTanimlari } from './usbCihazlari'

describe('usbCihazlari', () => {
  it('ST-Link V2 (0483:3748) programlayıcı olarak tanınır', () => {
    const tanim = usbCihaziBul('0483', '3748')
    expect(tanim).not.toBeNull()
    expect(tanim?.ad).toBe('ST-Link V2 programlayıcı')
    expect(tanim?.tur).toBe('programlayici')
    expect(tanim?.aciklama).toContain('Seri port oluşturmaz')
  })

  it('kimliklerde büyük/küçük harf, 0x öneki ve eksik sıfır tolere edilir', () => {
    expect(usbCihaziBul('0x483', '0x3748')?.ad).toBe('ST-Link V2 programlayıcı')
    expect(usbCihaziBul('483', '3748')?.ad).toBe('ST-Link V2 programlayıcı')
    expect(usbCihaziBul('0483', '374b')?.ad).toBe('ST-Link V2-1 (Nucleo/Discovery)')
    expect(usbCihaziBul('1366', '0101')?.tur).toBe('debugger')
    expect(usbCihaziBul('16c0', '05dc')?.ad).toBe('USBasp programlayıcı')
  })

  it('bilinmeyen cihazda null döner; görünen ad ürün adına ya da VID:PID karesine düşer', () => {
    expect(usbCihaziBul('046d', 'c52b')).toBeNull()
    expect(usbCihaziBul(undefined, '3748')).toBeNull()
    expect(usbCihaziBul('0483', undefined)).toBeNull()
    expect(
      usbCihaziGorunenAd({ tanim: null, urunAdi: 'USB Receiver', vendorId: '046D', productId: 'C52B' })
    ).toBe('USB Receiver')
    expect(usbCihaziGorunenAd({ tanim: null, vendorId: '1234', productId: 'ABCD' })).toBe('USB cihazı 1234:ABCD')
    expect(
      usbCihaziGorunenAd({
        tanim: usbCihaziBul('0483', '3748'),
        urunAdi: 'STM32 STLink',
        vendorId: '0483',
        productId: '3748'
      })
    ).toBe('ST-Link V2 programlayıcı')
  })

  it('cihaz anahtarı VID:PID@yol biçimindedir ve tanım tablosu boş değildir', () => {
    expect(usbCihaziAnahtari({ vendorId: '0483', productId: '3748', yol: '3-9' })).toBe('0483:3748@3-9')
    expect(usbCihazTanimlari().length).toBeGreaterThanOrEqual(10)
  })

  it('ST-Link ailesi (0483, 3748/374b/374e/374f/3752/3754) stlinkMi ile tanınır', () => {
    expect(stlinkMi({ vendorId: '0483', productId: '3748' })).toBe(true)
    expect(stlinkMi({ vendorId: '0483', productId: '374B' })).toBe(true)
    expect(stlinkMi({ vendorId: '0483', productId: '374E' })).toBe(true)
    expect(stlinkMi({ vendorId: '0483', productId: 'DF11' })).toBe(false)
    expect(stlinkMi({ vendorId: '1366', productId: '0101' })).toBe(false)
  })
})
