import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ BrowserWindow: {}, dialog: {}, ipcMain: { handle: vi.fn() } }))

import type { AgentToolStep, ChatMessage, ChatSession, EgitimIzi } from '@shared/types'
import { egitimVerisiOlustur, oturumuSatiraCevir, oturumuGemmayaCevir, araclariBicimle, yanitKalitesi } from './egitimVerisi'
import { EgitimIzKaydedici, IZ_SINIRI } from './agent/egitimIzi'
import { egitimTemizleyicisi } from '../ipc/egitimIpc'
import { TOOL_DEFS } from './agent/tools'

const KOD = 'void setup() {\n  Serial.begin(115200);\n}\nvoid loop() {}\n'
const SEC = { yalnizcaKodlu: false }
const ARACLAR = araclariBicimle(TOOL_DEFS)
const ayni = (s: string): string => s

let sayac = 0
function kullanici(metin: string): ChatMessage {
  return { id: `u${++sayac}`, rol: 'kullanici', metin, timestamp: sayac }
}

/** Kod yazıp derleyen bir asistan yanıtı; `derlemeOk` son otomatik derlemenin sonucu */
function kodYanit(o: { derlemeOk?: boolean; geribildirim?: boolean; undone?: boolean; baglam?: string } = {}): ChatMessage {
  const iz = new EgitimIzKaydedici('deepseek:deepseek-chat', o.baglam ?? 'Aktif sketch: Blink', 'esp32:esp32:esp32')
  iz.asistan('', [{ id: 'c1', name: 'read_file', args: { path: 'Blink.ino' } }])
  iz.arac('c1', 'read_file', KOD)
  iz.asistan('Kodu yazıyorum.', [{ id: 'c2', name: 'write_file', args: { path: 'Blink.ino', content: KOD } }])
  iz.arac('c2', 'write_file', 'Yazıldı')
  if (o.geribildirim) {
    iz.geribildirim('[SİSTEM — OTOMATİK DERLEME 1/4] Derleme başarısız oldu.')
    iz.asistan('', [{ id: 'c3', name: 'edit_file', args: { path: 'Blink.ino', old: 'a', new: 'b' } }])
    iz.arac('c3', 'edit_file', 'Düzenlendi')
  }
  iz.asistan('Tamam, LED yanıp sönüyor.', [])
  const steps: AgentToolStep[] = [{ callId: 'a1', name: 'compile', label: 'Derlendi', ok: o.derlemeOk ?? true }]
  return { id: `a${++sayac}`, rol: 'asistan', metin: 'Tamam, LED yanıp sönüyor.', timestamp: sayac, toolSteps: steps, egitimIzi: iz.sonuc(), undone: o.undone }
}

function oturum(mesajlar: ChatMessage[]): ChatSession {
  return { id: `chat_${++sayac}`, sketchPath: 'C:/x/Blink', sketchName: 'Blink', baslik: 'Blink', olusturmaTarihi: 1_700_000_000_000, guncellemeTarihi: 0, mesajlar }
}

describe('EgitimIzKaydedici', () => {
  it('asistan adımı yoksa iz üretmez', () => {
    expect(new EgitimIzKaydedici('m', '').sonuc()).toBeUndefined()
  })

  it('boş yanıtı geri alır', () => {
    const iz = new EgitimIzKaydedici('m', '')
    iz.asistan('a', [])
    iz.asistan('', [])
    iz.sonuGeriAl()
    expect(iz.sonuc()?.adimlar).toHaveLength(1)
  })

  it('sınırı aşınca önce araç çıktılarını kısaltır, kodu korur', () => {
    const iz = new EgitimIzKaydedici('m', '')
    const buyukKod = 'x'.repeat(45_000)
    for (let i = 0; i < 5; i++) {
      iz.asistan('', [{ id: `w${i}`, name: 'write_file', args: { content: buyukKod } }])
      iz.arac(`w${i}`, 'read_file', 'y'.repeat(100_000))
    }
    const s = iz.sonuc()
    expect(s?.kisaltildi).toBe(true)
    expect(JSON.stringify(s).length).toBeLessThanOrEqual(IZ_SINIRI)
    const ilk = s?.adimlar[0]
    expect(ilk?.tur === 'asistan' && ilk.araclar?.[0].argumanlar.content).toBe(buyukKod)
  })

  it('hiçbir şekilde sığmıyorsa iz bırakmaz', () => {
    const iz = new EgitimIzKaydedici('m', '')
    for (let i = 0; i < 6; i++) iz.asistan('', [{ id: `w${i}`, name: 'write_file', args: { content: 'x'.repeat(59_000) } }])
    expect(iz.sonuc()).toBeUndefined()
  })
})

describe('yanitKalitesi', () => {
  it('derlenen ve geri alınmayan kod iyidir', () => {
    expect(yanitKalitesi(kodYanit(), undefined, SEC)).toBe('iyi')
  })
  it('derlenmeyen, geri alınan ya da derlenmemiş kod zayıftır', () => {
    expect(yanitKalitesi(kodYanit({ derlemeOk: false }), undefined, SEC)).toBe('zayif')
    expect(yanitKalitesi(kodYanit({ undone: true }), undefined, SEC)).toBe('zayif')
    expect(yanitKalitesi({ ...kodYanit(), toolSteps: [] }, undefined, SEC)).toBe('zayif')
  })
  it('kullanıcı sonra şikâyet ettiyse zayıftır', () => {
    expect(yanitKalitesi(kodYanit(), kullanici('Hâlâ ÇALIŞMIYOR, led yanmadı'), SEC)).toBe('zayif')
    expect(yanitKalitesi(kodYanit(), kullanici('Süper, şimdi buton ekle'), SEC)).toBe('iyi')
  })
  it('kod kaydı olmayan eski yanıt izsizdir', () => {
    expect(yanitKalitesi({ id: 'x', rol: 'asistan', metin: 'eski', timestamp: 0 }, undefined, SEC)).toBe('izsiz')
  })
  it('kalite notu (karta uygun olmayan kod, arama döngüsü) olan yanıt derlense de öğretilmez', () => {
    for (const not of ['anlamsal-uyari', 'arama-butcesi'] as const) {
      const m = kodYanit()
      m.egitimIzi = { ...m.egitimIzi!, kaliteNotlari: [not] }
      expect(yanitKalitesi(m, undefined, SEC), not).toBe('zayif')
    }
  })
  it('kaliteNotu ize yalnızca bir kez ve modele gösterilen adımların dışında eklenir', () => {
    const iz = new EgitimIzKaydedici('m', 'b')
    iz.asistan('x', [])
    expect(iz.sonuc()!.kaliteNotlari).toBeUndefined()
    iz.kaliteNotu('anlamsal-uyari')
    iz.kaliteNotu('anlamsal-uyari')
    const s = iz.sonuc()!
    expect(s.kaliteNotlari).toEqual(['anlamsal-uyari'])
    expect(s.adimlar).toHaveLength(1)
  })
  it('kalite notlu yanıt OpenAI satırında weight 0 alır, Gemma dosyasına hiç girmez', () => {
    const notlu = kodYanit()
    notlu.egitimIzi = { ...notlu.egitimIzi!, kaliteNotlari: ['anlamsal-uyari'] }
    const o = oturum([kullanici('a'), kodYanit(), kullanici('b'), notlu])
    const r = oturumuSatiraCevir(o, 'S', ARACLAR, ayni, SEC)!
    expect(r.sayac).toMatchObject({ iyiYanit: 1, zayifYanit: 1 })
    // Sondaki öğretilmeyen tur satırdan atılır; kalsaydı ağırlığı 0 olurdu
    const bYeri = r.satir.messages.findIndex((m) => m.role === 'user' && m.content === 'b')
    const bSonrasi = bYeri < 0 ? [] : r.satir.messages.slice(bYeri)
    expect(bSonrasi.filter((m) => m.role === 'assistant' && (m as { weight: number }).weight === 1)).toHaveLength(0)
    const g = oturumuGemmayaCevir(o, 'S', ARACLAR, ayni, { yalnizcaKodlu: false, bicim: 'gemma4' })
    expect(JSON.stringify(g)).not.toContain('"b"')
  })
  it('yalnızca kodlu seçeneğinde kodsuz açıklama öğretilmez', () => {
    const iz = new EgitimIzKaydedici('m', '')
    iz.asistan('PWM şöyle çalışır…', [])
    const m: ChatMessage = { id: 'x', rol: 'asistan', metin: 'PWM', timestamp: 0, egitimIzi: iz.sonuc() }
    expect(yanitKalitesi(m, undefined, SEC)).toBe('iyi')
    expect(yanitKalitesi(m, undefined, { yalnizcaKodlu: true })).toBe('zayif')
  })
})

describe('oturumuSatiraCevir', () => {
  it('çok turlu sohbeti araç çağrılarıyla OpenAI biçimine çevirir', () => {
    const o = oturum([kullanici('LED yak'), kodYanit(), kullanici('Şimdi hızlandır'), kodYanit({ baglam: 'Aktif sketch: Blink (değişti)' })])
    const r = oturumuSatiraCevir(o, 'SİSTEM', ARACLAR, ayni, SEC)!
    const m = r.satir.messages
    expect(m[0]).toEqual({ role: 'system', content: 'SİSTEM\n\n[ÇALIŞMA ALANI]\nAktif sketch: Blink' })
    expect(m[1]).toEqual({ role: 'user', content: 'LED yak' })
    // Her araç çağrısının bir sonucu olmalı ve sıra korunmalı
    const roller = m.map((x) => x.role)
    expect(roller.slice(0, 7)).toEqual(['system', 'user', 'assistant', 'tool', 'assistant', 'tool', 'assistant'])
    const yaz = m[4]
    expect(yaz.role === 'assistant' && yaz.tool_calls?.[0].function).toEqual({ name: 'write_file', arguments: JSON.stringify({ path: 'Blink.ino', content: KOD }) })
    // İkinci istekte çalışma alanı değiştiği için isteğin önüne eklenir
    const ikinci = m.find((x) => x.role === 'user' && x.content.includes('hızlandır'))
    expect(ikinci?.content).toBe('[ÇALIŞMA ALANI]\nAktif sketch: Blink (değişti)\n\n[İSTEK]\nŞimdi hızlandır')
    expect(m.filter((x) => x.role === 'assistant').every((x) => x.role === 'assistant' && x.weight === 1)).toBe(true)
    expect(r.satir.tools.length).toBe(TOOL_DEFS.length)
    expect(r.bilgi).toMatchObject({ kartlar: ['esp32:esp32:esp32'], modeller: ['deepseek:deepseek-chat'], iyiYanit: 6 })
  })

  it('derleme hatası düzeltilmeden önceki adımları öğretmez', () => {
    const r = oturumuSatiraCevir(oturum([kullanici('LED yak'), kodYanit({ geribildirim: true })]), 'S', ARACLAR, ayni, SEC)!
    const asistanlar = r.satir.messages.filter((x) => x.role === 'assistant') as Array<{ weight: number }>
    expect(asistanlar.map((a) => a.weight)).toEqual([0, 0, 1, 1])
    expect(r.satir.messages.some((x) => x.role === 'user' && x.content.startsWith('[SİSTEM — OTOMATİK DERLEME'))).toBe(true)
  })

  it('geri alınan yanıt bağlam kalır, sondaki öğretilmeyen kısım atılır', () => {
    const o = oturum([kullanici('a'), kodYanit(), kullanici('b'), kodYanit({ undone: true }), kullanici('c')])
    const r = oturumuSatiraCevir(o, 'S', ARACLAR, ayni, SEC)!
    const son = r.satir.messages[r.satir.messages.length - 1]
    expect(son.role === 'assistant' && son.weight).toBe(1)
    expect(r.satir.messages.some((x) => x.role === 'user' && x.content.includes('b'))).toBe(false)
    expect(r.sayac).toEqual({ iyiYanit: 1, zayifYanit: 1, izsizYanit: 0 })
  })

  it('iyi yanıt yoksa satır üretmez; hata mesajları ve özetten öncesi alınmaz', () => {
    expect(oturumuSatiraCevir(oturum([kullanici('a'), kodYanit({ derlemeOk: false })]), 'S', ARACLAR, ayni, SEC)).toBeNull()
    const hata: ChatMessage = { id: 'h', rol: 'asistan', metin: 'API anahtarı geçersiz', timestamp: 0, isError: true }
    const ozet: ChatMessage = { id: 's', rol: 'asistan', metin: 'ÖZET', timestamp: 0, isCompactedSummary: true }
    const r = oturumuSatiraCevir(oturum([kullanici('eski'), kodYanit(), ozet, kullanici('yeni'), hata, kullanici('yeni2'), kodYanit()]), 'S', ARACLAR, ayni, SEC)!
    const metin = JSON.stringify(r.satir)
    expect(metin).not.toContain('eski')
    expect(metin).not.toContain('ÖZET')
    expect(metin).not.toContain('API anahtarı geçersiz')
  })

  it('yarım kalan araç çağrısını kapatır', () => {
    const iz = new EgitimIzKaydedici('m', '')
    iz.asistan('', [{ id: 'k1', name: 'read_file', args: {} }])
    iz.asistan('Bitti', [])
    const m: ChatMessage = { id: 'x', rol: 'asistan', metin: 'Bitti', timestamp: 0, egitimIzi: iz.sonuc() as EgitimIzi }
    const r = oturumuSatiraCevir(oturum([kullanici('a'), m]), 'S', ARACLAR, ayni, SEC)!
    expect(r.satir.messages.map((x) => x.role)).toEqual(['system', 'user', 'assistant', 'tool', 'assistant'])
  })
})

describe('egitimVerisiOlustur ve temizleyici', () => {
  it('kişisel bilgileri her yerden siler ve özet sayılarını verir', () => {
    const temizle = egitimTemizleyicisi('C:\\Users\\Ali Veli\\Documents\\Cloud_IDE_Sketches', 'C:\\Users\\Ali Veli', 'Ali Veli')
    const iz = new EgitimIzKaydedici('openai:gpt-x', 'Aktif dosya: C:\\Users\\Ali Veli\\Documents\\Cloud_IDE_Sketches\\Wifi\\Wifi.ino')
    const kod = 'const char* ssid = "EvAgim";\nconst char* password = "cokgizli123";\nWiFi.begin(ssid, password);'
    iz.asistan('', [{ id: 'w', name: 'write_file', args: { path: 'C:/Users/Ali Veli/Documents/Cloud_IDE_Sketches/Wifi/Wifi.ino', content: kod } }])
    iz.arac('w', 'write_file', 'ok')
    iz.asistan('ali@ornek.com adresine de yazabilirsiniz. Anahtar: sk-proj-abcdefghijklmnopqrstuv', [])
    const yanit: ChatMessage = { id: 'y', rol: 'asistan', metin: 'x', timestamp: 0, egitimIzi: iz.sonuc(), toolSteps: [{ callId: 'c', name: 'compile', label: '', ok: true }] }
    const eski: ChatMessage = { id: 'e', rol: 'asistan', metin: 'eski', timestamp: 0 }
    const v = egitimVerisiOlustur([oturum([kullanici('Wi-Fi bağla'), yanit]), oturum([kullanici('x'), eski])], 'S', TOOL_DEFS, temizle, SEC)
    expect(v.jsonl.trim().split('\n')).toHaveLength(1)
    for (const yasak of ['Ali Veli', 'EvAgim', 'cokgizli123', 'ali@ornek.com', 'sk-proj-']) expect(v.jsonl).not.toContain(yasak)
    expect(v.jsonl).toContain('<sketchbook>')
    expect(v.ozet).toEqual({ oturum: 1, iyiYanit: 1, zayifYanit: 0, izsizYanit: 1, atlananOturum: 1, modeller: { 'openai:gpt-x': 1 }, ornek: 1 })
    expect(() => JSON.parse(v.jsonl.trim())).not.toThrow()
  })
})

describe('Gemma 4 biçimi', () => {
  const GEMMA = { yalnizcaKodlu: false, bicim: 'gemma4' as const }

  it('argümanları nesne yapar, sonuçları tool_responses ile aynı mesaja koyar ve weight yazmaz', () => {
    const r = oturumuGemmayaCevir(oturum([kullanici('LED yak'), kodYanit()]), 'SİSTEM', ARACLAR, ayni, GEMMA)
    expect(r.satirlar).toHaveLength(1)
    const m = r.satirlar[0].satir.messages
    expect(m.map((x) => x.role)).toEqual(['system', 'user', 'assistant', 'assistant', 'assistant', 'assistant'])
    expect(m[0]).toEqual({ role: 'system', content: 'SİSTEM\n\n[ÇALIŞMA ALANI]\nAktif sketch: Blink' })
    expect(m[2]).toEqual({
      role: 'assistant',
      tool_calls: [{ function: { name: 'read_file', arguments: { path: 'Blink.ino' } } }],
      tool_responses: [{ name: 'read_file', response: KOD }]
    })
    // Şablon araç çağrısını metinden önce yazdığı için çağrıdan önceki açıklama ayrı mesajdır
    expect(m[3]).toEqual({ role: 'assistant', content: 'Kodu yazıyorum.' })
    expect(m[4]).toMatchObject({ tool_calls: [{ function: { name: 'write_file', arguments: { path: 'Blink.ino', content: KOD } } }] })
    expect(m[5]).toEqual({ role: 'assistant', content: 'Tamam, LED yanıp sönüyor.' })
    const metin = JSON.stringify(r.satirlar[0].satir)
    expect(metin).not.toContain('weight')
    expect(metin).not.toContain('"role":"tool"')
    expect(metin).not.toContain('tool_call_id')
    expect(r.satirlar[0].satir.tools.length).toBe(TOOL_DEFS.length)
  })

  it('zayıf ya da kayıtsız yanıt örneği böler, öğretilmeyen yanıt dosyaya girmez', () => {
    const eski: ChatMessage = { id: 'e', rol: 'asistan', metin: 'ESKİ YANIT', timestamp: 0 }
    const o = oturum([kullanici('a'), kodYanit(), kullanici('b'), kodYanit({ undone: true }), kullanici('c'), kodYanit(), kullanici('d'), eski, kullanici('e'), kodYanit()])
    const r = oturumuGemmayaCevir(o, 'S', ARACLAR, ayni, GEMMA)
    expect(r.satirlar).toHaveLength(3)
    expect(r.satirlar.map((s) => s.satir.messages[1])).toEqual([
      { role: 'user', content: 'a' },
      { role: 'user', content: 'c' },
      { role: 'user', content: 'e' }
    ])
    const metin = JSON.stringify(r.satirlar)
    expect(metin).not.toContain('"b"')
    expect(metin).not.toContain('ESKİ YANIT')
    expect({ iyi: r.iyiYanit, zayif: r.zayifYanit, izsiz: r.izsizYanit }).toEqual({ iyi: 3, zayif: 1, izsiz: 1 })
    // Her örnek kendi çalışma alanıyla başlar
    expect(r.satirlar.every((s) => s.satir.messages[0].content === 'S\n\n[ÇALIŞMA ALANI]\nAktif sketch: Blink')).toBe(true)
  })

  it('ardışık iyi turlar tek örnekte kalır; şikâyetle başlayan parça alınmaz', () => {
    const o = oturum([kullanici('a'), kodYanit(), kullanici('b'), kodYanit(), kullanici('olmadı, led yanmıyor'), kodYanit()])
    const r = oturumuGemmayaCevir(o, 'S', ARACLAR, ayni, GEMMA)
    // "b"nin yanıtı şikâyet aldığı için zayıf: a tek başına kalır, şikâyetle başlayan son parça atılır
    expect(r.satirlar).toHaveLength(1)
    expect(r.satirlar[0].satir.messages.filter((x) => x.role === 'user').map((x) => x.content)).toEqual(['a'])
    const iki = oturumuGemmayaCevir(oturum([kullanici('a'), kodYanit(), kullanici('b'), kodYanit()]), 'S', ARACLAR, ayni, GEMMA)
    expect(iki.satirlar).toHaveLength(1)
    expect(iki.satirlar[0].bilgi.iyiYanit).toBe(2)
  })

  it('derleme hatası ve düzeltmesi aynı model turunda kalır', () => {
    const r = oturumuGemmayaCevir(oturum([kullanici('LED yak'), kodYanit({ geribildirim: true })]), 'S', ARACLAR, ayni, GEMMA)
    const m = r.satirlar[0].satir.messages
    const geri = m.findIndex((x) => x.role === 'user' && x.content.startsWith('[SİSTEM — OTOMATİK DERLEME'))
    expect(geri).toBeGreaterThan(1)
    expect(m[geri + 1]).toMatchObject({ role: 'assistant', tool_calls: [{ function: { name: 'edit_file' } }] })
  })

  it('kişisel bilgileri nesne argümanlardan da siler ve özet örnek sayısını verir', () => {
    const temizle = egitimTemizleyicisi('C:\\Users\\Ali Veli\\Documents\\Cloud_IDE_Sketches', 'C:\\Users\\Ali Veli', 'Ali Veli')
    const iz = new EgitimIzKaydedici('openai:gpt-x', 'Aktif dosya: C:\\Users\\Ali Veli\\Documents\\Cloud_IDE_Sketches\\Wifi\\Wifi.ino')
    const kod = 'const char* ssid = "EvAgim";\nconst char* password = "cokgizli123";\nWiFi.begin(ssid, password);'
    iz.asistan('', [{ id: 'w', name: 'write_file', args: { path: 'C:/Users/Ali Veli/Documents/Cloud_IDE_Sketches/Wifi/Wifi.ino', content: kod } }])
    iz.arac('w', 'write_file', 'ok')
    iz.asistan('Bitti', [])
    const yanit: ChatMessage = { id: 'y', rol: 'asistan', metin: 'x', timestamp: 0, egitimIzi: iz.sonuc(), toolSteps: [{ callId: 'c', name: 'compile', label: '', ok: true }] }
    const v = egitimVerisiOlustur([oturum([kullanici('Wi-Fi bağla'), yanit, kullanici('b'), kodYanit({ undone: true }), kullanici('c'), kodYanit()])], 'S', TOOL_DEFS, temizle, GEMMA)
    for (const yasak of ['Ali Veli', 'EvAgim', 'cokgizli123']) expect(v.jsonl).not.toContain(yasak)
    expect(v.jsonl).toContain('<sketchbook>')
    expect(v.ozet).toMatchObject({ oturum: 1, ornek: 2, iyiYanit: 2, zayifYanit: 1, modeller: { 'openai:gpt-x': 1, 'deepseek:deepseek-chat': 1 } })
    expect(v.bilgiler).toHaveLength(2)
    const satir = JSON.parse(v.jsonl.trim().split('\n')[0])
    expect(typeof satir.messages[2].tool_calls[0].function.arguments).toBe('object')
  })
})
