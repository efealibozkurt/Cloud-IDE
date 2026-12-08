import type { ChatMessage, ChatSession, EgitimBicimi, EgitimIzAdimi } from '@shared/types'
import type { ToolDef } from './agent/llmTypes'
import { YAZMA_ARACLARI } from './agent/runSteps'

/**
 * Cloud AI sohbetlerini ince ayar (fine-tuning) için çok turlu sohbet biçiminde JSONL satırlarına çevirir.
 *
 * - OpenAI biçimi: her oturum bir satırdır ({ messages, tools }). İyi yanıtlar `weight: 1`, geri alınan /
 *   derlenmeyen / hatalı yanıtlar bağlam olarak kalır ama `weight: 0` alır.
 * - Gemma 4 biçimi: Gemma 4 sohbet şablonunun beklediği yapı (argümanlar nesne, araç sonuçları aynı asistan
 *   mesajında `tool_responses`). Şablon `weight` tanımadığı için öğretilmeyecek yanıtlar dosyaya hiç girmez:
 *   oturum, art arda gelen iyi turlardan oluşan parçalara bölünür ve her parça ayrı bir örnek olur.
 *
 * Saf fonksiyonlardır; dosya ve pencere işleri IPC katmanındadır.
 */

export interface EgitimSecenekleri {
  /** Açıksa yalnızca kod yazıp derlemeyi geçen yanıtlar öğretilir; kodsuz açıklamalar bağlam olarak kalır */
  yalnizcaKodlu: boolean
  /** Varsayılan: openai */
  bicim?: EgitimBicimi
}

export interface EgitimOzeti {
  /** Dosyaya en az bir örnek veren oturum sayısı */
  oturum: number
  /** Öğretilecek asistan yanıtı sayısı */
  iyiYanit: number
  /** Bağlam olarak kalan (OpenAI) ya da dışarıda kalan (Gemma 4) yanıt sayısı */
  zayifYanit: number
  /** Kod kaydı olmayan (bu özellikten önceki) yanıt sayısı */
  izsizYanit: number
  /** Hiç iyi yanıtı olmadığı için atlanan oturum sayısı */
  atlananOturum: number
  /** Öğretilen yanıtların hangi modelden geldiği: "saglayici:model" → adet */
  modeller: Record<string, number>
  /** Dosyadaki satır (örnek) sayısı */
  ornek: number
}

export type YanitKalitesi = 'iyi' | 'zayif' | 'izsiz'

type OaiAracCagrisi = { id: string; type: 'function'; function: { name: string; arguments: string } }

type OaiMesaj =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: OaiAracCagrisi[]; weight: 0 | 1 }
  | { role: 'tool'; tool_call_id: string; content: string }

type AracTanimi = { type: 'function'; function: { name: string; description: string; parameters: ToolDef['parameters'] } }

export interface EgitimSatiri {
  messages: OaiMesaj[]
  tools: AracTanimi[]
}

/** Gemma 4 sohbet şablonunun (chat_template.jinja) doğrudan okuduğu mesaj yapısı */
export type GemmaMesaj =
  | { role: 'system' | 'user'; content: string }
  | {
      role: 'assistant'
      content?: string
      tool_calls?: Array<{ function: { name: string; arguments: Record<string, unknown> } }>
      tool_responses?: Array<{ name: string; response: string }>
    }

export interface GemmaSatiri {
  messages: GemmaMesaj[]
  tools: AracTanimi[]
}

export interface EgitimSatirBilgisi {
  oturumId: string
  tarih: string
  kartlar: string[]
  modeller: string[]
  iyiYanit: number
}

/** Kullanıcının bir sonraki mesajı önceki yanıtın işe yaramadığını söylüyorsa o yanıt öğretilmez */
const SIKAYET = /(çalışmadı|çalışmıyor|olmadı|olmuyor|hata verdi|hata veriyor|yanlış|bozuldu|bozdun|geri al|doesn't work|not working|didn't work|wrong)/i

/** Asistanın çalışmanın sonunda yazdığı, işin bitmediğini gösteren uyarılar */
const YARIM_KALDI = /(Otomatik derleme-düzeltme sınırına ulaşıldı|Adım sınırına \(\d+\) ulaşıldı|^Çalışma durduruldu\.)/

function sikayetMi(metin: string): boolean {
  return SIKAYET.test(metin.slice(0, 300).toLocaleLowerCase('tr'))
}

function yazdiMi(adimlar: EgitimIzAdimi[]): boolean {
  return adimlar.some((a) => a.tur === 'asistan' && a.araclar?.some((c) => YAZMA_ARACLARI.has(c.ad)))
}

/** Bir asistan yanıtının eğitimde öğretilip öğretilmeyeceğine karar verir. */
export function yanitKalitesi(m: ChatMessage, sonrakiKullanici: ChatMessage | undefined, s: EgitimSecenekleri): YanitKalitesi {
  if (!m.egitimIzi) return 'izsiz'
  if (m.isError || m.undone || YARIM_KALDI.test(m.metin)) return 'zayif'
  if (sonrakiKullanici && sikayetMi(sonrakiKullanici.metin)) return 'zayif'
  // Kod derlense de karta uygun değilse ya da model gereksiz arama döngüsüne girdiyse öğretilmez
  if (m.egitimIzi.kaliteNotlari?.length) return 'zayif'
  const yazdi = yazdiMi(m.egitimIzi.adimlar)
  if (yazdi) {
    // Kod yazdıysa son derlemesi başarılı olmalı; hiç derlenmediyse doğrulanmamış sayılır
    const derlemeler = (m.toolSteps ?? []).filter((a) => a.name === 'compile')
    if (derlemeler.length === 0 || !derlemeler[derlemeler.length - 1].ok) return 'zayif'
  } else if (s.yalnizcaKodlu) {
    return 'zayif'
  }
  return 'iyi'
}

/** Metin içindeki tüm dizeleri (iç içe nesneler dahil) temizleyiciden geçirir */
function derinTemizle<T>(deger: T, temizle: (s: string) => string): T {
  if (typeof deger === 'string') return temizle(deger) as T
  if (Array.isArray(deger)) return deger.map((d) => derinTemizle(d, temizle)) as T
  if (deger && typeof deger === 'object') {
    const sonuc: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(deger)) sonuc[k] = derinTemizle(v, temizle)
    return sonuc as T
  }
  return deger
}

export function araclariBicimle(araclar: ToolDef[]): AracTanimi[] {
  return araclar.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }))
}

/** Bir kullanıcı isteği ve ona verilen yanıt: `cikti` dizisinde [bas, son) aralığı */
interface Tur {
  /** Kullanıcı mesajının `cikti` içindeki yeri; isteksiz yanıtlarda -1 */
  bas: number
  son: number
  kalite: YanitKalitesi
  /** Kullanıcının yazdığı metin (çalışma alanı öneki olmadan) */
  istek: string
  /** Modelin bu istekte gördüğü çalışma alanı */
  baglam: string | null
  kart?: string
  model?: string
}

interface CozulmusOturum {
  cikti: OaiMesaj[]
  turlar: Tur[]
  sistemBaglami: string
  sayac: Pick<EgitimOzeti, 'iyiYanit' | 'zayifYanit' | 'izsizYanit'>
}

/** Oturumu OpenAI mesajlarına çevirir ve her isteğin hangi mesajlara karşılık geldiğini kaydeder (temizlenmemiş). */
function oturumuCoz(oturum: ChatSession, temizle: (s: string) => string, secenekler: EgitimSecenekleri): CozulmusOturum {
  // Özetlenen sohbetlerde özet mesajından önceki kısım zaten silinmiştir; özetin kendisi öğretilmez
  let ozetSonrasi = -1
  oturum.mesajlar.forEach((m, i) => {
    if (m.isCompactedSummary) ozetSonrasi = i
  })
  // Hata mesajları modele bir sonraki istekte de gönderilmez; eğitimde de yer almaz
  const mesajlar = oturum.mesajlar.slice(ozetSonrasi + 1).filter((m) => !(m.rol === 'asistan' && m.isError))

  const cikti: OaiMesaj[] = []
  const turlar: Tur[] = []
  const sayac = { iyiYanit: 0, zayifYanit: 0, izsizYanit: 0 }
  let sonBaglam: string | null = null
  let sistemBaglami = ''
  let istek: { yer: number; metin: string; baglam: string | null } | null = null

  mesajlar.forEach((m, i) => {
    if (m.rol === 'kullanici') {
      // Modelin bu istekte gördüğü çalışma alanı (aktif dosya vb.) değiştiyse isteğin önüne eklenir
      const yanit = mesajlar[i + 1]?.rol === 'asistan' ? mesajlar[i + 1] : undefined
      const baglam = yanit?.egitimIzi?.baglam ?? null
      let metin = m.metin
      if (baglam !== null && baglam !== sonBaglam) {
        if (sonBaglam === null && cikti.length === 0) sistemBaglami = baglam
        else metin = `[ÇALIŞMA ALANI]\n${baglam}\n\n[İSTEK]\n${m.metin}`
        sonBaglam = baglam
      }
      cikti.push({ role: 'user', content: metin })
      istek = { yer: cikti.length - 1, metin: m.metin, baglam }
      return
    }

    const sonraki = mesajlar.slice(i + 1).find((x) => x.rol === 'kullanici')
    const kalite = yanitKalitesi(m, sonraki, secenekler)
    if (kalite === 'iyi') sayac.iyiYanit++
    else if (kalite === 'zayif') sayac.zayifYanit++
    else sayac.izsizYanit++

    const iz = m.egitimIzi
    const tur: Tur = {
      bas: istek?.yer ?? -1,
      son: 0,
      kalite,
      istek: istek?.metin ?? '',
      baglam: istek?.baglam ?? null,
      kart: iz?.kart,
      model: iz?.model
    }
    istek = null
    if (!iz) {
      cikti.push({ role: 'assistant', content: m.metin, weight: 0 })
      tur.son = cikti.length
      turlar.push(tur)
      return
    }

    // İyi bir yanıtta bile, derleme hatası alınmadan önceki adımlar hatalı kod içerir: yalnızca düzeltmeden sonrası öğretilir
    const sonGeribildirim = iz.adimlar.map((a) => a.tur).lastIndexOf('geribildirim')
    const beklenen = new Set<string>()
    // Sonucu kaydedilmemiş araç çağrıları kapatılır: biçim her çağrının hemen ardından bir sonuç ister
    const yarimlariKapat = (neden: string): void => {
      for (const id of beklenen) cikti.push({ role: 'tool', tool_call_id: id, content: neden })
      beklenen.clear()
    }
    iz.adimlar.forEach((a, j) => {
      if (a.tur === 'asistan') {
        yarimlariKapat('(sonuç yok)')
        const agirlik: 0 | 1 = kalite === 'iyi' && j > sonGeribildirim ? 1 : 0
        if (a.araclar?.length) {
          a.araclar.forEach((c) => beklenen.add(c.id))
          // Argümanlar JSON metnine çevrilmeden önce temizlenir: kaçışlı tırnaklar kodu şifre kurallarından kaçırmasın
          cikti.push({
            role: 'assistant',
            content: a.metin.trim() ? a.metin : null,
            tool_calls: a.araclar.map((c) => ({ id: c.id, type: 'function', function: { name: c.ad, arguments: JSON.stringify(derinTemizle(c.argumanlar, temizle)) } })),
            weight: agirlik
          })
        } else {
          cikti.push({ role: 'assistant', content: a.metin, weight: agirlik })
        }
      } else if (a.tur === 'arac') {
        if (!beklenen.delete(a.id)) return
        cikti.push({ role: 'tool', tool_call_id: a.id, content: a.cikti })
      } else {
        yarimlariKapat('(sonuç yok)')
        cikti.push({ role: 'user', content: a.metin })
      }
    })
    yarimlariKapat('(çalışma durduruldu)')
    tur.son = cikti.length
    turlar.push(tur)
  })

  return { cikti, turlar, sistemBaglami, sayac }
}

function sistemMetni(sistemTalimati: string, baglam: string | null): string {
  return baglam ? `${sistemTalimati}\n\n[ÇALIŞMA ALANI]\n${baglam}` : sistemTalimati
}

function satirBilgisi(oturum: ChatSession, turlar: Tur[], iyiYanit: number): EgitimSatirBilgisi {
  const kartlar = new Set<string>()
  const modeller = new Set<string>()
  for (const t of turlar) {
    if (t.kart) kartlar.add(t.kart)
    if (t.kalite === 'iyi' && t.model) modeller.add(t.model)
  }
  return {
    oturumId: oturum.id,
    tarih: new Date(oturum.olusturmaTarihi).toISOString().slice(0, 10),
    kartlar: [...kartlar],
    modeller: [...modeller],
    iyiYanit
  }
}

/**
 * Bir sohbet oturumunu tek bir OpenAI eğitim satırına çevirir. Öğretilecek yanıt yoksa null döner.
 * `temizle` kişisel bilgileri (yol, kullanıcı adı, anahtar, Wi-Fi şifresi…) silen fonksiyondur.
 */
export function oturumuSatiraCevir(
  oturum: ChatSession,
  sistemTalimati: string,
  araclar: AracTanimi[],
  temizle: (s: string) => string,
  secenekler: EgitimSecenekleri
): { satir: EgitimSatiri; bilgi: EgitimSatirBilgisi; sayac: Pick<EgitimOzeti, 'iyiYanit' | 'zayifYanit' | 'izsizYanit'> } | null {
  const { cikti, turlar, sistemBaglami, sayac } = oturumuCoz(oturum, temizle, secenekler)

  // Son öğretilecek yanıttan sonrası (cevapsız istek, zayıf yanıtlar) gereksizdir
  let son = cikti.length - 1
  while (son >= 0 && !(cikti[son].role === 'assistant' && (cikti[son] as { weight: number }).weight === 1)) son--
  if (son < 0) return null
  const govde = cikti.slice(0, son + 1)

  const satir: EgitimSatiri = {
    messages: derinTemizle<OaiMesaj[]>([{ role: 'system', content: sistemMetni(sistemTalimati, sistemBaglami) }, ...govde], temizle),
    tools: araclar
  }
  const iyiYanit = govde.filter((x) => x.role === 'assistant' && x.weight === 1).length
  return { satir, bilgi: satirBilgisi(oturum, turlar.filter((t) => t.bas <= son), iyiYanit), sayac }
}

function argumanNesnesi(metin: string): Record<string, unknown> {
  try {
    const d: unknown = JSON.parse(metin)
    if (d && typeof d === 'object' && !Array.isArray(d)) return d as Record<string, unknown>
    return { deger: d }
  } catch {
    return {}
  }
}

/**
 * OpenAI mesajlarını Gemma 4 şablonunun yapısına çevirir: argümanlar nesne olur, araç sonuçları çağrıyı yapan
 * asistan mesajının `tool_responses` listesine taşınır. Şablon araç çağrılarını mesaj metninden önce yazdığı için
 * çağrıdan önceki açıklama ayrı bir asistan mesajı olur (art arda asistan mesajları aynı model turunda kalır).
 */
export function gemmaMesajlari(mesajlar: OaiMesaj[]): GemmaMesaj[] {
  const sonuc: GemmaMesaj[] = []
  mesajlar.forEach((m, i) => {
    if (m.role === 'system' || m.role === 'user') {
      sonuc.push({ role: m.role, content: m.content })
      return
    }
    if (m.role === 'tool') return
    if (!m.tool_calls?.length) {
      sonuc.push({ role: 'assistant', content: m.content ?? '' })
      return
    }
    if (m.content?.trim()) sonuc.push({ role: 'assistant', content: m.content })
    const adlar = new Map(m.tool_calls.map((c) => [c.id, c.function.name]))
    const yanitlar: Array<{ name: string; response: string }> = []
    for (let k = i + 1; k < mesajlar.length; k++) {
      const t = mesajlar[k]
      if (t.role !== 'tool') break
      yanitlar.push({ name: adlar.get(t.tool_call_id) ?? 'unknown', response: t.content })
    }
    sonuc.push({
      role: 'assistant',
      tool_calls: m.tool_calls.map((c) => ({ function: { name: c.function.name, arguments: argumanNesnesi(c.function.arguments) } })),
      tool_responses: yanitlar
    })
  })
  return sonuc
}

/**
 * Bir oturumu Gemma 4 örneklerine çevirir. Şablon ağırlık tanımadığı için öğretilmeyecek yanıtlar dosyaya girmez:
 * art arda gelen iyi turlar bir örnek olur, zayıf ya da kayıtsız bir yanıt örneği böler. Önceki yanıtın
 * çalışmadığını söyleyen bir istekle başlayan parça, o yanıt olmadan anlamsız kalacağı için alınmaz.
 */
export function oturumuGemmayaCevir(
  oturum: ChatSession,
  sistemTalimati: string,
  araclar: AracTanimi[],
  temizle: (s: string) => string,
  secenekler: EgitimSecenekleri
): {
  satirlar: Array<{ satir: GemmaSatiri; bilgi: EgitimSatirBilgisi }>
  /** Öğretilen her yanıtın modeli (yanıt başına bir kez) */
  modeller: string[]
  iyiYanit: number
  zayifYanit: number
  izsizYanit: number
} {
  const { cikti, turlar } = oturumuCoz(oturum, temizle, secenekler)
  const satirlar: Array<{ satir: GemmaSatiri; bilgi: EgitimSatirBilgisi }> = []
  const sayac = { iyiYanit: 0, zayifYanit: 0, izsizYanit: 0 }
  let parca: OaiMesaj[] = []
  let parcaTurlari: Tur[] = []
  let sonBaglam: string | null = null
  const modeller: string[] = []

  const parcayiBitir = (): void => {
    if (parcaTurlari.length) {
      satirlar.push({
        satir: { messages: derinTemizle(gemmaMesajlari(parca), temizle), tools: araclar },
        bilgi: satirBilgisi(oturum, parcaTurlari, parcaTurlari.length)
      })
    }
    parca = []
    parcaTurlari = []
  }

  for (const t of turlar) {
    const iyi = t.kalite === 'iyi' && t.bas >= 0 && (parcaTurlari.length > 0 || !sikayetMi(t.istek))
    if (!iyi) {
      parcayiBitir()
      if (t.kalite === 'izsiz') sayac.izsizYanit++
      else sayac.zayifYanit++
      continue
    }
    if (!parcaTurlari.length) {
      parca.push({ role: 'system', content: sistemMetni(sistemTalimati, t.baglam) })
      parca.push({ role: 'user', content: t.istek })
    } else if (t.baglam !== null && t.baglam !== sonBaglam) {
      parca.push({ role: 'user', content: `[ÇALIŞMA ALANI]\n${t.baglam}\n\n[İSTEK]\n${t.istek}` })
    } else {
      parca.push({ role: 'user', content: t.istek })
    }
    if (t.baglam !== null) sonBaglam = t.baglam
    parca.push(...cikti.slice(t.bas + 1, t.son))
    parcaTurlari.push(t)
    if (t.model) modeller.push(t.model)
    sayac.iyiYanit++
  }
  parcayiBitir()
  return { satirlar, modeller, ...sayac }
}

/** Tüm oturumları çevirir; JSONL metnini, satır bilgilerini ve özeti döndürür. */
export function egitimVerisiOlustur(
  oturumlar: ChatSession[],
  sistemTalimati: string,
  araclar: ToolDef[],
  temizle: (s: string) => string,
  secenekler: EgitimSecenekleri
): { jsonl: string; bilgiler: EgitimSatirBilgisi[]; ozet: EgitimOzeti } {
  const bicimli = araclariBicimle(araclar)
  const ozet: EgitimOzeti = { oturum: 0, iyiYanit: 0, zayifYanit: 0, izsizYanit: 0, atlananOturum: 0, modeller: {}, ornek: 0 }
  const satirlar: string[] = []
  const bilgiler: EgitimSatirBilgisi[] = []
  const modeleEkle = (model: string | undefined): void => {
    if (model) ozet.modeller[model] = (ozet.modeller[model] ?? 0) + 1
  }
  const atla = (o: ChatSession): void => {
    ozet.atlananOturum++
    for (const m of o.mesajlar) if (m.rol === 'asistan' && !m.isCompactedSummary) ozet[m.egitimIzi ? 'zayifYanit' : 'izsizYanit']++
  }

  for (const o of [...oturumlar].sort((a, b) => a.olusturmaTarihi - b.olusturmaTarihi)) {
    if (!o.mesajlar.some((m) => m.rol === 'asistan')) continue

    if (secenekler.bicim === 'gemma4') {
      const r = oturumuGemmayaCevir(o, sistemTalimati, bicimli, temizle, secenekler)
      if (!r.satirlar.length) {
        atla(o)
        continue
      }
      ozet.oturum++
      ozet.iyiYanit += r.iyiYanit
      ozet.zayifYanit += r.zayifYanit
      ozet.izsizYanit += r.izsizYanit
      for (const s of r.satirlar) {
        satirlar.push(JSON.stringify(s.satir))
        bilgiler.push(s.bilgi)
      }
      r.modeller.forEach(modeleEkle)
      continue
    }

    const r = oturumuSatiraCevir(o, sistemTalimati, bicimli, temizle, secenekler)
    if (!r) {
      atla(o)
      continue
    }
    ozet.oturum++
    ozet.iyiYanit += r.sayac.iyiYanit
    ozet.zayifYanit += r.sayac.zayifYanit
    ozet.izsizYanit += r.sayac.izsizYanit
    for (const m of o.mesajlar) {
      if (m.rol !== 'asistan' || !m.egitimIzi) continue
      const sonraki = o.mesajlar.slice(o.mesajlar.indexOf(m) + 1).find((x) => x.rol === 'kullanici')
      if (yanitKalitesi(m, sonraki, secenekler) === 'iyi') modeleEkle(m.egitimIzi.model)
    }
    satirlar.push(JSON.stringify(r.satir))
    bilgiler.push(r.bilgi)
  }
  ozet.ornek = satirlar.length
  return { jsonl: satirlar.length ? `${satirlar.join('\n')}\n` : '', bilgiler, ozet }
}
