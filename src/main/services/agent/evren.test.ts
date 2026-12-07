import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { SecretsService } from '../SecretsService'
import type { SettingsService } from '../SettingsService'
import type { ResolvedProvider } from './llmTypes'
import { canliModelleriListele } from './models'
import { resolveProvider, streamChat } from './providers'
import { STATIK_MODELLER } from './staticModels'

const bosAyarlar = { get: () => undefined } as unknown as SettingsService
const anahtar = { getDecryptedApiKey: () => 'evren_llm_deneme' } as unknown as SecretsService

/** EVREN geçidini taklit eder: /v1/models tüm görev türlerini döndürür, sohbet ucu şartlar kabul edilmeden 403 verir */
describe('EVREN sağlayıcısı', () => {
  let sunucu: Server
  let adres = ''
  let sonYetki = ''

  beforeAll(async () => {
    sunucu = createServer((req, res) => {
      sonYetki = String(req.headers.authorization ?? '')
      if (req.url === '/v1/models') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            object: 'list',
            data: [
              { id: 'glm-5.3', object: 'model', task: 'chat' },
              { id: 'qwen3-vl-30b', object: 'model', task: 'vision_chat' },
              { id: 'qwen3-embedding-8b', object: 'model', task: 'embedding' },
              { id: 'dots-ocr', object: 'model', task: 'ocr' },
              { id: 'voxcpm2', object: 'model', task: 'tts' },
              { id: 'laya', object: 'model', task: 'decision' },
              { id: 'auto', object: 'model', task: 'chat' }
            ]
          })
        )
        return
      }
      res.writeHead(403, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          error: { message: 'kullanım şartlarının güncel sürümünü (v1) kabul etmeniz gerekiyor', type: 'authentication_error', code: 'terms_not_accepted' }
        })
      )
    })
    await new Promise<void>((r) => sunucu.listen(0, '127.0.0.1', r))
    adres = `http://127.0.0.1:${(sunucu.address() as AddressInfo).port}/v1`
  })

  afterAll(() => {
    sunucu.close()
  })

  const saglayici = (): ResolvedProvider => ({ id: 'evren', kind: 'openai', baseUrl: adres, apiKey: 'evren_llm_deneme', model: 'glm-5.3', isLocal: false })

  it('resmi adrese ve varsayılan modele çözümlenir', () => {
    const p = resolveProvider('evren', undefined, anahtar, bosAyarlar)
    expect(p).toMatchObject({ kind: 'openai', baseUrl: 'https://evren-llmapi.ssyz.org.tr/v1', model: 'deepseek-v4.1-flash', isLocal: false })
    expect(STATIK_MODELLER.evren).toContain('deepseek-v4.1-flash')
  })

  it('model listesinde yalnızca sohbet modellerini gösterir ve Bearer anahtar gönderir', async () => {
    expect(await canliModelleriListele(saglayici())).toEqual(['auto', 'glm-5.3', 'qwen3-vl-30b'])
    expect(sonYetki).toBe('Bearer evren_llm_deneme')
  })

  it('kullanım şartları kabul edilmemişse ne yapılacağını söyler ve tekrar denemez', async () => {
    const calis = async (): Promise<void> => {
      for await (const _ of streamChat(saglayici(), { system: 's', messages: [{ role: 'user', content: 'merhaba' }], maxTokens: 8, temperature: 0 }, new AbortController().signal)) {
        // akış hata vermeli
      }
    }
    await expect(calis()).rejects.toThrow(/EVREN API kullanım şartları.*evren\.ssyz\.org\.tr\/playground/)
  })

  it('düşünen modellerde bütçe en az 4096 olur ve düşünce araç turunda geri gönderilir', async () => {
    let govde: { max_tokens?: number; messages?: Array<{ role: string; reasoning_content?: string }> } = {}
    const yakala = createServer((req, res) => {
      let veri = ''
      req.on('data', (p) => (veri += p))
      req.on('end', () => {
        govde = JSON.parse(veri)
        res.writeHead(200, { 'Content-Type': 'text/event-stream' })
        res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { reasoning: 'düşünüyorum', content: 'tamam' } }] })}\n\n`)
        res.end('data: [DONE]\n\n')
      })
    })
    await new Promise<void>((r) => yakala.listen(0, '127.0.0.1', r))
    const p: ResolvedProvider = { ...saglayici(), baseUrl: `http://127.0.0.1:${(yakala.address() as AddressInfo).port}/v1` }
    const olaylar: string[] = []
    for await (const ev of streamChat(
      p,
      {
        system: 's',
        messages: [
          { role: 'user', content: 'oku' },
          { role: 'assistant', content: '', reasoning: 'önce dosyaya bakmalıyım', toolCalls: [{ id: 'c1', name: 'read_file', args: { path: 'a' } }] },
          { role: 'tool', toolCallId: 'c1', name: 'read_file', content: 'icerik' }
        ],
        maxTokens: 48,
        temperature: 0
      },
      new AbortController().signal
    )) {
      olaylar.push(ev.type)
    }
    yakala.close()
    expect(govde.max_tokens).toBe(4096)
    expect(govde.messages?.find((m) => m.role === 'assistant')?.reasoning_content).toBe('önce dosyaya bakmalıyım')
    expect(olaylar).toContain('text')
  })
})
