import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Toplam bekleme bütçesini testte kısalt (gerçekte 3 dakika)
vi.mock('./hizSiniri', async (asil) => ({ ...(await asil<typeof import('./hizSiniri')>()), AZAMI_TOPLAM_BEKLEME: 2500 }))

import { HizSinirlayici, hizSinirlayici, kotaBitti, retryAfterCoz, sunucuBeklemesi, sureCoz, varsayilanBekleme } from './hizSiniri'
import { streamChat } from './providers'
import { ProviderError, type ResolvedProvider, type StreamEvent } from './llmTypes'

const basliklar = (o: Record<string, string>) => ({ get: (a: string) => o[a.toLowerCase()] ?? null })

describe('süre ayrıştırma', () => {
  it('saniye, ms ve OpenAI biçimli süreleri çözer', () => {
    expect(sureCoz('20')).toBe(20_000)
    expect(sureCoz('1.5')).toBe(1500)
    expect(sureCoz('250ms')).toBe(250)
    expect(sureCoz('6m0s')).toBe(360_000)
    expect(sureCoz('1h2m3.5s')).toBe(3_723_500)
    expect(sureCoz('')).toBeNull()
    expect(sureCoz('yakında')).toBeNull()
    expect(sureCoz('5x')).toBeNull()
  })
  it('Retry-After: saniye ya da HTTP tarihi', () => {
    const simdi = Date.parse('2026-12-08T12:00:00Z')
    expect(retryAfterCoz('7', simdi)).toBe(7000)
    expect(retryAfterCoz('Tue, 08 Dec 2026 12:00:30 GMT', simdi)).toBe(30_000)
    expect(retryAfterCoz('Tue, 08 Dec 2026 11:00:00 GMT', simdi)).toBe(0)
    expect(retryAfterCoz(null, simdi)).toBeNull()
  })
  it('sunucu beklemesini bilinen başlıklardan sırayla okur', () => {
    expect(sunucuBeklemesi(basliklar({ 'retry-after': '3' }), 0)).toBe(3000)
    expect(sunucuBeklemesi(basliklar({ 'x-ratelimit-reset-requests': '12s' }), 0)).toBe(12_000)
    expect(sunucuBeklemesi(basliklar({}), 0)).toBeNull()
  })
  it('varsayılan bekleme artar ve 60 sn ile sınırlıdır', () => {
    expect([0, 1, 2, 3, 4, 8].map(varsayilanBekleme)).toEqual([5000, 10_000, 20_000, 40_000, 60_000, 60_000])
  })
  it('kota/bakiye bitişini geçici istek sınırından ayırır (Kimi, OpenAI iletileri)', () => {
    expect(kotaBitti('{"error":{"message":"Your account org-x<ak-y> request reached organization max RPM: 3, please try again after 1 seconds","type":"rate_limit_reached_error"}}')).toBe(false)
    expect(kotaBitti('You exceeded your current quota, please check your plan and billing details.')).toBe(true)
    expect(kotaBitti('{"error":{"type":"exceeded_current_quota_error","message":"insufficient balance"}}')).toBe(true)
  })
})

describe('HizSinirlayici', () => {
  it('ilk istekte beklemez; 429 sonrası önerilen süre kadar engeller', () => {
    const h = new HizSinirlayici()
    expect(h.beklemeSuresi('k', 0)).toBe(0)
    h.istekYapildi('k', 0)
    expect(h.sinirAsildi('k', 4000, 0, 100)).toBe(4000)
    expect(h.beklemeSuresi('k', 1100)).toBe(3000)
    expect(h.beklemeSuresi('k', 4100)).toBe(0)
  })
  it('sınırı son dakikadaki başarılı istek sayısından öğrenir ve istekleri aralıklandırır; sonra unutur', () => {
    const h = new HizSinirlayici()
    const bos = basliklar({})
    for (const t of [0, 1000, 2000]) {
      h.istekYapildi('kimi', t)
      h.yanitAlindi('kimi', bos, t + 100)
    }
    h.istekYapildi('kimi', 3000) // 4. istek 429 aldı → sınır ~3/dk
    h.sinirAsildi('kimi', 1000, 0, 3000)
    h.istekYapildi('kimi', 4000) // bekleyip yeniden denendi
    expect(h.beklemeSuresi('kimi', 4000)).toBe(20_000)
    expect(h.beklemeSuresi('kimi', 14_000)).toBe(10_000)
    // 10 dakika sonra öğrenilen aralık düşer
    expect(h.beklemeSuresi('kimi', 3000 + 10 * 60_000 + 1)).toBe(0)
  })
  it('429 sonrası yeniden denemeler tahmini düşürmez', () => {
    const h = new HizSinirlayici()
    for (const t of [0, 1000, 2000]) {
      h.istekYapildi('k', t)
      h.yanitAlindi('k', basliklar({}), t)
    }
    for (const t of [3000, 4000, 5000, 6000]) {
      h.istekYapildi('k', t)
      h.sinirAsildi('k', 500, 0, t)
    }
    expect(h.beklemeSuresi('k', 6000)).toBe(20_000)
  })
  it('hiç başarılı istek yokken gelen 429 sınır öğretmez (anahtarı başka biri de kullanıyor olabilir)', () => {
    const h = new HizSinirlayici()
    h.istekYapildi('k', 0)
    h.sinirAsildi('k', 1000, 0, 0)
    h.istekYapildi('k', 1000)
    h.sinirAsildi('k', 1000, 1, 1000)
    h.istekYapildi('k', 2000)
    expect(h.beklemeSuresi('k', 2000)).toBe(0)
  })
  it('yanıt başlığında kalan hak 0 ise sıfırlanana kadar bekletir; sağlayıcılar birbirini etkilemez', () => {
    const h = new HizSinirlayici()
    h.yanitAlindi('a', basliklar({ 'x-ratelimit-remaining-requests': '5' }), 0)
    expect(h.beklemeSuresi('a', 0)).toBe(0)
    h.yanitAlindi('a', basliklar({ 'x-ratelimit-remaining-requests': '0', 'x-ratelimit-reset-requests': '8s' }), 0)
    expect(h.beklemeSuresi('a', 0)).toBe(8000)
    expect(h.beklemeSuresi('b', 0)).toBe(0)
  })
  it('tek bekleme 60 sn ile sınırlı', () => {
    const h = new HizSinirlayici()
    expect(h.sinirAsildi('k', 10 * 60_000, 0, 0)).toBe(60_000)
  })
})

describe('streamChat istek sınırında bekler (sahte OpenAI uyumlu sunucu)', () => {
  let sunucu: Server
  let adres = ''
  let senaryo: Array<(res: ServerResponse) => void> = []
  let istekSayisi = 0

  const tamam = (res: ServerResponse): void => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: 'merhaba' }, finish_reason: null }] })}\n\n`)
    res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })}\n\n`)
    res.end('data: [DONE]\n\n')
  }
  const sinir = (retryAfter?: string) => (res: ServerResponse): void => {
    res.writeHead(429, { 'Content-Type': 'application/json', ...(retryAfter ? { 'Retry-After': retryAfter } : {}) })
    res.end(JSON.stringify({ error: { message: 'request reached organization max RPM: 3', type: 'rate_limit_reached_error' } }))
  }

  beforeAll(async () => {
    sunucu = createServer((req: IncomingMessage, res: ServerResponse) => {
      req.resume()
      req.on('end', () => {
        istekSayisi++
        ;(senaryo.shift() ?? tamam)(res)
      })
    })
    await new Promise<void>((r) => sunucu.listen(0, '127.0.0.1', r))
    adres = `http://127.0.0.1:${(sunucu.address() as AddressInfo).port}/v1`
  })
  afterAll(() => sunucu.close())
  beforeEach(() => {
    hizSinirlayici.sifirla()
    istekSayisi = 0
    senaryo = []
  })

  const saglayici = (): ResolvedProvider => ({ id: 'kimi', kind: 'openai', baseUrl: adres, apiKey: 'k', model: 'kimi-k2', isLocal: false })

  async function topla(onBekle?: (b: { ms: number; neden: string }) => void): Promise<StreamEvent[]> {
    const olaylar: StreamEvent[] = []
    for await (const e of streamChat(
      saglayici(),
      { system: 's', messages: [{ role: 'user', content: 'selam' }], maxTokens: 10, temperature: 0, onBekle },
      new AbortController().signal
    ))
      olaylar.push(e)
    return olaylar
  }

  it('429 + Retry-After: hata vermez, söylenen süre kadar bekleyip yanıtı alır', async () => {
    senaryo = [sinir('1')]
    const beklemeler: Array<{ ms: number; neden: string }> = []
    const bas = Date.now()
    const olaylar = await topla((b) => beklemeler.push(b))
    expect(olaylar.some((e) => e.type === 'text' && e.delta === 'merhaba')).toBe(true)
    expect(beklemeler).toEqual([{ ms: 1000, neden: 'sinir' }])
    expect(Date.now() - bas).toBeGreaterThanOrEqual(950)
    expect(istekSayisi).toBe(2)
  })

  it('sınır genel deneme hakkını harcamaz: art arda iki 429 sonra başarı', async () => {
    senaryo = [sinir('1'), sinir('1')]
    const olaylar = await topla()
    expect(olaylar.some((e) => e.type === 'text')).toBe(true)
    expect(istekSayisi).toBe(3)
  })

  it('bekleme bütçesi aşılırsa anlaşılır bir rate_limit hatası verir', async () => {
    senaryo = [sinir('1'), sinir('1'), sinir('1'), sinir('1')]
    const hata = await topla().catch((e: unknown) => e)
    expect(hata).toBeInstanceOf(ProviderError)
    expect((hata as ProviderError).kind).toBe('rate_limit')
    expect((hata as ProviderError).message).toMatch(/istek sınırı/)
    expect(istekSayisi).toBe(3)
  })

  it('kota bitişinde beklemez, hemen hata verir', async () => {
    senaryo = [
      (res) => {
        res.writeHead(429, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: { message: 'You exceeded your current quota', type: 'insufficient_quota' } }))
      }
    ]
    const beklemeler: unknown[] = []
    const hata = await topla((b) => beklemeler.push(b)).catch((e: unknown) => e)
    expect((hata as ProviderError).kind).toBe('quota')
    expect(beklemeler).toEqual([])
    expect(istekSayisi).toBe(1)
  })

  it('iptal edilirse beklemeyi keser', async () => {
    senaryo = [sinir('2')]
    const ac = new AbortController()
    const akis = (async () => {
      for await (const _ of streamChat(
        saglayici(),
        { system: 's', messages: [{ role: 'user', content: 'x' }], maxTokens: 10, temperature: 0, onBekle: () => setTimeout(() => ac.abort(), 50) },
        ac.signal
      ));
    })()
    const bas = Date.now()
    await expect(akis).rejects.toThrow(/durduruldu/)
    expect(Date.now() - bas).toBeLessThan(1500)
    expect(istekSayisi).toBe(1)
  })
})
