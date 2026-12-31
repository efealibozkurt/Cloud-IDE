import { randomUUID } from 'crypto'
import { basename } from 'path'
import type { AgentChangeItem, AgentToolStep } from '@shared/types'
import type { ToolCall } from './llmTypes'
import { aracCalistir, aracEtiketi, derle, type ToolContext } from './tools'
import { cokluSketchDenetle } from './anlamsalDenetim'
import type { AgentWorkspace } from './AgentWorkspace'

/** Dosya sistemini değiştiren araçlar: ardından renderer'a `changes` olayı gönderilir */
export const YAZMA_ARACLARI = new Set([
  'write_file',
  'edit_file',
  'create_sketch',
  'write_blocks',
  'delete_file',
  'rename_file',
  'delete_sketch',
  'rename_sketch',
  'save_wiring_guide'
])

/** Aynı çağrı bu sayıya ulaşınca (compile hariç) reddedilir: model aynı şeyi döngüye alıyor demektir. */
export const TEKRAR_SINIRI = 4

/** Yalnızca bilgi toplayan (dosyaya dokunmayan, derlemeyen) araçlar */
export const BILGI_ARACLARI = new Set(['search_docs', 'search_code', 'search_libraries', 'get_board_info', 'list_workspace'])

/** Aynı turda yan etki olmadan paralel çalıştırılabilen salt okunur araçlar */
export const PARALEL_OKUNUR_ARACLAR = new Set([
  'read_file',
  'list_workspace',
  'search_code',
  'search_docs',
  'get_board_info',
  'check_pins',
  'search_libraries'
])

/**
 * Arka arkaya bu kadar bilgi aracı çağrısından sonra (arada yazma/derleme yoksa) yenileri reddedilir.
 * Ölçümde modeller tanımsız bir makroyu (D_RGB) doğrulamak için 30+ arama yapıp hiç derlemeden
 * zaman aşımına uğradı; derleyici + kart ipucu bu soruyu tek adımda yanıtlar.
 */
export const ARDISIK_BILGI_SINIRI = 8

/** search_docs sorgusunu karşılaştırma için sadeleştirir: küçük harf, noktalama yok, kelime sırası önemsiz */
export function sorguImzasi(sorgu: string, kaynak = ''): string {
  const kelimeler = sorgu
    .toLocaleLowerCase('tr')
    .replace(/[^\p{L}\p{N}_]+/gu, ' ')
    .split(' ')
    .filter(Boolean)
  return `${kaynak}|${[...new Set(kelimeler)].sort().join(' ')}`
}

/**
 * Bilgi aracı çağrısının bütçeye uyup uymadığını söyler; uymuyorsa modele dönecek açıklamayı verir.
 * Yalnızca üretken çağrılar (dosya yazma/düzenleme, derleme) ardışık sayacı sıfırlar; read_file gibi
 * diğerleri ne sayılır ne sıfırlar (aramayla okumayı sırayla yaparak bütçe aşılamasın).
 */
export function bilgiButcesi(durum: { ardisikBilgi: number; aramalar: Set<string> }, call: ToolCall): string | null {
  if (!BILGI_ARACLARI.has(call.name)) {
    if (YAZMA_ARACLARI.has(call.name) || call.name === 'compile' || call.name === 'upload') durum.ardisikBilgi = 0
    return null
  }
  if (call.name === 'search_docs') {
    const imza = sorguImzasi(String(call.args.query ?? ''), String(call.args.source ?? ''))
    if (durum.aramalar.has(imza)) {
      return 'Bu aramayı (aynı kelimelerle) zaten yaptın; sonuç yukarıda ve değişmeyecek. Elindeki bilgiyle kodu yaz ve compile ile doğrula.'
    }
    durum.aramalar.add(imza)
  }
  durum.ardisikBilgi++
  if (durum.ardisikBilgi > ARDISIK_BILGI_SINIRI) {
    return (
      `Arka arkaya ${durum.ardisikBilgi - 1} bilgi araması yaptın ama hiç dosya yazmadın/derlemedin; bu arama çalıştırılmadı. ` +
      'Kartın pin, LED, buton ve çekirdek API bilgisi sistem mesajındaki KART KİMLİĞİ bölümünde. Şimdi kodu yaz ve compile ile doğrula: ' +
      'bir ad ya da fonksiyon kartta yoksa derleme hatasıyla birlikte doğrusunu söyleyen bir KART İPUCU gelir.'
    )
  }
  return null
}

export interface AracSonucu {
  call: ToolCall
  cikti: string
}

interface AdimBagimliliklari {
  ctx: ToolContext
  ws: AgentWorkspace
  runId: string
  sinyal: AbortSignal
  izinliAraclar: Set<string>
  cagriSayac: Map<string, number>
  adimlar: AgentToolStep[]
}

/** Aynı araç çağrısının kaçıncı tekrarı olduğunu sayar ve tekrar sınırını aşıp aşmadığını söyler. */
export function tekrarMi(cagriSayac: Map<string, number>, call: ToolCall): { sayi: number; asildi: boolean } {
  const imza = `${call.name}:${JSON.stringify(call.args)}`
  const sayi = (cagriSayac.get(imza) ?? 0) + 1
  cagriSayac.set(imza, sayi)
  return { sayi, asildi: sayi >= TEKRAR_SINIRI && call.name !== 'compile' }
}

/**
 * Modelin istediği araç çağrılarını çalıştırır: ardışık salt okunur araçları paralel (`Promise.all`),
 * yazma/derleme/onay/seri araçlarını sırayla yürütür; sonuç ve adım sırası modelin çağrı sırasını korur.
 * İptal edilirse AbortError fırlatır.
 */
export async function aracCagrilariniCalistir(cagrilar: ToolCall[], d: AdimBagimliliklari): Promise<AracSonucu[]> {
  // Ardışık salt okunur çağrıları paralel gruplara ayır; diğer her çağrı kendi tekil grubunda sırayla çalışır.
  const gruplar: ToolCall[][] = []
  for (const c of cagrilar) {
    const onceki = gruplar[gruplar.length - 1]
    if (onceki && PARALEL_OKUNUR_ARACLAR.has(c.name) && PARALEL_OKUNUR_ARACLAR.has(onceki[0].name)) {
      onceki.push(c)
    } else {
      gruplar.push([c])
    }
  }

  const sonuclar: AracSonucu[] = []
  for (const grup of gruplar) {
    if (d.sinyal.aborted) throw new DOMException('abort', 'AbortError')

    // Tekrar ve bilgi bütçesi kontrollerini çağrı sırasına göre senkron yap (deterministik)
    const hazirlik = grup.map((c) => {
      const etiket = aracEtiketi(c.name, c.args)
      d.ctx.emit({ runId: d.runId, type: 'tool_start', callId: c.id, name: c.name, label: etiket })
      const { sayi, asildi } = tekrarMi(d.cagriSayac, c)
      const butceAsimi = d.izinliAraclar.has(c.name) ? bilgiButcesi(d.ctx.durum, c) : null
      return { c, etiket, sayi, asildi, butceAsimi }
    })

    const grupSonuclari = await Promise.all(
      hazirlik.map(async ({ c, etiket, sayi, asildi, butceAsimi }) => {
        let ok: boolean
        let etiketSon = etiket
        let ayrinti: string | undefined
        let cikti: string
        if (!d.izinliAraclar.has(c.name)) {
          ok = false
          cikti = `Bilinmeyen/kullanılamayan araç: "${c.name}". Kullanılabilir araçlar: ${[...d.izinliAraclar].join(', ')}`
        } else if (asildi) {
          ok = false
          cikti = `UYARI: Aynı araç çağrısını ${sayi}. kez yapıyorsun ve sonuç değişmiyor. Farklı bir yaklaşım dene ya da kullanıcıya durumu açıkla.`
        } else if (butceAsimi) {
          ok = false
          cikti = butceAsimi
          d.ctx.durum.atlananBilgi++
        } else {
          const r = await aracCalistir(d.ctx, c.name, c.args)
          ok = r.ok
          etiketSon = r.label
          ayrinti = r.detail
          cikti = r.output
        }
        d.ctx.emit({ runId: d.runId, type: 'tool_end', callId: c.id, name: c.name, ok, label: etiketSon, detail: ayrinti })
        return { call: c, ok, etiketSon, ayrinti, cikti }
      })
    )

    for (const s of grupSonuclari) {
      d.adimlar.push({ callId: s.call.id, name: s.call.name, label: s.etiketSon, ok: s.ok, detail: s.ayrinti })
      sonuclar.push({ call: s.call, cikti: s.cikti })
      if (YAZMA_ARACLARI.has(s.call.name) && s.ok) {
        d.ctx.emit({ runId: d.runId, type: 'changes', changes: [...d.ws.degisiklikler] as AgentChangeItem[] })
      }
    }
  }
  return sonuclar
}

/**
 * Değişen ama henüz derlenmemiş sketch'leri derler. `hatalar`: başarısız olanların hata özetleri
 * (boşsa hepsi derlendi). `uyarilar`: derlenen ama anlamsal denetimden geçemeyen sketch'ler.
 */
export async function degisenleriDerle(
  d: Pick<AdimBagimliliklari, 'ctx' | 'ws' | 'runId' | 'adimlar'>
): Promise<{ hatalar: string[]; uyarilar: string[] }> {
  const hatalar: string[] = []
  const uyarilar: string[] = []
  let derlenenSayisi = 0
  for (const klasor of [...d.ctx.durum.derlenmemis]) {
    if (!d.ws.sketchMi(klasor)) {
      d.ctx.durum.derlenmemis.delete(klasor)
      continue
    }
    const ad = basename(klasor)
    d.ctx.emit({ runId: d.runId, type: 'status', message: `Derleniyor: ${ad}…` })
    const callId = `auto_${randomUUID().slice(0, 6)}`
    d.ctx.emit({ runId: d.runId, type: 'tool_start', callId, name: 'compile', label: `Otomatik derleme: ${ad}` })
    const r = await derle(d.ctx, klasor)
    const etiket = `${r.ok ? 'Derlendi' : 'Derleme hatası'}: ${ad}`
    d.ctx.emit({
      runId: d.runId,
      type: 'tool_end',
      callId,
      name: 'compile',
      ok: r.ok,
      label: etiket,
      detail: r.sonuc ? `${r.sonuc.errors.filter((e) => e.tur === 'error').length} hata` : undefined
    })
    d.adimlar.push({ callId, name: 'compile', label: etiket, ok: r.ok })
    if (!r.ok) hatalar.push(`### ${ad}\n${r.mesaj}`)
    else {
      derlenenSayisi++
      if (r.uyarilar?.length) uyarilar.push(`### ${ad}\n${r.uyarilar.map((u) => `- ${u}`).join('\n')}`)
    }
  }

  if (hatalar.length === 0 && derlenenSayisi > 0) {
    try {
      const acikKlasorler = d.ws.bilinenSketchKlasorleri?.() ?? []
      if (acikKlasorler.length >= 2) {
        const sketchler: Array<{ ad: string; kaynak: string }> = []
        for (const k of acikKlasorler) {
          const ozet = await d.ws.sketchOzeti(k).catch(() => null)
          if (!ozet) continue
          const parcalar: string[] = []
          for (const f of ozet.files) {
            if (!d.ws.kaynakDosyaMi(f.path)) continue
            const icerik = await d.ws.oku(f.path).catch(() => '')
            if (icerik) parcalar.push(icerik)
          }
          if (parcalar.length > 0) sketchler.push({ ad: ozet.name, kaynak: parcalar.join('\n') })
        }
        const cokluUyarilar = cokluSketchDenetle(sketchler)
        if (cokluUyarilar.length > 0) {
          uyarilar.push(`### Çoklu Sketch Tutarlılığı\n${cokluUyarilar.map((u) => `- ${u}`).join('\n')}`)
        }
      }
    } catch {
      // Çoklu sketch tutarlılık kontrolü hatasında derleme akışı bozulmaz
    }
  }

  return { hatalar, uyarilar }
}
