import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'http'
import type { AddressInfo } from 'net'
import { EventEmitter } from 'events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { AgentEvent, AgentPermissionMode, AgentRunParams } from '@shared/types'
import { blokDosyasiOku, blokDosyasiYaz, blokIskeleti } from '@shared/bloktanKod'
import { AgentService } from './AgentService'
import { SketchService } from '../SketchService'
import { pinleriAyikla, pinTanimlariniTopla, type KartKimligi } from '../kartKimligi'

// ────────────────────────────────────────────────────────────────────────
// Sahte OpenAI uyumlu model sunucusu: her istek için sıradaki senaryo yanıtını akıtır
// ────────────────────────────────────────────────────────────────────────

type SahteYanit =
  | { tur: 'metin'; metin: string; kullanim?: Record<string, unknown> }
  | { tur: 'arac'; cagrilar: Array<{ ad: string; args: Record<string, unknown> }>; bitis?: string; kullanim?: Record<string, unknown> }
  | { tur: 'asili' } // akış açık kalır, hiç bitmez (iptal testi için)

let sunucu: Server
let port = 0
const kuyruk: SahteYanit[] = []
const istekler: Array<{ messages: Array<{ role: string; content?: string | null }> }> = []

function sse(res: ServerResponse, veri: unknown): void {
  res.write(`data: ${JSON.stringify(veri)}\n\n`)
}

function yanitla(req: IncomingMessage, res: ServerResponse): void {
  let govde = ''
  req.on('data', (c) => (govde += c))
  req.on('end', () => {
    try {
      istekler.push(JSON.parse(govde))
    } catch {
      /* geçersiz gövde */
    }
    const y = kuyruk.shift()
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    if (!y) {
      sse(res, { choices: [{ index: 0, delta: { content: '(senaryo bitti)' }, finish_reason: null }] })
      sse(res, { choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })
      res.end('data: [DONE]\n\n')
      return
    }
    if (y.tur === 'metin') {
      sse(res, { choices: [{ index: 0, delta: { content: y.metin }, finish_reason: null }] })
      sse(res, { choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })
      if (y.kullanim) sse(res, { choices: [], usage: y.kullanim })
      res.end('data: [DONE]\n\n')
    } else if (y.tur === 'arac') {
      y.cagrilar.forEach((c, i) => {
        sse(res, {
          choices: [
            {
              index: 0,
              delta: { tool_calls: [{ index: i, id: `call_${i}_${Date.now()}`, type: 'function', function: { name: c.ad, arguments: JSON.stringify(c.args) } }] },
              finish_reason: null
            }
          ]
        })
      })
      sse(res, { choices: [{ index: 0, delta: {}, finish_reason: y.bitis ?? 'tool_calls' }] })
      if (y.kullanim) sse(res, { choices: [], usage: y.kullanim })
      res.end('data: [DONE]\n\n')
    } else {
      sse(res, { choices: [{ index: 0, delta: { content: 'başlıyorum…' }, finish_reason: null }] })
      // akışı kapatma: istemci iptal edene kadar açık kalır
    }
  })
}

// ────────────────────────────────────────────────────────────────────────
// Test ortamı
// ────────────────────────────────────────────────────────────────────────

let kok = ''
let sketchbook = ''
let userData = ''
let blinkKlasoru = ''
let blinkIno = ''
const ORIJINAL_INO = 'void setup() {\n  pinMode(LED_BUILTIN, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(LED_BUILTIN, HIGH);\n  delay(1000);\n}\n'

let derlemeSonuclari: Array<{ success: boolean; log: string; errors: Array<{ dosya: string; satir: number; sutun: number; mesaj: string; hamMetin: string; tur: 'error' | 'warning' }> }> = []
let derlemeCagrisi = 0
let kilitHatasi: string | null = null
let yuklemeler: Array<{ klasor: string; fqbn: string; port: string }> = []
let yuklemeSonucu: { success: boolean; log: string; topLevelError?: string } = { success: true, log: '' }
let otaYuklemeler: Array<{ host: string; port: number; protocol: string }> = []

/** Sahte kart + seri port: port açılınca kartın açılış çıktısını gönderir */
class SahteSeri extends EventEmitter {
  acik = new Map<string, number>()
  kayitlar: Array<{ satir: string; zaman: number; port: string }> = []
  /** Port açıldıktan sonra kartın yazacağı satırlar */
  kartCiktisi: string[] = []
  acilanBaudlar: number[] = []
  isOpen(p?: string): boolean {
    return p ? this.acik.has(p) : this.acik.size > 0
  }
  baudAl(p: string): number | null {
    return this.acik.get(p) ?? null
  }
  aktifPort(): string | null {
    return [...this.acik.keys()][0] ?? null
  }
  acikPortlar(): Array<{ port: string; baud: number }> {
    return [...this.acik].map(([port, baud]) => ({ port, baud }))
  }
  async open(p: string, baud: number): Promise<void> {
    this.acik.set(p, baud)
    this.acilanBaudlar.push(baud)
    const satirlar = [...this.kartCiktisi]
    setTimeout(() => {
      for (const satir of satirlar) {
        const k = { satir, zaman: Date.now(), port: p }
        this.kayitlar.push(k)
        this.emit('data', satir, k.zaman, p)
      }
    }, 30)
  }
  async close(p?: string): Promise<void> {
    if (p) this.acik.delete(p)
    else this.acik.clear()
  }
  sonSatirlar(o?: { port?: string; limit?: number }): Array<{ satir: string; zaman: number; port: string }> {
    return this.kayitlar.filter((k) => !o?.port || k.port === o.port).slice(-(o?.limit ?? 60))
  }
  satirBekle(o: { port?: string; sureMs: number }): Promise<unknown[]> {
    return new Promise((r) => setTimeout(() => r([]), Math.min(o.sureMs, 300)))
  }
}
let sahteSeri = new SahteSeri()

function servisKur(izin: AgentPermissionMode, otoDerleme = false, kimlik: KartKimligi | null = null): AgentService {
  const ayarlar: Record<string, unknown> = {
    aiBaseUrls: { openai: `http://127.0.0.1:${port}/v1`, lmstudio: `http://127.0.0.1:${port}/v1` },
    selectedModelPerProvider: { openai: 'gpt-4o', lmstudio: 'local-model' },
    localToolMode: 'auto',
    agentPermissionMode: izin,
    agentAutoCompile: otoDerleme,
    customContextLimits: {}
  }
  const settings = { get: (k: string) => ayarlar[k], getAll: () => ayarlar }
  const secrets = { getDecryptedApiKey: () => 'sk-test' }
  const arduino = {
    compile: async () => {
      derlemeCagrisi++
      return derlemeSonuclari.shift() ?? { success: true, errors: [], log: '' }
    },
    cancelOperation: () => true,
    searchLibraries: async () => [],
    upload: async (klasor: string, fqbn: string, port: string) => {
      yuklemeler.push({ klasor, fqbn, port })
      return yuklemeSonucu
    }
  }
  const boardSkills = {
    getBoardSkillProfile: async () => '',
    getRelevantExamplesContext: async () => '',
    getBoardIdentityData: async () => kimlik
  }
  const deviceLock = {
    runExclusive: async <T,>(is: () => Promise<T>): Promise<T> => {
      if (kilitHatasi) throw new Error(kilitHatasi)
      return is()
    },
    runUpload: async <T,>(_port: string, is: () => Promise<T>): Promise<T> => is()
  }
  return new AgentService({
    secrets,
    settings,
    arduino,
    boardSkills,
    deviceLock,
    sketchService: new SketchService(),
    sketchbookDir: sketchbook,
    userDataDir: userData,
    serial: sahteSeri,
    ota: {
      start: async (p: { host: string; port: number; protocol: string }) => {
        otaYuklemeler.push({ host: p.host, port: p.port, protocol: p.protocol })
        return { success: true, bytesSent: 1024 }
      }
    },
    kutuphaneSembolleri: {
      sembolleriGetir: async () => ({
        olusturulmaZamani: 0,
        kutuphaneler: [
          {
            kutuphane: 'DHT sensor library',
            surum: '1.4.6',
            basliklar: ['DHT.h'],
            siniflar: ['DHT'],
            uyeler: [
              { ad: 'readTemperature', sinif: 'DHT', donusTipi: 'float', parametreler: 'bool S = false', imza: 'float readTemperature(bool S = false)' },
              { ad: 'begin', sinif: 'DHT', donusTipi: 'void', parametreler: '', imza: 'void begin()' }
            ],
            sabitler: [],
            anahtarKelimeler: []
          }
        ]
      })
    }
  } as unknown as ConstructorParameters<typeof AgentService>[0])
}

interface Kosu {
  olaylar: AgentEvent[]
  done: Extract<AgentEvent, { type: 'done' }>
}

/** Agent'ı çalıştırır; onay isteklerine `onay` fonksiyonu ile cevap verir. */
async function kos(
  servis: AgentService,
  mesaj: string,
  opts: {
    onay?: (e: Extract<AgentEvent, { type: 'approval' }>) => { approved: boolean; answer?: string }
    olayda?: (e: AgentEvent, runId: string) => void
    board?: AgentRunParams['board']
    port?: string
    provider?: AgentRunParams['provider']
  } = {}
): Promise<Kosu> {
  const runId = `run_${Math.random().toString(36).slice(2, 8)}`
  const olaylar: AgentEvent[] = []
  const params: AgentRunParams = {
    runId,
    provider: opts.provider ?? 'openai',
    model: opts.provider === 'lmstudio' ? 'local-model' : 'gpt-4o',
    messages: [{ rol: 'kullanici', metin: mesaj }],
    workspace: { activeSketchPath: blinkKlasoru, sketchPaths: [blinkKlasoru], activeFilePath: blinkIno },
    board: opts.board,
    port: opts.port
  }
  await new Promise<void>((coz) => {
    const emit = (e: AgentEvent): void => {
      olaylar.push(e)
      opts.olayda?.(e, runId)
      if (e.type === 'approval' && opts.onay) {
        const cevap = opts.onay(e)
        setImmediate(() => servis.reply(runId, e.callId, cevap))
      }
      if (e.type === 'done') coz()
    }
    void servis.run(params, emit)
  })
  const done = olaylar.find((e) => e.type === 'done') as Kosu['done']
  return { olaylar, done }
}

beforeAll(async () => {
  sunucu = createServer(yanitla)
  await new Promise<void>((r) => sunucu.listen(0, '127.0.0.1', r))
  port = (sunucu.address() as AddressInfo).port
})

afterAll(async () => {
  sunucu.closeAllConnections()
  await new Promise<void>((r) => sunucu.close(() => r()))
  if (kok) rmSync(kok, { recursive: true, force: true })
})

beforeEach(() => {
  if (kok) rmSync(kok, { recursive: true, force: true })
  kok = mkdtempSync(join(tmpdir(), 'cloudide-e2e-'))
  sketchbook = join(kok, 'sketchbook')
  userData = join(kok, 'userdata')
  blinkKlasoru = join(sketchbook, 'Blink')
  blinkIno = join(blinkKlasoru, 'Blink.ino')
  mkdirSync(blinkKlasoru, { recursive: true })
  mkdirSync(userData, { recursive: true })
  writeFileSync(blinkIno, ORIJINAL_INO)
  kuyruk.length = 0
  istekler.length = 0
  derlemeSonuclari = []
  derlemeCagrisi = 0
  kilitHatasi = null
  yuklemeler = []
  yuklemeSonucu = { success: true, log: '' }
  otaYuklemeler = []
  sahteSeri = new SahteSeri()
})

// ────────────────────────────────────────────────────────────────────────
// Senaryolar
// ────────────────────────────────────────────────────────────────────────

describe('AgentService uçtan uca (sahte model sunucusu)', () => {
  it('basit metin yanıtını akıtır ve başarıyla biter', async () => {
    kuyruk.push({ tur: 'metin', metin: 'Merhaba! Nasıl yardımcı olabilirim?' })
    const { olaylar, done } = await kos(servisKur('ask'), 'Selam')
    expect(done.ok).toBe(true)
    expect(done.text).toContain('Merhaba')
    expect(olaylar.some((e) => e.type === 'text')).toBe(true)
    expect(done.changes).toHaveLength(0)
  })

  it('çalışma sonunda token, önbellek, araç ve derleme kullanımını toplar', async () => {
    kuyruk.push({
      tur: 'arac',
      cagrilar: [{ ad: 'read_file', args: { path: 'Blink/Blink.ino' } }],
      kullanim: { prompt_tokens: 1000, completion_tokens: 50, prompt_tokens_details: { cached_tokens: 800 } }
    })
    // DeepSeek biçimi: önbellek isabeti ayrı alanda gelir
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'compile', args: {} }], kullanim: { prompt_tokens: 1200, completion_tokens: 30, prompt_cache_hit_tokens: 1000 } })
    // Kullanım bildirmeyen istek: toplamlara eklenmez, ölçülemeyen sayılır
    kuyruk.push({ tur: 'metin', metin: 'Dosya derleniyor.' })
    derlemeSonuclari.push({ success: false, log: '', errors: [{ dosya: 'Blink.ino', satir: 1, sutun: 1, mesaj: 'hata', hamMetin: 'hata', tur: 'error' }] })

    const { done } = await kos(servisKur('full-auto'), 'Dosyayı oku ve derle', { board: { name: 'Uno', fqbn: 'arduino:avr:uno' } })
    expect(done.ok).toBe(true)
    expect(done.usage).toMatchObject({
      modelCagrisi: 3,
      olculenCagri: 2,
      girdiToken: 2200,
      onbellekToken: 1800,
      ciktiToken: 80,
      aracCagrisi: 2,
      derleme: 1,
      basarisizDerleme: 1
    })
    expect(done.usage!.sistemKarakter).toBeGreaterThan(1000)
    expect(done.usage!.sureMs).toBeGreaterThanOrEqual(0)
  })

  it('onaylı modda yeni dosya yazmadan önce diff ile onay ister; onaylanınca yazar ve geri alınabilir', async () => {
    const hedef = join(blinkKlasoru, 'led.h')
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: 'Blink/led.h', content: '#pragma once\nconst int LED = 13;\n' } }] })
    kuyruk.push({ tur: 'metin', metin: 'led.h dosyasını oluşturdum.' })

    const servis = servisKur('ask')
    const { olaylar, done } = await kos(servis, 'led.h ekle', { onay: () => ({ approved: true }) })

    const onay = olaylar.find((e) => e.type === 'approval') as Extract<AgentEvent, { type: 'approval' }>
    expect(onay).toBeDefined()
    expect(onay.diff?.isNew).toBe(true)
    expect(onay.diff?.after).toContain('const int LED = 13;')
    expect(existsSync(hedef)).toBe(true)
    expect(readFileSync(hedef, 'utf8')).toContain('LED = 13')
    expect(done.ok).toBe(true)
    expect(done.changes).toHaveLength(1)
    expect(done.checkpointId).toBeTruthy()

    // Geri alma dosyayı kaldırır
    const sonuc = await servis.undo(done.checkpointId as string)
    expect(sonuc.ok).toBe(true)
    expect(existsSync(hedef)).toBe(false)
  })

  it('kullanıcı reddederse dosya yazılmaz ve model bunu araç sonucunda görür', async () => {
    const hedef = join(blinkKlasoru, 'ret.h')
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: 'Blink/ret.h', content: 'int x;\n' } }] })
    kuyruk.push({ tur: 'metin', metin: 'Anladım, yazmadım.' })

    const { done } = await kos(servisKur('ask'), 'ret.h ekle', { onay: () => ({ approved: false }) })
    expect(existsSync(hedef)).toBe(false)
    expect(done.changes).toHaveLength(0)
    const ikinciIstek = istekler[1]
    const araçSonucu = ikinciIstek.messages.find((m) => m.role === 'tool')
    expect(araçSonucu?.content).toMatch(/reddetti/i)
  })

  it('edit_file mevcut dosyayı düzenler, diff önceki/sonraki içeriği taşır ve geri alma orijinali döndürür', async () => {
    kuyruk.push({
      tur: 'arac',
      cagrilar: [{ ad: 'edit_file', args: { path: 'Blink/Blink.ino', old_text: 'delay(1000);', new_text: 'delay(250);' } }]
    })
    kuyruk.push({ tur: 'metin', metin: 'Gecikmeyi 250 ms yaptım.' })

    const servis = servisKur('ask')
    const { olaylar, done } = await kos(servis, 'daha hızlı yansın', { onay: () => ({ approved: true }) })
    const onay = olaylar.find((e) => e.type === 'approval') as Extract<AgentEvent, { type: 'approval' }>
    expect(onay.diff?.before).toBe(ORIJINAL_INO)
    expect(onay.diff?.after).toContain('delay(250);')
    expect(readFileSync(blinkIno, 'utf8')).toContain('delay(250);')

    const geri = await servis.undo(done.checkpointId as string)
    expect(geri.ok).toBe(true)
    expect(readFileSync(blinkIno, 'utf8')).toBe(ORIJINAL_INO)
  })

  it('edit_file eşleşme bulamazsa onay İSTEMEZ ve hatayı modele döner', async () => {
    kuyruk.push({
      tur: 'arac',
      cagrilar: [{ ad: 'edit_file', args: { path: 'Blink/Blink.ino', old_text: 'bu metin dosyada yok', new_text: 'x' } }]
    })
    kuyruk.push({ tur: 'metin', metin: 'Eşleşme bulunamadı, tekrar bakacağım.' })
    const { olaylar } = await kos(servisKur('ask'), 'bir şey değiştir', { onay: () => ({ approved: true }) })
    expect(olaylar.some((e) => e.type === 'approval')).toBe(false)
    expect(readFileSync(blinkIno, 'utf8')).toBe(ORIJINAL_INO)
    const sonuc = istekler[1].messages.find((m) => m.role === 'tool')
    expect(sonuc?.content).toMatch(/bulunamadı/i)
  })

  it('yarı otomatik modda yazma onaysız yapılır, silme yine sorar', async () => {
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: 'Blink/oto.h', content: 'int a;\n' } }] })
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'delete_file', args: { path: 'Blink/oto.h' } }] })
    kuyruk.push({ tur: 'metin', metin: 'Bitti.' })
    const sorulan: string[] = []
    const { done } = await kos(servisKur('auto-edit'), 'oto.h ekle sonra sil', {
      onay: (e) => {
        sorulan.push(e.name)
        return { approved: true }
      }
    })
    expect(sorulan).toEqual(['delete_file']) // yazma sormadı, silme sordu
    expect(existsSync(join(blinkKlasoru, 'oto.h'))).toBe(false)
    expect(done.ok).toBe(true)
  })

  it('token sınırında kesilen yarım araç çağrısını ÇALIŞTIRMAZ ve modeli küçük adımlara yönlendirir', async () => {
    const hedef = join(blinkKlasoru, 'yarim.h')
    kuyruk.push({
      tur: 'arac',
      bitis: 'length',
      cagrilar: [{ ad: 'write_file', args: { path: 'Blink/yarim.h', content: 'int yarim_icerik' } }]
    })
    kuyruk.push({ tur: 'metin', metin: 'Daha küçük adımlarla ilerleyeceğim.' })
    const { done } = await kos(servisKur('full-auto'), 'büyük dosya yaz')
    expect(existsSync(hedef)).toBe(false)
    expect(done.changes).toHaveLength(0)
    const sistemMesaji = istekler[1].messages.map((m) => m.content ?? '').join('\n')
    expect(sistemMesaji).toMatch(/token sınırında kesildi/)
  })

  it('çalışma alanı dışına yazma ve okuma girişimlerini reddeder', async () => {
    const disDosya = join(kok, 'disarida.txt')
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: disDosya.replace(/\\/g, '/'), content: 'sızdı' } }] })
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: '../../disarida2.txt', content: 'sızdı' } }] })
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'read_file', args: { path: join(kok, 'userdata').replace(/\\/g, '/') } }] })
    kuyruk.push({ tur: 'metin', metin: 'Yapamadım.' })
    const { done } = await kos(servisKur('full-auto'), 'dışarı yaz')
    expect(existsSync(disDosya)).toBe(false)
    expect(existsSync(join(kok, '..', 'disarida2.txt'))).toBe(false)
    expect(done.steps.filter((s) => !s.ok).length).toBeGreaterThanOrEqual(3)
  })

  it('yürütülebilir/izinli olmayan uzantıya yazmayı reddeder (.exe)', async () => {
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: 'Blink/kotu.exe', content: 'MZ' } }] })
    kuyruk.push({ tur: 'metin', metin: 'Tamam.' })
    await kos(servisKur('full-auto'), 'exe yaz')
    expect(existsSync(join(blinkKlasoru, 'kotu.exe'))).toBe(false)
  })

  it('izin parametresi çalıştırma isteğiyle yükseltilemez (ayar "ask" ise onay istenir)', async () => {
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: 'Blink/zorla.h', content: 'int z;\n' } }] })
    kuyruk.push({ tur: 'metin', metin: 'Bitti.' })
    const servis = servisKur('ask')
    const runId = 'run_izin'
    const olaylar: AgentEvent[] = []
    // permissionMode alanı tipte yok; renderer yine de gönderse bile yok sayılmalı
    const params = {
      runId,
      provider: 'openai',
      model: 'gpt-4o',
      messages: [{ rol: 'kullanici', metin: 'zorla' }],
      workspace: { activeSketchPath: blinkKlasoru, sketchPaths: [blinkKlasoru] },
      permissionMode: 'full-auto'
    } as unknown as AgentRunParams
    await new Promise<void>((coz) => {
      void servis.run(params, (e) => {
        olaylar.push(e)
        if (e.type === 'approval') setImmediate(() => servis.reply(runId, e.callId, { approved: false }))
        if (e.type === 'done') coz()
      })
    })
    expect(olaylar.some((e) => e.type === 'approval')).toBe(true)
    expect(existsSync(join(blinkKlasoru, 'zorla.h'))).toBe(false)
  })


  it('sketch içindeki bir symlink/junction ile çalışma alanı dışına yazmayı engeller', async () => {
    const dis = join(kok, 'dis-klasor')
    mkdirSync(dis, { recursive: true })
    try {
      symlinkSync(dis, join(blinkKlasoru, 'kacis'), 'junction')
    } catch {
      return // bu ortamda symlink oluşturulamıyorsa test atlanır
    }
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: 'Blink/kacis/x.h', content: 'int sizinti;\n' } }] })
    kuyruk.push({ tur: 'metin', metin: 'Olmadı.' })
    const { done } = await kos(servisKur('full-auto'), 'symlink üzerinden yaz')
    expect(existsSync(join(dis, 'x.h'))).toBe(false)
    expect(done.steps.some((s) => !s.ok)).toBe(true)
  })

  it('yerel modelin metin protokolüyle yazdığı araç bloğunu çalıştırır ve etiketi kullanıcıya sızdırmaz', async () => {
    kuyruk.push({
      tur: 'metin',
      metin: 'Dosyayı oluşturuyorum.\n<tool name="write_file"><arg name="path">Blink/yerel.h</arg><content>\nint yerel = 1;\n</content></tool>'
    })
    kuyruk.push({ tur: 'metin', metin: 'Hazır.' })
    const { olaylar, done } = await kos(servisKur('full-auto'), 'yerel.h ekle', { provider: 'lmstudio' })
    expect(readFileSync(join(blinkKlasoru, 'yerel.h'), 'utf8')).toContain('int yerel = 1;')
    const akanMetin = olaylar
      .filter((e): e is Extract<AgentEvent, { type: 'text' }> => e.type === 'text')
      .map((e) => e.delta)
      .join('')
    expect(akanMetin).not.toContain('<tool')
    expect(akanMetin).toContain('Dosyayı oluşturuyorum.')
    expect(done.changes).toHaveLength(1)
  })

  it('yerel modelin yanıtındaki "#include <toolbar.h>" gibi metin kullanıcıdan kaybolmaz', async () => {
    kuyruk.push({ tur: 'metin', metin: 'Şunu ekleyin: #include <toolbar.h> ve sonra derleyin.' })
    const { done } = await kos(servisKur('ask'), 'örnek ver', { provider: 'lmstudio' })
    expect(done.text).toContain('derleyin')
    expect(done.text).toContain('<toolbar.h>')
  })

  it('ask_user sorusunu kullanıcıya iletir ve yanıtı modele döner', async () => {
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'ask_user', args: { question: 'Hangi pin kullanılsın?', options: ['D2', 'D3'] } }] })
    kuyruk.push({ tur: 'metin', metin: 'D3 pinini kullanacağım.' })
    const { olaylar } = await kos(servisKur('ask'), 'led bağla', { onay: () => ({ approved: true, answer: 'D3' }) })
    const soru = olaylar.find((e) => e.type === 'approval') as Extract<AgentEvent, { type: 'approval' }>
    expect(soru.kind).toBe('question')
    expect(soru.options).toEqual(['D2', 'D3'])
    const sonuc = istekler[1].messages.find((m) => m.role === 'tool')
    expect(sonuc?.content).toContain('D3')
  })

  it('iptal edilince akışı keser ve "aborted" ile biter', async () => {
    kuyruk.push({ tur: 'asili' })
    const servis = servisKur('ask')
    const { done } = await kos(servis, 'uzun iş', {
      olayda: (e, runId) => {
        if (e.type === 'text') setTimeout(() => servis.abort(runId), 50)
      }
    })
    expect(done.aborted).toBe(true)
    expect(done.ok).toBe(false)
  })

  it('otomatik derleme: hata alırsa modele bildirir, düzeltince başarıyla biter', async () => {
    derlemeSonuclari = [
      { success: false, log: '', errors: [{ dosya: blinkIno, satir: 2, sutun: 3, mesaj: "'LED_X' was not declared", hamMetin: "error: 'LED_X' was not declared", tur: 'error' }] },
      { success: true, errors: [], log: '' }
    ]
    kuyruk.push({
      tur: 'arac',
      cagrilar: [{ ad: 'edit_file', args: { path: 'Blink/Blink.ino', old_text: 'LED_BUILTIN, OUTPUT', new_text: 'LED_X, OUTPUT' } }]
    })
    kuyruk.push({ tur: 'metin', metin: 'Değiştirdim.' }) // ilk bitiş → otomatik derleme (hata)
    kuyruk.push({
      tur: 'arac',
      cagrilar: [{ ad: 'edit_file', args: { path: 'Blink/Blink.ino', old_text: 'LED_X, OUTPUT', new_text: 'LED_BUILTIN, OUTPUT' } }]
    })
    kuyruk.push({ tur: 'metin', metin: 'Düzelttim.' }) // ikinci bitiş → otomatik derleme (başarılı)
    const { done, olaylar } = await kos(servisKur('full-auto', true), 'pini değiştir', {
      board: { name: 'Test Kart', fqbn: 'arduino:avr:uno' }
    })
    expect(derlemeCagrisi).toBe(2)
    expect(done.ok).toBe(true)
    const bildirim = istekler.flatMap((i) => i.messages).map((m) => m.content ?? '').join('\n')
    expect(bildirim).toMatch(/OTOMATİK DERLEME 1\//)
    expect(bildirim).toMatch(/LED_X/)
    expect(olaylar.filter((e) => e.type === 'compile_result').length).toBeGreaterThanOrEqual(2)
    expect(readFileSync(blinkIno, 'utf8')).toBe(ORIJINAL_INO)
  })

  // Deneyap Mini v2 kimliği (gerçek varyant dosyasından kesit)
  const miniV2Kimligi = (): KartKimligi => {
    const { pinler, takmaAdlar } = pinleriAyikla(
      pinTanimlariniTopla('static const uint8_t LED_BUILTIN = SOC_GPIO_PIN_COUNT + 33;\n#define RGB_BUILTIN LED_BUILTIN\nstatic const uint8_t GPKEY = 0;\n')
    )
    return {
      fqbn: 'deneyap:esp32:deneyapminiv2',
      kartAdi: 'Deneyap Mini v2',
      platform: 'deneyap:esp32',
      surum: '2.0.1',
      varyant: 'deneyapminiv2',
      pinler,
      takmaAdlar,
      apiVar: ['neopixelWrite'],
      apiYok: ['rgbLedWrite'],
      kutuphaneler: [],
      digerKutuphaneler: []
    }
  }
  const MINI_V2 = { name: 'Deneyap Mini v2', fqbn: 'deneyap:esp32:deneyapminiv2' }
  // Her istek tüm geçmişi taşır: bir geri bildirimin kaç kez verildiğini son istekte say
  const sonIstek = (): string => istekler[istekler.length - 1].messages.map((m) => m.content ?? '').join('\n')

  it('derleme hatasına kart kimliğinden hedefli ipucu eklenir (D_RGB → RGB_BUILTIN)', async () => {
    derlemeSonuclari = [
      { success: false, log: '', errors: [{ dosya: blinkIno, satir: 2, sutun: 3, mesaj: "'D_RGB' was not declared in this scope", hamMetin: '', tur: 'error' }] },
      { success: true, errors: [], log: '' }
    ]
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'edit_file', args: { path: 'Blink/Blink.ino', old_text: 'LED_BUILTIN, OUTPUT', new_text: 'D_RGB, OUTPUT' } }] })
    kuyruk.push({ tur: 'metin', metin: 'Yazdım.' })
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'edit_file', args: { path: 'Blink/Blink.ino', old_text: 'D_RGB, OUTPUT', new_text: 'LED_BUILTIN, OUTPUT' } }] })
    kuyruk.push({ tur: 'metin', metin: 'Düzelttim.' })
    const { done } = await kos(servisKur('full-auto', true, miniV2Kimligi()), 'rgb yak', { board: MINI_V2 })
    expect(done.ok).toBe(true)
    const bildirim = istekler.flatMap((i) => i.messages).map((m) => m.content ?? '').join('\n')
    expect(bildirim).toContain('KART İPUCU (kurulu çekirdekten)')
    expect(bildirim).toContain("'D_RGB' bu kartta (Deneyap Mini v2) tanımlı DEĞİL")
    expect(bildirim).toContain('fiziksel GPIO 33')
  })

  it('derlenen ama karta uygun olmayan kod için TEK sefer anlamsal geri bildirim verir, düzeltilince biter', async () => {
    derlemeSonuclari = [
      { success: true, errors: [], log: '' },
      { success: true, errors: [], log: '' }
    ]
    const yanlis = '#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel p(1, RGB_BUILTIN, NEO_GRB);\nvoid setup() { p.begin(); }\nvoid loop() {}\n'
    const dogru = 'void setup() {}\nvoid loop() { neopixelWrite(RGB_BUILTIN, 0, 0, 64); }\n'
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: 'Blink/Blink.ino', content: yanlis } }] })
    kuyruk.push({ tur: 'metin', metin: 'Yazdım.' }) // → derlenir, anlamsal uyarı
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: 'Blink/Blink.ino', content: dogru } }] })
    kuyruk.push({ tur: 'metin', metin: 'Kütüphanesiz yaptım.' }) // → derlenir, temiz
    const { done, olaylar } = await kos(servisKur('full-auto', true, miniV2Kimligi()), 'rgb led mavi yak', { board: MINI_V2 })
    expect(done.ok).toBe(true)
    expect(derlemeCagrisi).toBe(2)
    const bildirim = istekler.flatMap((i) => i.messages).map((m) => m.content ?? '').join('\n')
    expect(sonIstek().match(/\[SİSTEM — ANLAMSAL DENETİM\]/g)).toHaveLength(1)
    expect(bildirim).toContain('fiziksel pin 33')
    expect(olaylar.some((e) => e.type === 'status' && /karta uygun değil/.test(e.message))).toBe(true)
    expect(readFileSync(blinkIno, 'utf8')).toBe(dogru)
    // Uyarı düzeltildi: yanıt eğitimde öğretilebilir
    expect(done.egitimIzi?.kaliteNotlari).toBeUndefined()
  })

  it('model anlamsal uyarıyı görmezden gelirse döngüye girmez (en fazla bir geri bildirim)', async () => {
    derlemeSonuclari = [{ success: true, errors: [], log: '' }]
    const yanlis = 'Adafruit_NeoPixel p(1, LED_BUILTIN, NEO_GRB);\nvoid setup() {}\nvoid loop() {}\n'
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: 'Blink/Blink.ino', content: yanlis } }] })
    kuyruk.push({ tur: 'metin', metin: 'Yazdım.' })
    kuyruk.push({ tur: 'metin', metin: 'Bilerek böyle bıraktım, harici şerit 33 numaralı pine bağlı değil.' })
    const { done } = await kos(servisKur('full-auto', true, miniV2Kimligi()), 'led', { board: MINI_V2 })
    expect(done.ok).toBe(true)
    expect(derlemeCagrisi).toBe(1)
    expect(sonIstek().match(/\[SİSTEM — ANLAMSAL DENETİM\]/g)).toHaveLength(1)
    // Modelin son açıklaması kullanıcıya ulaşır
    expect(sonIstek()).toContain('Yazdım.')
    // Uyarı düzeltilmeden kaldı: yanıt eğitim verisinde öğretilmez
    expect(done.egitimIzi?.kaliteNotlari).toEqual(['anlamsal-uyari'])
  })

  it('arka arkaya bilgi aramasını bütçeyle keser, tekrar aramayı çalıştırmaz ve bunu kullanımda sayar', async () => {
    // Ölçümdeki gerçek desen: model tanımsız bir makroyu anlamak için yazmadan/derlemeden sürekli arar
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'search_docs', args: { query: 'Deneyap D_RGB' } }] })
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'search_docs', args: { query: 'd_rgb deneyap' } }] }) // aynı arama
    for (let i = 0; i < 8; i++) kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'search_docs', args: { query: `rgb sorusu ${i}` } }] })
    kuyruk.push({ tur: 'metin', metin: 'Tamam, yazıyorum.' })
    const { done } = await kos(servisKur('full-auto'), 'rgb yak')
    expect(done.ok).toBe(true)
    const araclar = istekler[istekler.length - 1].messages.filter((m) => m.role === 'tool').map((m) => m.content ?? '')
    expect(araclar).toHaveLength(10)
    expect(araclar[1]).toMatch(/zaten yaptın/)
    // 1 + 8 farklı arama: 8 tanesi bütçe içinde, 9. reddedilir
    expect(araclar.filter((c) => /çalıştırılmadı/.test(c))).toHaveLength(1)
    expect(araclar[9]).toMatch(/KART KİMLİĞİ/)
    expect(done.usage?.atlananArama).toBe(2)
    expect(done.egitimIzi?.kaliteNotlari).toEqual(['arama-butcesi'])
  })

  it('kütüphane kimliği: olmayan metot hatasına kurulu sürümün gerçek metotları eklenir (kart kimliği olmadan da)', async () => {
    derlemeSonuclari = [
      { success: false, log: '', errors: [{ dosya: blinkIno, satir: 4, sutun: 9, mesaj: "'class DHT' has no member named 'readTemp'", hamMetin: '', tur: 'error' }] },
      { success: true, errors: [], log: '' }
    ]
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'edit_file', args: { path: 'Blink/Blink.ino', old_text: 'delay(1000);', new_text: 'delay(1001);' } }] })
    kuyruk.push({ tur: 'metin', metin: 'Yazdım.' })
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'edit_file', args: { path: 'Blink/Blink.ino', old_text: 'delay(1001);', new_text: 'delay(1000);' } }] })
    kuyruk.push({ tur: 'metin', metin: 'Düzelttim.' })
    const { done } = await kos(servisKur('full-auto', true), 'sıcaklık oku', { board: { name: 'Uno', fqbn: 'arduino:avr:uno' } })
    expect(done.ok).toBe(true)
    expect(sonIstek()).toContain("DHT sınıfında 'readTemp' yok (kurulu DHT sensor library 1.4.6)")
    expect(sonIstek()).toContain('float readTemperature(bool S = false)')
  })

  describe('upload: karta yükle ve seri çıktıyla doğrula', () => {
    const KART = { name: 'ESP32 Dev', fqbn: 'esp32:esp32:esp32' }
    const SERILI = 'void setup() {\n  Serial.begin(9600);\n}\nvoid loop() {\n  Serial.println("Sicaklik: 23.4");\n  delay(1000);\n}\n'
    const yukleVeBitir = (): void => {
      kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: 'Blink/Blink.ino', content: SERILI } }] })
      kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'upload', args: { listen_ms: 500 } }] })
      kuyruk.push({ tur: 'metin', metin: 'Yükledim, kart sıcaklığı yazıyor.' })
    }

    it('onaylı modda onay ister; derler, seçili porta yükler, kodun baud hızıyla dinleyip çıktıyı modele döner', async () => {
      sahteSeri.kartCiktisi = ['ets Jun  8 2016 00:22:57', 'rst:0x1 (POWERON_RESET),boot:0x13', 'Sicaklik: 23.4']
      yukleVeBitir()
      const onaylar: string[] = []
      const { done } = await kos(servisKur('ask'), 'karta yükle ve dene', {
        board: KART,
        port: 'COM7',
        onay: (e) => {
          onaylar.push(`${e.name}: ${e.message}`)
          return { approved: true }
        }
      })
      expect(done.ok).toBe(true)
      expect(onaylar.some((o) => o.startsWith('upload:') && o.includes('COM7'))).toBe(true)
      expect(yuklemeler).toHaveLength(1)
      expect(yuklemeler[0]).toMatchObject({ fqbn: 'esp32:esp32:esp32', port: 'COM7' })
      expect(derlemeCagrisi).toBeGreaterThanOrEqual(1) // yüklemeden önce taze derleme
      expect(sahteSeri.acilanBaudlar).toEqual([9600])
      const sonuc = sonIstek()
      expect(sonuc).toContain('YÜKLEME BAŞARILI: Blink → COM7')
      expect(sonuc).toContain('Sicaklik: 23.4')
      expect(sonuc).toMatch(/önyükleyici satırı gizlendi/)
      expect(done.steps.some((s) => s.name === 'upload' && s.ok)).toBe(true)
    })

    it('tam otomatik modda da karta yüklemeden önce onay ister', async () => {
      sahteSeri.kartCiktisi = ['Sicaklik: 23.4']
      yukleVeBitir()
      const onaylar: string[] = []
      const { done, olaylar } = await kos(servisKur('full-auto'), 'yükle', {
        board: KART,
        port: 'COM7',
        onay: (e) => {
          onaylar.push(`${e.name}: ${e.message}`)
          return { approved: true }
        }
      })
      expect(done.ok).toBe(true)
      expect(olaylar.some((e) => e.type === 'approval' && e.name === 'upload')).toBe(true)
      expect(onaylar.some((o) => o.startsWith('upload:') && o.includes('COM7'))).toBe(true)
      expect(yuklemeler).toHaveLength(1)
    })

    it('tam otomatik modda kullanıcı reddederse yüklemez', async () => {
      yukleVeBitir()
      const { done, olaylar } = await kos(servisKur('full-auto'), 'yükle', {
        board: KART,
        port: 'COM7',
        onay: () => ({ approved: false })
      })
      expect(done.ok).toBe(true)
      expect(olaylar.some((e) => e.type === 'approval' && e.name === 'upload')).toBe(true)
      expect(yuklemeler).toHaveLength(0)
    })

    it('OTA yüklemesi tam otomatik modda da onay ister; reddedilirse gönderilmez', async () => {
      kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'ota_upload', args: { host: '192.168.1.50' } }] })
      kuyruk.push({ tur: 'metin', metin: 'OTA yüklenmedi.' })
      const { done, olaylar } = await kos(servisKur('full-auto'), 'ota ile yükle', {
        board: KART,
        onay: () => ({ approved: false })
      })
      expect(done.ok).toBe(true)
      expect(olaylar.some((e) => e.type === 'approval' && e.name === 'ota_upload')).toBe(true)
      expect(otaYuklemeler).toHaveLength(0)
    })

    it('OTA yüklemesi onaylanırsa seçili hedefe gönderilir', async () => {
      kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'ota_upload', args: { host: '192.168.1.50' } }] })
      kuyruk.push({ tur: 'metin', metin: 'OTA yüklendi.' })
      const { done, olaylar } = await kos(servisKur('full-auto'), 'ota ile yükle', {
        board: KART,
        onay: () => ({ approved: true })
      })
      expect(done.ok).toBe(true)
      expect(olaylar.some((e) => e.type === 'approval' && e.name === 'ota_upload')).toBe(true)
      expect(otaYuklemeler).toMatchObject([{ host: '192.168.1.50', protocol: 'arduino-ota' }])
    })

    it('kullanıcı reddederse yüklemez', async () => {
      yukleVeBitir()
      const { done } = await kos(servisKur('ask'), 'yükle', { board: KART, port: 'COM7', onay: () => ({ approved: false }) })
      expect(done.ok).toBe(true)
      expect(yuklemeler).toHaveLength(0)
    })

    it('kart çökerse (Guru Meditation) teşhisi modele iletir', async () => {
      sahteSeri.kartCiktisi = ["Guru Meditation Error: Core  1 panic'ed (LoadProhibited). Exception was unhandled."]
      yukleVeBitir()
      await kos(servisKur('full-auto'), 'yükle', { board: KART, port: 'COM7', onay: () => ({ approved: true }) })
      expect(sonIstek()).toMatch(/OTOMATİK TEŞHİS[\s\S]*Guru Meditation/)
    })

    it('ESP32 yükleme moduna girmezse BOOT tuşu ipucu verir', async () => {
      yuklemeSonucu = { success: false, log: 'Connecting........_____....\nA fatal error occurred: Failed to connect to ESP32: Wrong boot mode detected (0x13)!' }
      yukleVeBitir()
      await kos(servisKur('full-auto'), 'yükle', { board: KART, port: 'COM7', onay: () => ({ approved: true }) })
      expect(sonIstek()).toContain('YÜKLEME BAŞARISIZ (COM7)')
      expect(sonIstek()).toContain('BOOT tuşunu basılı tutmasını')
    })

    it('port seçili değilse yüklemeyi denemez, kullanıcıya sordurur', async () => {
      yukleVeBitir()
      await kos(servisKur('full-auto'), 'yükle', { board: KART })
      expect(yuklemeler).toHaveLength(0)
      expect(sonIstek()).toContain('Seçili seri port yok')
    })

    it('derleme başarısızsa yüklemez', async () => {
      derlemeSonuclari = [
        { success: false, log: '', errors: [{ dosya: blinkIno, satir: 1, sutun: 1, mesaj: "expected ';' before '}' token", hamMetin: '', tur: 'error' }] }
      ]
      kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'upload', args: {} }] })
      kuyruk.push({ tur: 'metin', metin: 'Derlenmedi.' })
      await kos(servisKur('full-auto'), 'yükle', { board: KART, port: 'COM7', onay: () => ({ approved: true }) })
      expect(yuklemeler).toHaveLength(0)
      expect(sonIstek()).toContain('YÜKLENMEDİ: önce derleme başarısız oldu')
    })
  })

  it('derleme kilidi doluysa (UI derliyor) araç hata döner, agent çökmez', async () => {
    kilitHatasi = 'Zaten devam eden bir derleme veya yükleme işlemi var'
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'compile', args: {} }] })
    kuyruk.push({ tur: 'metin', metin: 'Şu an derleyemedim.' })
    const { done } = await kos(servisKur('full-auto'), 'derle', { board: { name: 'Test Kart', fqbn: 'arduino:avr:uno' } })
    expect(done.ok).toBe(true)
    const sonuc = istekler[1].messages.find((m) => m.role === 'tool')
    expect(sonuc?.content).toMatch(/Derleme başlatılamadı/)
    expect(derlemeCagrisi).toBe(0)
  })

  it('aynı araç çağrısını sonsuz döngüye sokan modeli durdurur', async () => {
    for (let i = 0; i < 6; i++) kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'read_file', args: { path: 'Blink/Blink.ino' } }] })
    kuyruk.push({ tur: 'metin', metin: 'Vazgeçtim.' })
    const { done } = await kos(servisKur('full-auto'), 'oku')
    const reddedilen = done.steps.filter((s) => !s.ok)
    expect(reddedilen.length).toBeGreaterThanOrEqual(1)
    const mesajlar = istekler.flatMap((i) => i.messages).map((m) => m.content ?? '').join('\n')
    expect(mesajlar).toMatch(/Aynı araç çağrısını/)
  })

  it('blok görünümünde yazılı kodu reddeder, eklenti bloklarını ve başlık dosyasını yazar', async () => {
    writeFileSync(blinkIno, blokDosyasiYaz(blokIskeleti()))
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_file', args: { path: 'Blink/Blink.ino', content: '// cloudide:türkçe\nboş kurulum() {}\nboş döngü() {}\n' } }] })
    const tarif = { kurulum: [{ blok: 'eklenti', eklenti: 'oled_ssd1306', komut: 'satırYaz', girdiler: { deger: 'Merhaba' } }], dongu: [] }
    kuyruk.push({ tur: 'arac', cagrilar: [{ ad: 'write_blocks', args: { path: 'Blink/Blink.ino', content: JSON.stringify(tarif) } }] })
    kuyruk.push({ tur: 'metin', metin: 'Ekrana Merhaba yazan bloğu koydum.' })

    const { done } = await kos(servisKur('full-auto'), 'oled ekrana merhaba yaz')

    expect(done.steps.map((s) => s.ok)).toEqual([false, true])
    const dosya = blokDosyasiOku(readFileSync(blinkIno, 'utf8'))!
    expect(dosya.elleDegismis).toBe(false)
    expect(dosya.kod).toContain('oled.satırYaz("Merhaba")')
    expect(readFileSync(join(blinkKlasoru, 'eklenti_oled_ssd1306.h'), 'utf8')).toContain('cloudide:eklenti oled_ssd1306')
    const sistem = String(istekler[0].messages[0].content)
    expect(sistem).toContain('ŞU ANKİ HEDEF: BLOK')
    expect(sistem).toContain('- oled_ssd1306 (')
  })

  it('sağlayıcı hatasında (401) anlaşılır bir hata ile biter', async () => {
    // Gerçek bir 401 için sunucuya özel istek yerine geçersiz adres: bağlantı reddi
    const ayarlar: Record<string, unknown> = {
      aiBaseUrls: { openai: 'http://127.0.0.1:1/v1' },
      selectedModelPerProvider: { openai: 'gpt-4o' },
      agentPermissionMode: 'ask',
      customContextLimits: {}
    }
    const servis = new AgentService({
      secrets: { getDecryptedApiKey: () => 'sk-test' },
      settings: { get: (k: string) => ayarlar[k], getAll: () => ayarlar },
      arduino: {},
      boardSkills: { getBoardSkillProfile: async () => '', getRelevantExamplesContext: async () => '' },
      deviceLock: { runExclusive: async (f: () => Promise<unknown>) => f() },
      sketchService: new SketchService(),
      sketchbookDir: sketchbook,
      userDataDir: userData
    } as unknown as ConstructorParameters<typeof AgentService>[0])
    const { done } = await kos(servis, 'merhaba')
    expect(done.ok).toBe(false)
    expect(done.error).toBeTruthy()
  }, 60_000)
})
