import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { BASLIK_ZAMAN_ASIMI_MS, ChatCompactionService, baslikTemizle } from './ChatCompactionService'
import type { SecretsService } from './SecretsService'
import type { SettingsService } from './SettingsService'

describe('baslikTemizle', () => {
  it('tırnak, nokta ve markdown işaretlerini temizler', () => {
    expect(baslikTemizle('"DHT22 ile sıcaklık okuma."')).toBe('DHT22 ile sıcaklık okuma')
    expect(baslikTemizle('**ESP32 Wi-Fi web sunucusu**')).toBe('ESP32 Wi-Fi web sunucusu')
    expect(baslikTemizle('# LED yakıp söndürme')).toBe('LED yakıp söndürme')
  })

  it('"Başlık:" önekini atar ve yalnızca ilk satırı alır', () => {
    expect(baslikTemizle('Başlık: Servo motor kontrolü\nAçıklama: bla bla')).toBe('Servo motor kontrolü')
  })

  it('düşünce bloklarını yok sayar', () => {
    expect(baslikTemizle('<think>önce düşünelim</think>\nLoRa verici kurulumu')).toBe('LoRa verici kurulumu')
  })

  it('boş ya da çok kısa çıktıda null döner', () => {
    expect(baslikTemizle('')).toBeNull()
    expect(baslikTemizle('  \n ')).toBeNull()
    expect(baslikTemizle('"."')).toBeNull()
  })

  it('çok uzun başlığı kısaltır', () => {
    const sonuc = baslikTemizle('a'.repeat(100)) ?? ''
    expect(sonuc.length).toBeLessThanOrEqual(60)
    expect(sonuc.endsWith('…')).toBe(true)
  })
})

describe('baslikUret (sahte sağlayıcı)', () => {
  const mesajlar = [
    { rol: 'kullanici', metin: 'Deneyap Mini v2 RGB LED yak' },
    { rol: 'asistan', metin: 'LED mavi yanıyor.' }
  ]
  let sunucu: Server
  let davranis: 'yanit' | 'asili' = 'yanit'
  let servis: ChatCompactionService

  beforeAll(async () => {
    sunucu = createServer((req, res) => {
      req.resume()
      req.on('end', () => {
        if (davranis === 'asili') return // hiç yanıt vermez
        res.writeHead(200, { 'Content-Type': 'text/event-stream' })
        res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: 'Başlık: "Mini v2 RGB LED"' }, finish_reason: null }] })}\n\n`)
        res.end('data: [DONE]\n\n')
      })
    })
    await new Promise<void>((r) => sunucu.listen(0, '127.0.0.1', r))
    const adres = `http://127.0.0.1:${(sunucu.address() as AddressInfo).port}/v1`
    const ayarlar: Record<string, unknown> = { aiBaseUrls: { openai: adres }, selectedModelPerProvider: { openai: 'gpt-4o' } }
    servis = new ChatCompactionService(
      { getDecryptedApiKey: () => 'k' } as unknown as SecretsService,
      { get: (k: string) => ayarlar[k], getAll: () => ayarlar } as unknown as SettingsService
    )
  })
  afterAll(() => {
    sunucu.closeAllConnections()
    sunucu.close()
  })

  it('yanıttan temiz başlık üretir', async () => {
    davranis = 'yanit'
    expect(await servis.baslikUret(mesajlar, 'openai')).toBe('Mini v2 RGB LED')
  })

  it('zaman aşımında null döner ve "kullanıcı durdurdu" yerine tek satırlık doğru uyarı yazar', async () => {
    davranis = 'asili'
    const eski = BASLIK_ZAMAN_ASIMI_MS.bulut
    BASLIK_ZAMAN_ASIMI_MS.bulut = 300
    const uyari = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(await servis.baslikUret(mesajlar, 'openai')).toBeNull()
      expect(uyari).toHaveBeenCalledTimes(1)
      expect(uyari.mock.calls[0]).toHaveLength(1)
      expect(String(uyari.mock.calls[0][0])).toMatch(/zamanında yanıt vermedi; geçici başlık korunuyor/)
      expect(String(uyari.mock.calls[0][0])).not.toMatch(/kullanıcı/)
    } finally {
      BASLIK_ZAMAN_ASIMI_MS.bulut = eski
      uyari.mockRestore()
    }
  })

  it('bulut sağlayıcıya verilen süre en az 60 sn', () => {
    expect(BASLIK_ZAMAN_ASIMI_MS.bulut).toBeGreaterThanOrEqual(60_000)
  })
})
