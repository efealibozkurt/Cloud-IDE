import { describe, it, expect } from 'vitest'
import { createServer } from 'http'
import type { AddressInfo } from 'net'
import { streamChat } from './providers'
import type { StreamEvent } from './llmTypes'

describe('streamChat şifre koruması', () => {
  it('şifre sağlayıcıya gitmez; yanıttaki yer tutucu metinde ve araç argümanında geri açılır', async () => {
    let govde = ''
    const sunucu = createServer((istek, yanit) => {
      istek.on('data', (c) => (govde += c))
      istek.on('end', () => {
        const yer = govde.match(/<GIZLI_[0-9a-f]{8}>/)![0]
        const yolla = (o: unknown): boolean => yanit.write(`data: ${JSON.stringify(o)}\n\n`)
        yanit.writeHead(200, { 'content-type': 'text/event-stream' })
        // Yer tutucu iki parçaya bölünmüş olarak gelir
        yolla({ choices: [{ delta: { content: `Şifre: ${yer.slice(0, 4)}` } }] })
        yolla({ choices: [{ delta: { content: `${yer.slice(4)} tamam` } }] })
        yolla({
          choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', function: { name: 'write_file', arguments: JSON.stringify({ content: `p = "${yer}";` }) } }] }, finish_reason: 'tool_calls' }]
        })
        yanit.end('data: [DONE]\n\n')
      })
    })
    await new Promise<void>((r) => sunucu.listen(0, '127.0.0.1', () => r()))
    const saglayici = {
      id: 'openai' as const,
      kind: 'openai' as const,
      baseUrl: `http://127.0.0.1:${(sunucu.address() as AddressInfo).port}/v1`,
      apiKey: 'x',
      model: 'm',
      isLocal: false,
      gizliKoruma: true
    }
    const olaylar: StreamEvent[] = []
    for await (const ev of streamChat(
      saglayici,
      {
        system: 'sistem',
        messages: [{ role: 'user', content: 'const char* password = "cokGizli123";' }],
        maxTokens: 100,
        temperature: 0
      },
      new AbortController().signal
    )) {
      olaylar.push(ev)
    }
    sunucu.close()

    expect(govde).not.toContain('cokGizli123')
    expect(olaylar.map((e) => (e.type === 'text' ? e.delta : '')).join('')).toBe('Şifre: cokGizli123 tamam')
    const cagri = olaylar.find((e) => e.type === 'tool_calls')
    expect(cagri?.type === 'tool_calls' && cagri.calls[0].args).toEqual({ content: 'p = "cokGizli123";' })
  })
})
