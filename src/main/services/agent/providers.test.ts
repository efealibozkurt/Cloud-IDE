import { createServer, type IncomingMessage, type ServerResponse } from 'http'
import type { AddressInfo } from 'net'
import { describe, expect, it } from 'vitest'
import type { ResolvedProvider, StreamEvent } from './llmTypes'
import { anthropicIstekGovdesi, argumanlariAyristir, geminiIstekGovdesi, streamChat } from './providers'

describe('argumanlariAyristir', () => {
  it('geçerli JSON metnini ayrıştırır', () => {
    expect(argumanlariAyristir('{"path":"a.ino"}')).toEqual({ path: 'a.ino' })
  })

  it('nesneyi olduğu gibi döndürür', () => {
    expect(argumanlariAyristir({ a: 1 })).toEqual({ a: 1 })
  })

  it('boş girdiyi boş nesneye çevirir', () => {
    expect(argumanlariAyristir(undefined)).toEqual({})
    expect(argumanlariAyristir('')).toEqual({})
  })

  it('eksik kapanışlı JSON’u onarmaya çalışır', () => {
    const sonuc = argumanlariAyristir('{"path":"a.ino","content":"abc"')
    expect(sonuc.path).toBe('a.ino')
  })
})

describe('sağlayıcı istek gövdeleri', () => {
  it('Anthropic iki bloklu system caching uygular (cache_control yalnızca sabit blokta)', () => {
    const govde = anthropicIstekGovdesi(
      { id: 'anthropic', kind: 'anthropic', baseUrl: 'https://api.anthropic.com', apiKey: 'k', model: 'claude-3-5-sonnet-latest', isLocal: false },
      { system: 'Sabit kurallar', systemDynamic: 'Aktif dosya', messages: [{ role: 'user', content: 'Merhaba' }], maxTokens: 1024, temperature: 0.3 }
    )
    expect(govde.system).toEqual([
      { type: 'text', text: 'Sabit kurallar', cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'Aktif dosya' }
    ])
    expect(govde.thinking).toBeUndefined()
    expect(govde.temperature).toBe(0.3)
  })

  it('Anthropic extended thinking açıkken temperature göndermez ve thinking bütçesini ayarlar', () => {
    const govde = anthropicIstekGovdesi(
      { id: 'anthropic', kind: 'anthropic', baseUrl: 'https://api.anthropic.com', apiKey: 'k', model: 'claude-sonnet-4-5', isLocal: false },
      { system: 'Sabit', messages: [{ role: 'user', content: 'Çöz' }], maxTokens: 4096, temperature: 0.3, reasoningEffort: 'high' }
    )
    expect(govde.thinking).toEqual({ type: 'enabled', budget_tokens: 8192 })
    expect(govde.temperature).toBeUndefined()
    expect(Number(govde.max_tokens)).toBeGreaterThanOrEqual(8192 + 4096)
  })

  it('Gemini 3.x modellerinde thinkingLevel ve iki parçalı systemInstruction gönderir', () => {
    const govde = geminiIstekGovdesi(
      { id: 'gemini', kind: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', apiKey: 'k', model: 'gemini-3.8-flash', isLocal: false },
      { system: 'Sabit', systemDynamic: 'Dinamik', messages: [{ role: 'user', content: 'Merhaba' }], maxTokens: 4096, temperature: 0.3, reasoningEffort: 'high' }
    )
    expect(govde.systemInstruction).toEqual({ parts: [{ text: 'Sabit' }, { text: 'Dinamik' }] })
    expect((govde.generationConfig as { thinkingConfig: unknown }).thinkingConfig).toEqual({
      includeThoughts: true,
      thinkingLevel: 'HIGH'
    })
  })
})

async function sahteSunucuIle<T>(
  yanitla: (req: IncomingMessage, body: string, res: ServerResponse) => void,
  calistir: (baseUrl: string) => Promise<T>
): Promise<T> {
  const server = createServer((req, res) => {
    let govde = ''
    req.setEncoding('utf8')
    req.on('data', (parca) => {
      govde += parca
    })
    req.on('end', () => yanitla(req, govde, res))
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  const { port } = server.address() as AddressInfo
  try {
    return await calistir(`http://127.0.0.1:${port}`)
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

async function tumOlaylar(p: ResolvedProvider): Promise<StreamEvent[]> {
  const sonuc: StreamEvent[] = []
  const ac = new AbortController()
  for await (const olay of streamChat(
    p,
    {
      system: 'Sistem',
      messages: [{ role: 'user', content: 'Selam' }],
      maxTokens: 1024,
      temperature: 0.2
    },
    ac.signal
  )) {
    sonuc.push(olay)
  }
  return sonuc
}

describe('SSE / NDJSON akış testleri', () => {
  it('Anthropic SSE akışını (thinking, text, tool_use ve cache kullanım tokenları) ayrıştırır', async () => {
    let gelenYol = ''
    const olaylar = await sahteSunucuIle(
      (req, _body, res) => {
        gelenYol = req.url ?? ''
        res.writeHead(200, { 'Content-Type': 'text/event-stream' })
        const satirlar = [
          { type: 'message_start', message: { usage: { input_tokens: 10, cache_read_input_tokens: 40, cache_creation_input_tokens: 5 } } },
          { type: 'content_block_start', index: 0, content_block: { type: 'thinking' } },
          { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'Düşünüyorum...' } },
          { type: 'content_block_stop', index: 0 },
          { type: 'content_block_start', index: 1, content_block: { type: 'text' } },
          { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: 'Merhaba ' } },
          { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: 'dünya' } },
          { type: 'content_block_stop', index: 1 },
          { type: 'content_block_start', index: 2, content_block: { type: 'tool_use', id: 'tu_1', name: 'read_file' } },
          { type: 'content_block_delta', index: 2, delta: { type: 'input_json_delta', partial_json: '{"path":"a.' } },
          { type: 'content_block_delta', index: 2, delta: { type: 'input_json_delta', partial_json: 'ino"}' } },
          { type: 'content_block_stop', index: 2 },
          { type: 'message_delta', delta: { stop_reason: 'tool_use' }, usage: { output_tokens: 22 } }
        ]
        for (const s of satirlar) res.write(`event: ${s.type}\ndata: ${JSON.stringify(s)}\n\n`)
        res.end()
      },
      (baseUrl) =>
        tumOlaylar({ id: 'anthropic', kind: 'anthropic', baseUrl, apiKey: 'test-key', model: 'claude-sonnet-4-5', isLocal: false })
    )

    expect(gelenYol).toBe('/v1/messages')
    expect(olaylar).toContainEqual({ type: 'reasoning', delta: 'Düşünüyorum...' })
    expect(olaylar.filter((o) => o.type === 'text').map((o) => o.delta).join('')).toBe('Merhaba dünya')
    expect(olaylar).toContainEqual({ type: 'usage', inputTokens: 55, outputTokens: 22, cachedTokens: 40 })
    expect(olaylar).toContainEqual({
      type: 'tool_calls',
      calls: [{ id: 'tu_1', name: 'read_file', args: { path: 'a.ino' } }]
    })
    expect(olaylar[olaylar.length - 1]).toEqual({ type: 'finish', reason: 'tool_use' })
  })

  it('Gemini SSE akışını (thought, text, functionCall + thoughtSignature, usageMetadata) ayrıştırır', async () => {
    let gelenYol = ''
    const olaylar = await sahteSunucuIle(
      (req, _body, res) => {
        gelenYol = req.url ?? ''
        res.writeHead(200, { 'Content-Type': 'text/event-stream' })
        const parcalar = [
          {
            candidates: [{ content: { parts: [{ text: 'Adım planı', thought: true }] } }]
          },
          {
            candidates: [{ content: { parts: [{ text: 'Kod hazır' }] } }]
          },
          {
            candidates: [
              {
                content: { parts: [{ functionCall: { name: 'compile', args: {} }, thoughtSignature: 'sig-xyz' }] },
                finishReason: 'STOP'
              }
            ],
            usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 18, cachedContentTokenCount: 30 }
          }
        ]
        for (const p of parcalar) res.write(`data: ${JSON.stringify(p)}\n\n`)
        res.end()
      },
      (baseUrl) =>
        tumOlaylar({ id: 'gemini', kind: 'gemini', baseUrl, apiKey: 'g-key', model: 'gemini-2.5-flash', isLocal: false })
    )

    expect(gelenYol).toBe('/models/gemini-2.5-flash:streamGenerateContent?alt=sse')
    expect(olaylar).toContainEqual({ type: 'reasoning', delta: 'Adım planı' })
    expect(olaylar).toContainEqual({ type: 'text', delta: 'Kod hazır' })
    expect(olaylar).toContainEqual({ type: 'usage', inputTokens: 120, outputTokens: 18, cachedTokens: 30 })
    const tcOlay = olaylar.find((o) => o.type === 'tool_calls')
    expect(tcOlay?.type === 'tool_calls' && tcOlay.calls[0].name).toBe('compile')
    expect(tcOlay?.type === 'tool_calls' && tcOlay.calls[0].extra).toEqual({ thoughtSignature: 'sig-xyz' })
    expect(olaylar[olaylar.length - 1]).toEqual({ type: 'finish', reason: 'STOP' })
  })

  it('Ollama NDJSON akışını (thinking, <think> etiketi, tool_calls, usage) ayrıştırır', async () => {
    let gelenYol = ''
    const olaylar = await sahteSunucuIle(
      (req, _body, res) => {
        gelenYol = req.url ?? ''
        res.writeHead(200, { 'Content-Type': 'application/x-ndjson' })
        const satirlar = [
          { message: { thinking: 'Ön kontrol ' } },
          { message: { content: '<thi' } },
          { message: { content: 'nk>iç ses</think>Yanıt' } },
          { message: { tool_calls: [{ function: { name: 'list_files', arguments: { dir: '.' } } }] } },
          { done: true, done_reason: 'stop', prompt_eval_count: 80, eval_count: 14 }
        ]
        for (const s of satirlar) res.write(`${JSON.stringify(s)}\n`)
        res.end()
      },
      (baseUrl) =>
        tumOlaylar({ id: 'ollama', kind: 'ollama', baseUrl, apiKey: '', model: 'qwen2.5-coder:7b', isLocal: true })
    )

    expect(gelenYol).toBe('/api/chat')
    expect(olaylar.filter((o) => o.type === 'reasoning').map((o) => o.delta).join('')).toBe('Ön kontrol iç ses')
    expect(olaylar.filter((o) => o.type === 'text').map((o) => o.delta).join('')).toBe('Yanıt')
    expect(olaylar).toContainEqual({ type: 'usage', inputTokens: 80, outputTokens: 14 })
    const tcOlay = olaylar.find((o) => o.type === 'tool_calls')
    expect(tcOlay?.type === 'tool_calls' && tcOlay.calls[0].name).toBe('list_files')
    expect(tcOlay?.type === 'tool_calls' && tcOlay.calls[0].args).toEqual({ dir: '.' })
    expect(olaylar[olaylar.length - 1]).toEqual({ type: 'finish', reason: 'stop' })
  })

  it('Anthropic, Gemini ve Ollama istek gövdeleri görsel eklerini doğru biçimde kodlar', async () => {
    const img = { mimeType: 'image/png' as const, base64: 'AAAA', name: 'devre.png', sizeBytes: 3 }
    const antGovde = anthropicIstekGovdesi(
      { id: 'anthropic', kind: 'anthropic', baseUrl: 'https://api.anthropic.com', apiKey: 'k', model: 'claude-sonnet-4-5', isLocal: false },
      { system: 'S', messages: [{ role: 'user', content: 'Kontrol et', images: [img] }], maxTokens: 256, temperature: 0.2 }
    )
    expect(antGovde.messages).toEqual([
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } },
          { type: 'text', text: 'Kontrol et' }
        ]
      }
    ])

    const gemGovde = geminiIstekGovdesi(
      { id: 'gemini', kind: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', apiKey: 'k', model: 'gemini-2.5-flash', isLocal: false },
      { system: 'S', messages: [{ role: 'user', content: 'Kontrol et', images: [img] }], maxTokens: 256, temperature: 0.2 }
    )
    expect(gemGovde.contents).toEqual([
      {
        role: 'user',
        parts: [{ inlineData: { mimeType: 'image/png', data: 'AAAA' } }, { text: 'Kontrol et' }]
      }
    ])

    let ollamaGovde = ''
    await sahteSunucuIle(
      (_req, body, res) => {
        ollamaGovde = body
        res.writeHead(200, { 'Content-Type': 'application/x-ndjson' })
        res.end(`${JSON.stringify({ done: true, done_reason: 'stop' })}\n`)
      },
      async (baseUrl) => {
        const ac = new AbortController()
        for await (const _ of streamChat(
          { id: 'ollama', kind: 'ollama', baseUrl, apiKey: '', model: 'llava', isLocal: true },
          { system: 'S', messages: [{ role: 'user', content: 'Bak', images: [img] }], maxTokens: 128, temperature: 0.2 },
          ac.signal
        )) {
          // akış sonu beklenir
        }
      }
    )
    expect(JSON.parse(ollamaGovde).messages[1]).toEqual({ role: 'user', content: 'Bak', images: ['AAAA'] })
  })
})
