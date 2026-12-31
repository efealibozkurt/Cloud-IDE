import { useSyncExternalStore } from 'react'
import { gecerliEklentiler, HAZIR_EKLENTILER, type Eklenti } from '@shared/eklenti'

/**
 * Menüye eklenen eklentilerin kimlikleri ve dosyadan yüklenen tanımlar. Kütüphane paneli ile blok
 * editörü aynı listeyi gösterir: biri değiştirince öteki de güncellenir.
 */
/** Dosyadan bir eklenti yüklendiğinde yayınlanır; açık blok editörü projesini yeni tanıma geçirir */
export const YUKLEME_OLAYI = 'cloudide:eklenti-yuklendi'
const EKLENENLER = 'cloud_ide_eklentiler'
const YUKLENENLER = 'cloud_ide_eklenti_dosyalari'

const dinleyiciler = new Set<() => void>()
const abone = (dinle: () => void): (() => void) => {
  dinleyiciler.add(dinle)
  return () => void dinleyiciler.delete(dinle)
}

/** Kayıt değişmedikçe aynı diziyi döndürür (useSyncExternalStore bunu ister) */
function saklanan<T>(anahtar: string, coz: (veriler: unknown[]) => T): () => T {
  let ham: string | null | undefined
  let deger: T
  return () => {
    const yeni = localStorage.getItem(anahtar)
    if (yeni !== ham) {
      ham = yeni
      let veriler: unknown = []
      try {
        veriler = JSON.parse(yeni ?? '[]')
      } catch {
        // bozuk kayıt boş liste sayılır
      }
      deger = coz(Array.isArray(veriler) ? veriler : [])
    }
    return deger
  }
}

const eklenenleriOku = saklanan(EKLENENLER, (v) => v.filter((x): x is string => typeof x === 'string'))
/** Saklanan tanımlar yeniden denetlenir; hazır bir eklentinin yerini alamazlar */
const yuklenenleriOku = saklanan(YUKLENENLER, (v) => gecerliEklentiler(v).filter((e) => !HAZIR_EKLENTILER.some((h) => h.id === e.id)))

function yaz(anahtar: string, deger: unknown): void {
  localStorage.setItem(anahtar, JSON.stringify(deger))
  dinleyiciler.forEach((dinle) => dinle())
}

export function eklentiSec(id: string, ekli: boolean): void {
  yaz(EKLENENLER, [...eklenenleriOku().filter((x) => x !== id), ...(ekli ? [id] : [])])
}

export function eklentiSakla(eklenti: Eklenti): void {
  yaz(YUKLENENLER, [...yuklenenleriOku().filter((e) => e.id !== eklenti.id), eklenti])
  eklentiSec(eklenti.id, true)
  window.dispatchEvent(new CustomEvent<Eklenti>(YUKLEME_OLAYI, { detail: eklenti }))
}

export function eklentiSil(eklenti: Eklenti): void {
  yaz(YUKLENENLER, yuklenenleriOku().filter((e) => e.id !== eklenti.id))
  eklentiSec(eklenti.id, false)
}

/** Bileşen dışından (ör. asistan isteği) okumak için */
export const eklentiDeposunuOku = (): { eklenenler: string[]; yuklenenler: Eklenti[] } => ({
  eklenenler: eklenenleriOku(),
  yuklenenler: yuklenenleriOku()
})

export function useEklentiDeposu(): { eklenenler: string[]; yuklenenler: Eklenti[] } {
  return {
    eklenenler: useSyncExternalStore(abone, eklenenleriOku),
    yuklenenler: useSyncExternalStore(abone, yuklenenleriOku)
  }
}

/** Projenin kendi tanımı aynı kimlikli eklentinin yerine geçer; sıra, blok kullanıldıkça değişmez */
export function eklentileriBirlestir(projeninkiler: Eklenti[], yuklenenler: readonly Eklenti[] = []): Eklenti[] {
  const temel = [...HAZIR_EKLENTILER, ...yuklenenler]
  return [
    ...temel.map((t) => projeninkiler.find((p) => p.id === t.id) ?? t),
    ...projeninkiler.filter((p) => !temel.some((t) => t.id === p.id))
  ]
}
