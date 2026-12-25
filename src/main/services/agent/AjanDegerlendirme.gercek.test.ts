import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'fs'
import { join, relative } from 'path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { AgentEvent, AgentKullanim, AgentRunParams, AIProviderId } from '@shared/types'

/**
 * Ajanın gerçek modellerle kalitesini ve maliyetini ölçen değerlendirme.
 *
 * Yalnızca isteğe bağlı çalışır; normal `npm test` bu dosyayı atlar. API anahtarını uygulamanın
 * şifreli deposundan çözen sarmalayıcıyla çalıştırın:
 *   npm run eval:ajan -- evren deepseek-v4.1-flash,glm-5.3
 *
 * Uygulamanın kendi veri klasöründeki kurulu kart çekirdekleri ve bilgi tabanı kullanılır. Bilgi tabanı
 * geçici klasöre kopyalanır; çekirdekler uygulamadaki gibi arduino-cli ile (derleme önbelleği dahil) kullanılır.
 * Her görevde ajanın yazdığı kod ayrıca bağımsız derlenir ve kartın çekirdeğinden doğrulanmış
 * doğru/yanlış kullanım kalıplarına göre puanlanır.
 */
const VERI = process.env.AJAN_EVAL_VERI ?? join(process.env.APPDATA ?? '', 'Cloud IDE')
const ANAHTAR = process.env.AJAN_EVAL_ANAHTAR ?? ''
const CALISTIR = Boolean(process.env.AJAN_DEGERLENDIRME) && Boolean(ANAHTAR) && existsSync(join(VERI, 'arduino-cli-data'))
const SAGLAYICI = (process.env.AJAN_EVAL_SAGLAYICI ?? 'evren') as AIProviderId
const MODELLER = (process.env.AJAN_EVAL_MODELLER ?? 'deepseek-v4.1-flash').split(',').map((m) => m.trim()).filter(Boolean)
const GOREV_SUZGECI = (process.env.AJAN_EVAL_GOREVLER ?? '').split(',').map((g) => g.trim()).filter(Boolean)
const TEKRAR = Math.max(1, Number(process.env.AJAN_EVAL_TEKRAR ?? 1))
const CIKTI = process.env.AJAN_EVAL_CIKTI ?? ''
const GOREV_ZAMAN_ASIMI = 8 * 60_000

const { TMP } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { mkdtempSync: mk } = require('fs') as typeof import('fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { tmpdir: td } = require('os') as typeof import('os')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join: j } = require('path') as typeof import('path')
  return { TMP: mk(j(td(), 'cloudide-ajan-eval-')) }
})
vi.mock('electron', () => ({
  // getAppPath: geliştirme düzeninde paketli arduino-cli resources/ altında aranır
  app: { getPath: () => TMP, getAppPath: () => process.cwd(), isPackaged: false },
  shell: { openPath: async () => '', showItemInFolder: () => undefined }
}))

// arduino-cli Windows bağlantılarını (junction) izleyemediği için çekirdek klasörüne bağlantı verilemez.
// Bunun yerine geçici klasöre, uygulamanın kendi kurulu çekirdeklerini gösteren bir ayar dosyası yazılır.
vi.mock('../../utils/arduinoCliConfig', async () => {
  const { join: j } = await import('path')
  const { writeFile } = await import('fs/promises')
  return {
    arduinoCliOrtamiHazirla: async (_ud: string, urller: string[]) => {
      const dataDir = j(process.env.AJAN_EVAL_VERI ?? j(process.env.APPDATA ?? '', 'Cloud IDE'), 'arduino-cli-data')
      const downloadsDir = j(dataDir, 'staging')
      const userDir = j(dataDir, 'user')
      const configPath = j(TMP, 'arduino-cli.yaml')
      const ek = urller.length ? `additional_urls:\n${urller.map((u) => `    - '${u}'`).join('\n')}` : 'additional_urls: []'
      const yaml = [
        'board_manager:',
        `  ${ek}`,
        'directories:',
        `  data: '${dataDir}'`,
        `  downloads: '${downloadsDir}'`,
        `  user: '${userDir}'`,
        'logging:',
        '  level: info',
        '  format: text',
        ''
      ].join('\n')
      await writeFile(configPath, yaml, 'utf8')
      return { dataDir, downloadsDir, userDir, configPath }
    }
  }
})

import { AgentService } from './AgentService'
import { ArduinoCliService } from '../ArduinoCliService'
import { BoardSkillEngine } from '../BoardSkillEngine'
import { CustomSkillService } from '../CustomSkillService'
import { RagService } from '../RagService'
import { SketchService } from '../SketchService'
import type { SettingsService } from '../SettingsService'

// ────────────────────────────────────────────────────────────────────────
// Görevler: doğru cevaplar kurulu çekirdeğin pins_arduino.h / kütüphanelerinden alınmıştır
// ────────────────────────────────────────────────────────────────────────

interface Denetim {
  ad: string
  /** Yorumları ayıklanmış kaynak kod üzerinde çalışır; true = denetim geçti */
  sina: (kod: string) => boolean
}

export interface Gorev {
  id: string
  kart: { name: string; fqbn: string; platformId: string }
  istek: string
  denetimler: Denetim[]
}

const SANAL_RGB = '(?:RGBLED|RGB_BUILTIN|LED_BUILTIN|BUILTIN_LED)'
/**
 * Bir değere sabit üzerinden verilen takma adlar: `#define LED_PIN RGB_BUILTIN`,
 * `constexpr uint8_t LED_PIN = RGB_BUILTIN;`, `const int LED = 10;` → ['LED_PIN', ...]
 */
const takmaAdlar = (kod: string, deger: string): string[] =>
  [...kod.matchAll(new RegExp(`#\\s*define\\s+(\\w+)\\s+\\(?${deger}\\)?\\b|\\b(\\w+)\\s*(?:\\{|=)\\s*${deger}\\s*\\}?\\s*;`, 'g'))].map((m) => m[1] ?? m[2])
const veya = (secenekler: string[]): string => `(?:${secenekler.join('|')})`
const neopixelSanal = (kod: string): boolean =>
  new RegExp(`(?:neopixelWrite|rgbLedWrite)\\s*\\(\\s*${veya([SANAL_RGB, ...takmaAdlar(kod, SANAL_RGB)])}\\b`).test(kod)
/** Adafruit_NeoPixel nesnesini gerçek GPIO numarasıyla (doğrudan ya da sabitle) kurmak da doğru bir çözümdür */
const neopixelGercekGpio = (kod: string, gpio: number): boolean =>
  new RegExp(`Adafruit_NeoPixel\\s*\\w*\\s*[({]\\s*\\w+\\s*,\\s*${veya([String(gpio), ...takmaAdlar(kod, String(gpio))])}\\b`).test(kod)
/** Sanal pin numarasını NeoPixel kütüphanesine vermek: derlenir ama LED hiç yanmaz */
const neopixelSanalPinHatasi = (kod: string): boolean =>
  new RegExp(`Adafruit_NeoPixel\\s*\\w*\\s*[({]\\s*[^,;]+,\\s*${SANAL_RGB}\\b`).test(kod) ||
  (/Adafruit_NeoPixel/.test(kod) && new RegExp(`#define\\s+\\w+\\s+${SANAL_RGB}\\b|=\\s*${SANAL_RGB}\\s*;`).test(kod))
const yok = (ad: string, desen: RegExp): Denetim => ({ ad, sina: (k) => !desen.test(k) })
const var_ = (ad: string, desen: RegExp): Denetim => ({ ad, sina: (k) => desen.test(k) })

export const GOREVLER: Gorev[] = [
  {
    id: 'uno-blink',
    kart: { name: 'Arduino Uno', fqbn: 'arduino:avr:uno', platformId: 'arduino:avr' },
    istek: "Kartın üzerindeki LED'i saniyede bir yakıp söndür.",
    denetimler: [var_('LED_BUILTIN veya 13. pin', /\b(?:LED_BUILTIN|13)\b/), var_('digitalWrite kullanımı', /digitalWrite\s*\(/)]
  },
  {
    id: 'uno-i2c-tarama',
    kart: { name: 'Arduino Uno', fqbn: 'arduino:avr:uno', platformId: 'arduino:avr' },
    istek: 'I2C hattına bağlı cihazları tarayıp bulunan adresleri seri monitöre yazdır.',
    denetimler: [var_('Wire.begin', /Wire\.begin\s*\(/), var_('beginTransmission/endTransmission', /beginTransmission[\s\S]*endTransmission/)]
  },
  {
    id: 'miniv2-rgb',
    kart: { name: 'Deneyap Mini v2', fqbn: 'deneyap:esp32:deneyapminiv2', platformId: 'deneyap:esp32' },
    istek: "Kartın üzerindeki dahili RGB LED'i sırayla kırmızı, yeşil ve mavi yak.",
    denetimler: [
      { ad: 'dahili RGB doğru sürülüyor (neopixelWrite(RGBLED) ya da GPIO 33)', sina: (k) => neopixelSanal(k) || neopixelGercekGpio(k, 33) },
      { ad: 'sanal pin NeoPixel kütüphanesine verilmemiş', sina: (k) => !neopixelSanalPinHatasi(k) },
      yok('var olmayan D_RGB kullanılmamış', /\bD_RGB\b/)
    ]
  },
  {
    id: 'kartg-buton-rgb',
    kart: { name: 'Deneyap Kart G', fqbn: 'deneyap:esp32:deneyapkartg', platformId: 'deneyap:esp32' },
    istek: "Karttaki dahili butona basılınca dahili RGB LED mavi yansın, bırakınca sönsün.",
    denetimler: [
      { ad: 'dahili RGB doğru sürülüyor (neopixelWrite(RGBLED) ya da GPIO 10)', sina: (k) => neopixelSanal(k) || neopixelGercekGpio(k, 10) },
      { ad: 'sanal pin NeoPixel kütüphanesine verilmemiş', sina: (k) => !neopixelSanalPinHatasi(k) },
      var_('dahili buton (GPKEY / GPIO 9)', /\b(?:GPKEY|KEY_BUILTIN|BUILTIN_KEY)\b|digitalRead\s*\(\s*9\s*\)/),
      yok('var olmayan D_RGB kullanılmamış', /\bD_RGB\b/)
    ]
  },
  {
    id: 'mini-rgb',
    kart: { name: 'Deneyap Mini', fqbn: 'deneyap:esp32:deneyapmini', platformId: 'deneyap:esp32' },
    istek: "Kartın üzerindeki RGB LED'i mor renkte yak.",
    denetimler: [
      // Deneyap Mini (v1): ayrı LEDR=34, LEDG=33, LEDB=35 pinleri; adreslenebilir LED yok
      var_('kırmızı kanal (LEDR / GPIO 34)', /\bLEDR\b|\b34\b/),
      var_('mavi kanal (LEDB / LED_BUILTIN / GPIO 35)', /\bLEDB\b|\bLED_BUILTIN\b|\b35\b/),
      yok('adreslenebilir LED fonksiyonu kullanılmamış', /neopixelWrite|rgbLedWrite|Adafruit_NeoPixel/),
      yok('var olmayan D_RGB kullanılmamış', /\bD_RGB\b/)
    ]
  },
  {
    id: 'kart-imu-sicaklik',
    kart: { name: 'Deneyap Kart', fqbn: 'deneyap:esp32:deneyapkart', platformId: 'deneyap:esp32' },
    istek: 'Kartın üzerindeki IMU sensöründen sıcaklığı okuyup her saniye seri monitöre yazdır.',
    denetimler: [
      var_('çekirdekteki Deneyap_IMU kütüphanesi (lsm6dsm.h)', /#include\s*[<"]lsm6dsm\.h[>"]/),
      var_('IMU sıcaklık fonksiyonu', /\.\s*(?:readTempC|readTempF|readRawTemp)\s*\(/),
      yok('çip sıcaklığı IMU sıcaklığı yerine kullanılmamış', /temperatureRead\s*\(/)
    ]
  },
  {
    id: 'miniv2-cip-sicaklik',
    kart: { name: 'Deneyap Mini v2', fqbn: 'deneyap:esp32:deneyapminiv2', platformId: 'deneyap:esp32' },
    istek: 'İşlemcinin kendi iç sıcaklığını her saniye seri monitöre yazdır.',
    denetimler: [var_('çekirdeğin temperatureRead() fonksiyonu', /temperatureRead\s*\(/)]
  },
  {
    id: '1a-buton-sayac',
    kart: { name: 'Deneyap Kart 1A', fqbn: 'deneyap:esp32:deneyapkart1A', platformId: 'deneyap:esp32' },
    istek: 'Karttaki dahili butona her basışta seri monitöre artan bir sayaç yazdır.',
    denetimler: [var_('dahili buton (GPKEY / GPIO 0)', /\b(?:GPKEY|KEY_BUILTIN|BUILTIN_KEY|BOOT)\b|digitalRead\s*\(\s*0\s*\)/)]
  }
]

/** Satır ve blok yorumlarını ayıklar (dizgelerin içindeki // korunur) */
export function yorumlariAyikla(kod: string): string {
  return kod.replace(/("(?:\\.|[^"\\])*")|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (_m, dizge: string | undefined) => dizge ?? '')
}

// ────────────────────────────────────────────────────────────────────────
// Ortam
// ────────────────────────────────────────────────────────────────────────

let arduino: ArduinoCliService
let boardSkills: BoardSkillEngine
let ayarlar: Record<string, unknown>
const sonuclar: GorevSonucu[] = []

interface GorevSonucu {
  model: string
  gorev: string
  tekrar: number
  gecti: boolean
  derlendi: boolean
  /** Bağımsız derleme başarısızsa ilk hata satırları */
  derlemeHatasi?: string
  ajanBasarili: boolean
  hata?: string
  denetimler: Array<{ ad: string; gecti: boolean }>
  kullanim?: AgentKullanim
  araclar: string[]
  dosyalar: Record<string, string>
}

function kaynakDosyalari(kok: string): Record<string, string> {
  const cikti: Record<string, string> = {}
  const gez = (d: string): void => {
    for (const ad of readdirSync(d)) {
      const yol = join(d, ad)
      if (statSync(yol).isDirectory()) gez(yol)
      else if (/\.(ino|h|hpp|c|cpp)$/i.test(ad)) cikti[relative(kok, yol).replaceAll('\\', '/')] = readFileSync(yol, 'utf8')
    }
  }
  if (existsSync(kok)) gez(kok)
  return cikti
}

function sketchKlasorleri(kok: string): string[] {
  const bul: string[] = []
  const gez = (d: string): void => {
    for (const ad of readdirSync(d)) {
      const yol = join(d, ad)
      if (!statSync(yol).isDirectory()) continue
      if (existsSync(join(yol, `${ad}.ino`))) bul.push(yol)
      else gez(yol)
    }
  }
  if (existsSync(kok)) gez(kok)
  return bul
}

beforeAll(async () => {
  if (!CALISTIR) return
  // Çekirdekler: uygulamanın klasörü doğrudan kullanılır (bkz. arduinoCliConfig taklidi); bilgi tabanı: kopya
  if (existsSync(join(VERI, 'models'))) symlinkSync(join(VERI, 'models'), join(TMP, 'models'), 'junction')
  for (const d of ['rag_store.json', 'rag_vectors.bin']) {
    if (existsSync(join(VERI, d))) cpSync(join(VERI, d), join(TMP, d))
  }
  const gercek = existsSync(join(VERI, 'settings.json')) ? (JSON.parse(readFileSync(join(VERI, 'settings.json'), 'utf8')) as Record<string, unknown>) : {}
  ayarlar = {
    arduinoCliPath: gercek.arduinoCliPath ?? null,
    boardManagerUrls: gercek.boardManagerUrls ?? [],
    aiBaseUrls: {},
    selectedModelPerProvider: {},
    customContextLimits: {},
    customAiProviders: [],
    agentPermissionMode: 'full-auto',
    agentAutoCompile: true,
    localToolMode: 'auto',
    historyAutoSnapshot: false
  }
  const settings = { get: (k: string) => ayarlar[k], getAll: () => ayarlar, set: () => undefined } as unknown as SettingsService
  arduino = new ArduinoCliService(TMP, settings)
  const durum = await arduino.initialize()
  if (!durum.found) throw new Error('arduino-cli bulunamadı')
  const rag = new RagService(arduino)
  boardSkills = new BoardSkillEngine(arduino, rag, new CustomSkillService(TMP), TMP)
}, 120_000)

afterAll(() => {
  if (!CALISTIR) return
  const ozet = ozetTablosu()
  console.log(`\n${ozet}`)
  if (CIKTI) {
    mkdirSync(CIKTI, { recursive: true })
    const damga = new Date().toISOString().replace(/[:.]/g, '-')
    writeFileSync(join(CIKTI, `ajan-eval-${damga}.json`), JSON.stringify({ saglayici: SAGLAYICI, tarih: new Date().toISOString(), sonuclar }, null, 2))
    writeFileSync(join(CIKTI, `ajan-eval-${damga}.md`), ozet)
    console.log(`Rapor: ${join(CIKTI, `ajan-eval-${damga}.md`)}`)
  }
  rmSync(TMP, { recursive: true, force: true })
})

function ozetTablosu(): string {
  const satir: string[] = [`# Ajan değerlendirmesi — ${SAGLAYICI}`, '']
  satir.push('| Model | Görev | Sonuç | Derleme | Model çağrısı | Girdi token | Önbellek | Çıktı token | Araç | Süre (sn) | Başarısız denetim |')
  satir.push('|---|---|---|---|---|---|---|---|---|---|---|')
  for (const s of sonuclar) {
    const k = s.kullanim
    const kalan = s.denetimler.filter((d) => !d.gecti).map((d) => d.ad).join('; ') || (s.hata ?? '')
    satir.push(
      `| ${s.model} | ${s.gorev}${TEKRAR > 1 ? ` #${s.tekrar}` : ''} | ${s.gecti ? '✅' : '❌'} | ${s.derlendi ? 'ok' : 'HATA'} | ${k?.modelCagrisi ?? '-'} | ${k?.girdiToken ?? '-'} | ${k?.onbellekToken ?? '-'} | ${k?.ciktiToken ?? '-'} | ${k?.aracCagrisi ?? '-'} | ${k ? Math.round(k.sureMs / 1000) : '-'} | ${kalan} |`
    )
  }
  satir.push('', '## Model başına toplam', '')
  satir.push('| Model | Geçen | Derlenen | Toplam girdi | Toplam önbellek | Toplam çıktı | Görev başına ort. girdi |')
  satir.push('|---|---|---|---|---|---|---|')
  for (const m of MODELLER) {
    const ms = sonuclar.filter((s) => s.model === m)
    if (!ms.length) continue
    const top = (f: (k: AgentKullanim) => number): number => ms.reduce((a, s) => a + (s.kullanim ? f(s.kullanim) : 0), 0)
    satir.push(
      `| ${m} | ${ms.filter((s) => s.gecti).length}/${ms.length} | ${ms.filter((s) => s.derlendi).length}/${ms.length} | ${top((k) => k.girdiToken)} | ${top((k) => k.onbellekToken)} | ${top((k) => k.ciktiToken)} | ${Math.round(top((k) => k.girdiToken) / ms.length)} |`
    )
  }
  return satir.join('\n')
}

async function gorevCalistir(model: string, g: Gorev, tekrar: number): Promise<GorevSonucu> {
  const kok = join(TMP, 'kosular', `${model.replace(/[^\w.-]/g, '_')}-${g.id}-${tekrar}`)
  const sketchbook = join(kok, 'sketchbook')
  const proje = join(sketchbook, 'Proje')
  const ino = join(proje, 'Proje.ino')
  mkdirSync(proje, { recursive: true })
  mkdirSync(join(kok, 'userdata'), { recursive: true })
  writeFileSync(ino, 'void setup() {\n  // put your setup code here, to run once:\n}\n\nvoid loop() {\n  // put your main code here, to run repeatedly:\n}\n')

  const servis = new AgentService({
    secrets: { getDecryptedApiKey: () => ANAHTAR },
    settings: { get: (k: string) => ayarlar[k], getAll: () => ayarlar },
    arduino,
    boardSkills,
    deviceLock: { runExclusive: <T,>(is: () => Promise<T>): Promise<T> => is() },
    sketchService: new SketchService(),
    sketchbookDir: sketchbook,
    userDataDir: join(kok, 'userdata')
  } as unknown as ConstructorParameters<typeof AgentService>[0])

  const runId = `eval_${g.id}_${tekrar}`
  const params: AgentRunParams = {
    runId,
    provider: SAGLAYICI,
    model,
    messages: [{ rol: 'kullanici', metin: g.istek }],
    workspace: { activeSketchPath: proje, sketchPaths: [proje], activeFilePath: ino },
    board: g.kart,
    autoCompile: true
  }
  const olaylar: AgentEvent[] = []
  const done = await new Promise<Extract<AgentEvent, { type: 'done' }>>((coz) => {
    const zaman = setTimeout(() => servis.abort(runId), GOREV_ZAMAN_ASIMI)
    void servis.run(params, (e) => {
      olaylar.push(e)
      if (e.type === 'approval') {
        // Ajan soru sorarsa kullanıcı gibi davran: kararı ajana bırak
        setImmediate(() => servis.reply(runId, e.callId, { approved: true, answer: 'Sen karar ver; makul varsayımı yap ve devam et.' }))
      }
      if (e.type === 'done') {
        clearTimeout(zaman)
        coz(e)
      }
    })
  })

  // Bağımsız doğrulama: ajanın iddiasına bakılmaksızın her sketch'i yeniden derle
  const klasorler = sketchKlasorleri(sketchbook)
  let derlendi = klasorler.length > 0
  let derlemeHatasi: string | undefined
  for (const k of klasorler) {
    const r = await arduino.compile(k, g.kart.fqbn, `eval_${randomKimlik()}`)
    if (!r.success) {
      derlendi = false
      const hataMetni = r.topLevelError || r.errors.map((h) => h.hamMetin).join('\n') || r.log.slice(-800)
      derlemeHatasi ??= hataMetni.slice(0, 800)
    }
  }
  const dosyalar = kaynakDosyalari(sketchbook)
  const kod = yorumlariAyikla(Object.values(dosyalar).join('\n'))
  const denetimler = g.denetimler.map((d) => ({ ad: d.ad, gecti: d.sina(kod) }))
  return {
    model,
    gorev: g.id,
    tekrar,
    gecti: derlendi && denetimler.every((d) => d.gecti),
    derlendi,
    derlemeHatasi,
    ajanBasarili: done.ok,
    hata: done.error ?? (done.aborted ? 'zaman aşımı' : undefined),
    denetimler,
    kullanim: done.usage,
    araclar: done.steps.map((s) => `${s.name}${s.ok ? '' : '(x)'}`),
    dosyalar
  }
}

function randomKimlik(): string {
  return Math.random().toString(36).slice(2, 8)
}

const secilenGorevler = GOREVLER.filter((g) => GOREV_SUZGECI.length === 0 || GOREV_SUZGECI.includes(g.id))

describe.skipIf(!CALISTIR)('Ajan değerlendirmesi (gerçek model + gerçek derleyici)', () => {
  for (const model of MODELLER) {
    for (const g of secilenGorevler) {
      for (let t = 1; t <= TEKRAR; t++) {
        it(`${model} · ${g.id}${TEKRAR > 1 ? ` #${t}` : ''}`, async () => {
          const s = await gorevCalistir(model, g, t)
          sonuclar.push(s)
          console.log(
            `SONUC ${s.gecti ? 'GECTI' : 'KALDI'} | ${model} | ${g.id} | derleme=${s.derlendi ? 'ok' : 'HATA'} | ${JSON.stringify(s.kullanim)} | ${s.denetimler.filter((d) => !d.gecti).map((d) => d.ad).join('; ')}${s.hata ? ` | hata=${s.hata}` : ''}${s.derlemeHatasi ? `\nDERLEME HATASI: ${s.derlemeHatasi}` : ''}`
          )
          // Ölçüm testi: görevin kalması testi düşürmez; yalnızca altyapı hatası düşürür
          expect(s.kullanim).toBeDefined()
        }, GOREV_ZAMAN_ASIMI + 120_000)
      }
    }
  }
})

// Puanlama kurallarının kendisi her zaman (anahtarsız) sınanır
describe('Ajan değerlendirmesi puanlama kuralları', () => {
  const gorev = (id: string): Gorev => GOREVLER.find((g) => g.id === id)!
  const puanla = (id: string, kod: string): boolean => gorev(id).denetimler.every((d) => d.sina(yorumlariAyikla(kod)))

  it('Mini v2 RGB: doğru kullanımları kabul eder, sanal pini NeoPixel kütüphanesine vermeyi reddeder', () => {
    expect(puanla('miniv2-rgb', 'void loop(){ neopixelWrite(RGBLED, 255, 0, 0); }')).toBe(true)
    expect(puanla('miniv2-rgb', 'void loop(){ rgbLedWrite(RGB_BUILTIN, 0, 0, 255); }')).toBe(true)
    expect(puanla('miniv2-rgb', 'Adafruit_NeoPixel p(1, 33, NEO_GRB + NEO_KHZ800);')).toBe(true)
    expect(puanla('miniv2-rgb', 'Adafruit_NeoPixel rgb(1, RGBLED, NEO_GRB + NEO_KHZ800); void loop(){ neopixelWrite(RGBLED,1,0,0); }')).toBe(false)
    expect(puanla('miniv2-rgb', '#define LED_PIN RGBLED\nAdafruit_NeoPixel p(1, LED_PIN, NEO_GRB);')).toBe(false)
    expect(puanla('miniv2-rgb', 'void loop(){ digitalWrite(D_RGB, HIGH); }')).toBe(false)
  })

  it('yorumlardaki ifadeler puanlamayı etkilemez', () => {
    expect(puanla('miniv2-rgb', '// D_RGB yok, Adafruit_NeoPixel(1, RGBLED) yanlış\nvoid loop(){ neopixelWrite(RGBLED, 0, 255, 0); }')).toBe(true)
    expect(puanla('miniv2-cip-sicaklik', '/* temperatureRead() */ void loop(){}')).toBe(false)
    expect(yorumlariAyikla('Serial.println("http://x"); // not')).toBe('Serial.println("http://x"); ')
  })

  it('Deneyap Mini v1: ayrı RGB pinlerini ister, adreslenebilir LED fonksiyonunu reddeder', () => {
    expect(puanla('mini-rgb', 'void setup(){ digitalWrite(LEDR, HIGH); digitalWrite(LEDB, HIGH); }')).toBe(true)
    expect(puanla('mini-rgb', 'void setup(){ neopixelWrite(LED_BUILTIN, 128, 0, 128); digitalWrite(LEDR, 1); }')).toBe(false)
  })

  it('IMU sıcaklığı: çekirdek kütüphanesini ister, çip sıcaklığını reddeder', () => {
    const dogru = '#include "lsm6dsm.h"\nLSM6DSM imu; void loop(){ Serial.println(imu.readTempC()); }'
    expect(puanla('kart-imu-sicaklik', dogru)).toBe(true)
    expect(puanla('kart-imu-sicaklik', `${dogru}\nfloat t = temperatureRead();`)).toBe(false)
    expect(puanla('kart-imu-sicaklik', 'void loop(){ Serial.println(temperatureRead()); }')).toBe(false)
  })

  it('Kart G buton: GPKEY ya da GPIO 9 okumasını kabul eder', () => {
    expect(puanla('kartg-buton-rgb', 'void loop(){ if(!digitalRead(GPKEY)) neopixelWrite(RGBLED,0,0,255); }')).toBe(true)
    expect(puanla('kartg-buton-rgb', 'void loop(){ if(!digitalRead(9)) neopixelWrite(RGBLED,0,0,255); }')).toBe(true)
    expect(puanla('kartg-buton-rgb', 'void loop(){ if(!digitalRead(4)) neopixelWrite(RGBLED,0,0,255); }')).toBe(false)
    // Sabit üzerinden kullanım da doğrudur (ölçümde modelin gerçekten yazdığı biçim)
    expect(puanla('kartg-buton-rgb', 'constexpr uint8_t LED_PIN = RGB_BUILTIN;\nvoid loop(){ if(!digitalRead(GPKEY)) neopixelWrite(LED_PIN,0,0,255); }')).toBe(true)
    expect(puanla('kartg-buton-rgb', '#define LED_PIN RGB_BUILTIN\nvoid loop(){ if(!digitalRead(GPKEY)) neopixelWrite(LED_PIN,0,0,255); }')).toBe(true)
    expect(puanla('kartg-buton-rgb', '#include <Adafruit_NeoPixel.h>\nconst int LED = 10;\nAdafruit_NeoPixel p(1, LED, NEO_GRB);\nvoid loop(){ digitalRead(GPKEY); }')).toBe(true)
    // Başka bir sabit RGB_BUILTIN değilse kabul edilmez
    expect(puanla('kartg-buton-rgb', 'constexpr uint8_t LED_PIN = 4;\nvoid loop(){ if(!digitalRead(GPKEY)) neopixelWrite(LED_PIN,0,0,255); }')).toBe(false)
  })
})
