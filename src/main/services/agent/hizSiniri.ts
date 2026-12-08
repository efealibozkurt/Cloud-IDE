/**
 * Sağlayıcı istek sınırı (RPM) yönetimi. Bulut sağlayıcıların çoğu dakikadaki istek sayısını sınırlar
 * (ör. Kimi/Moonshot ücretsiz katmanda dakikada birkaç istek). Sınır aşılınca HTTP 429 döner.
 *
 * İki katman:
 *  1. Önleme: sağlayıcı yanıt başlıklarında kalan istek hakkı 0 derse ya da bir kez 429 alındıysa,
 *     aynı sağlayıcıya sonraki istekler aralıklı gönderilir. Aralık, sınır aşılmadan önceki dakikada
 *     yapılan istek sayısından öğrenilir (sınırı bilmeden tahmin edilir) ve bir süre sonra unutulur.
 *  2. Bekleme: 429 gelirse sunucunun söylediği süre (Retry-After / x-ratelimit-reset-*) kadar,
 *     söylemiyorsa artan aralıklarla beklenip yeniden denenir.
 *
 * Durum süreç içinde bellekte tutulur (agent, başlık üretimi ve özetleme aynı sınırı paylaşır).
 */

const DAKIKA = 60_000
/** Öğrenilen aralığın geçerlilik süresi: sonra sağlayıcıya yeniden tam hızda gidilir */
const OGRENME_OMRU = 10 * DAKIKA
/** Tek bir beklemenin üst sınırı */
export const AZAMI_TEK_BEKLEME = DAKIKA
/** Bir isteğin istek sınırı yüzünden toplam bekleyebileceği süre */
export const AZAMI_TOPLAM_BEKLEME = 3 * DAKIKA
/** Sunucu süre bildirmezse 429 sonrası bekleme: 5, 10, 20, 40, 60, 60… sn */
export function varsayilanBekleme(deneme: number): number {
  return Math.min(AZAMI_TEK_BEKLEME, 5000 * Math.pow(2, deneme))
}

/** "20", "1.5", "250ms", "6m0s", "1h2m3.5s" biçimlerini milisaniyeye çevirir; çözemezse null */
export function sureCoz(deger: string | null | undefined): number | null {
  if (deger == null) return null
  const s = deger.trim().toLowerCase()
  if (!s) return null
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s) * 1000)
  const parcalar = [...s.matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/g)]
  if (parcalar.length === 0 || parcalar.map((p) => p[0]).join('') !== s) return null
  let ms = 0
  for (const [, sayi, birim] of parcalar) {
    const n = Number(sayi)
    ms += birim === 'ms' ? n : birim === 's' ? n * 1000 : birim === 'm' ? n * DAKIKA : n * 60 * DAKIKA
  }
  return Math.round(ms)
}

/** Retry-After: saniye ya da HTTP tarihi */
export function retryAfterCoz(deger: string | null | undefined, simdi: number): number | null {
  if (deger == null || !deger.trim()) return null
  const sure = sureCoz(deger)
  if (sure !== null) return sure
  const t = Date.parse(deger)
  return Number.isNaN(t) ? null : Math.max(0, t - simdi)
}

interface BaslikOkuyucu {
  get(ad: string): string | null
}

/** 429 yanıtından sunucunun önerdiği bekleme süresini çıkarır (bilinen başlıklar) */
export function sunucuBeklemesi(basliklar: BaslikOkuyucu, simdi: number): number | null {
  return (
    retryAfterCoz(basliklar.get('retry-after'), simdi) ??
    sureCoz(basliklar.get('retry-after-ms')) ??
    sureCoz(basliklar.get('x-ratelimit-reset-requests')) ??
    sureCoz(basliklar.get('x-ratelimit-reset'))
  )
}

interface SaglayiciDurumu {
  /** Son bir dakikadaki istek zamanları (429'dan sonraki yeniden denemeler dahil; aralık bunun sonuncusundan ölçülür) */
  istekler: number[]
  /** Son bir dakikada başarıyla yanıtlanan isteklerin zamanları (sınır tahmini bunlardan yapılır) */
  basarililar: number[]
  /** Bu zamana kadar istek gönderilmez (sunucu söyledi ya da 429 alındı) */
  engelSonu: number
  /** Öğrenilmiş asgari istek aralığı (ms) ve geçerlilik sonu */
  aralik: number
  aralikSonu: number
}

export class HizSinirlayici {
  private durumlar = new Map<string, SaglayiciDurumu>()

  private durum(anahtar: string): SaglayiciDurumu {
    let d = this.durumlar.get(anahtar)
    if (!d) {
      d = { istekler: [], basarililar: [], engelSonu: 0, aralik: 0, aralikSonu: 0 }
      this.durumlar.set(anahtar, d)
    }
    return d
  }

  private temizle(d: SaglayiciDurumu, simdi: number): void {
    d.istekler = d.istekler.filter((t) => simdi - t < DAKIKA)
    d.basarililar = d.basarililar.filter((t) => simdi - t < DAKIKA)
    if (simdi >= d.aralikSonu) d.aralik = 0
  }

  /** Sınırı aşmamak için bir sonraki istekten önce beklenecek süre (ms); 0 = hemen gönder */
  beklemeSuresi(anahtar: string, simdi: number): number {
    const d = this.durum(anahtar)
    this.temizle(d, simdi)
    let bekle = Math.max(0, d.engelSonu - simdi)
    if (d.aralik > 0 && d.istekler.length > 0) {
      const son = d.istekler[d.istekler.length - 1]
      bekle = Math.max(bekle, son + d.aralik - simdi)
    }
    return Math.min(bekle, AZAMI_TEK_BEKLEME)
  }

  /** İstek gönderildi */
  istekYapildi(anahtar: string, simdi: number): void {
    const d = this.durum(anahtar)
    this.temizle(d, simdi)
    d.istekler.push(simdi)
  }

  /** Başarılı yanıtın başlıklarından kalan hakkı okur: hak bittiyse sıfırlanana kadar bekletir */
  yanitAlindi(anahtar: string, basliklar: BaslikOkuyucu, simdi: number): void {
    const d = this.durum(anahtar)
    this.temizle(d, simdi)
    d.basarililar.push(simdi)
    const kalan = basliklar.get('x-ratelimit-remaining-requests') ?? basliklar.get('x-ratelimit-remaining')
    if (kalan === null || kalan.trim() === '' || Number(kalan) > 0) return
    const sifirlanma = sureCoz(basliklar.get('x-ratelimit-reset-requests')) ?? sureCoz(basliklar.get('x-ratelimit-reset'))
    d.engelSonu = Math.max(d.engelSonu, simdi + Math.min(sifirlanma ?? 5000, AZAMI_TEK_BEKLEME))
  }

  /**
   * 429 alındı. Sunucunun önerdiği (yoksa varsayılan) süre kadar engel koyar ve son dakikadaki istek
   * sayısından sınırı tahmin edip istekleri aralıklandırmayı öğrenir. Beklenecek süreyi döner.
   */
  sinirAsildi(anahtar: string, onerilen: number | null, deneme: number, simdi: number): number {
    const d = this.durum(anahtar)
    this.temizle(d, simdi)
    const bekle = Math.min(Math.max(onerilen ?? varsayilanBekleme(deneme), 1000), AZAMI_TEK_BEKLEME)
    d.engelSonu = Math.max(d.engelSonu, simdi + bekle)
    // Bu dakikada n istek başarıyla yanıtlanıp sonraki reddedildiyse sınır ~n: istekleri dakikaya eşit yay.
    // Hiç başarılı istek yoksa (ör. anahtarı başka bir uygulama da kullanıyor) sınır hakkında bilgi yok.
    // 429 sonrası yeniden denemeler sayılmaz; sayılsaydı sınır yanlışlıkla dakikada 1'e inerdi.
    if (d.basarililar.length >= 1) {
      const tahminiSinir = d.basarililar.length
      d.aralik = Math.max(d.aralik, Math.ceil(DAKIKA / tahminiSinir))
      d.aralikSonu = simdi + OGRENME_OMRU
    }
    return bekle
  }

  /** Testler için */
  sifirla(): void {
    this.durumlar.clear()
  }
}

/** Uygulama genelinde paylaşılan sınırlayıcı */
export const hizSinirlayici = new HizSinirlayici()

/** 429 yanıtı kota/bakiye bitişi mi (beklemek işe yaramaz) yoksa geçici istek sınırı mı */
export function kotaBitti(govde: string): boolean {
  return /quota|insufficient|billing|credit|exceeded your current/i.test(govde)
}
