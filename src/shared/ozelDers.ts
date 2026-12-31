/**
 * Öğretmenin hazırladığı dersler. Ders dosyası yalnızca veridir: yazılar, başlangıç projesi ve çözüm.
 * Adım denetimi düz metin karşılaştırmasıdır (boşluklar yok sayılır); dosyadan desen ya da kod çalıştırılmaz.
 */
import { blokDosyasiOku, blokDosyasiYaz } from './bloktanKod'
import { dersKartAdi, type Ders, type DersAdimi, type DersKarti } from './dersler'
import { asciiAd, TURKCE_ISARETI, turkceMi } from './turkceKod'

export type DersBolumu = 'kurulum' | 'dongu'

export interface OzelAdim {
  metin: string
  /** Öğrencinin kodunda bulunması gereken satır; yoksa adım yalnızca bilgidir */
  satir?: string
  bolum?: DersBolumu
}

export interface OzelDers {
  cloudideDers: 1
  id: string
  baslik: string
  ozet: string
  ogrenilen: string
  /** Dersin hazırlandığı kart; pin numaraları buna göredir */
  kart: DersKarti
  parcalar: string[]
  baglanti: string[]
  adimlar: OzelAdim[]
  gorev: string
  /** Öğrencinin açacağı .ino içeriği */
  baslangic: string
  cozum: string
}

const KIMLIK = /^[a-z0-9_]{1,40}$/
const KARTLAR: readonly string[] = ['uno', 'deneyapmini', 'deneyapkart', 'deneyapv2', 'deneyapg', 'esp32', 'esp32yeni', 'esp8266']
export const DERS_DOSYA_SINIRI = 300_000
const KOD_SINIRI = 120_000

function hata(mesaj: string): never {
  throw new Error(`Ders dosyası geçersiz: ${mesaj}`)
}

const nesne = (v: unknown, yer: string): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : hata(`${yer} bir nesne olmalı`)

/** Tek satırlık yazı; `bos` verilmezse en az bir karakter gerekir */
function yazi(v: unknown, yer: string, enCok: number, bos = false): string {
  if (bos && (v === undefined || v === '')) return ''
  return typeof v === 'string' && v.length > 0 && v.length <= enCok && !/[\u0000-\u001f\u007f\u2028\u2029]/.test(v)
    ? v
    : hata(`${yer} uygun değil`)
}

const liste = (v: unknown, yer: string, enCok: number): unknown[] =>
  Array.isArray(v) && v.length <= enCok ? v : hata(`${yer} en fazla ${enCok} öğeli bir liste olmalı`)

const kod = (v: unknown, yer: string): string =>
  typeof v === 'string' && v.length > 0 && v.length <= KOD_SINIRI && !v.includes('\u0000') ? v : hata(`${yer} uygun değil`)

export function ozelDersDogrula(veri: unknown): OzelDers {
  const d = nesne(veri, 'ders')
  if (d.cloudideDers !== 1) hata('cloudideDers 1 olmalı')
  const adimlar = liste(d.adimlar, 'adimlar', 30).map((a): OzelAdim => {
    const adim = nesne(a, 'adım')
    const metin = yazi(adim.metin, 'adım yazısı', 500)
    if (adim.satir === undefined) return { metin }
    const bolum: DersBolumu = adim.bolum === 'kurulum' ? 'kurulum' : 'dongu'
    return { metin, satir: yazi(adim.satir, 'adım satırı', 300), bolum }
  })
  if (!adimlar.length) hata('en az bir adım olmalı')
  return {
    cloudideDers: 1,
    id: typeof d.id === 'string' && KIMLIK.test(d.id) ? d.id : hata('id uygun değil'),
    baslik: yazi(d.baslik, 'baslik', 80),
    ozet: yazi(d.ozet, 'ozet', 300, true),
    ogrenilen: yazi(d.ogrenilen, 'ogrenilen', 200, true),
    kart: KARTLAR.includes(d.kart as string) ? (d.kart as DersKarti) : hata('kart bilinmiyor'),
    parcalar: liste(d.parcalar ?? [], 'parcalar', 20).map((p) => yazi(p, 'parça', 200)),
    baglanti: liste(d.baglanti ?? [], 'baglanti', 20).map((p) => yazi(p, 'bağlantı', 300)),
    adimlar,
    gorev: yazi(d.gorev, 'gorev', 500, true),
    baslangic: kod(d.baslangic, 'baslangic'),
    cozum: kod(d.cozum, 'cozum')
  }
}

/** Geçersiz kayıtları atlar */
export function gecerliDersler(veriler: unknown): OzelDers[] {
  if (!Array.isArray(veriler)) return []
  return veriler.flatMap((v) => {
    try {
      return [ozelDersDogrula(v)]
    } catch {
      return []
    }
  })
}

export function ozelDersOku(icerik: string): OzelDers {
  if (icerik.length > DERS_DOSYA_SINIRI) hata('dosya çok büyük')
  let veri: unknown
  try {
    veri = JSON.parse(icerik.replace(/^\uFEFF/, ''))
  } catch {
    hata('dosya JSON olarak okunamadı')
  }
  return ozelDersDogrula(veri)
}

const sade = (satir: string): string => satir.replace(/\s+/g, '')

/** Blok çevirisinin, öğrenci istemeden kurulum'a eklediği satırlar */
const KENDILIGINDEN = /^(Seri\.başlat\(115200\)|pinAyarla\([^,]+, ÇIKIŞ\)|[\p{L}_][\p{L}\p{N}_]*\.başlat\(\));$/u

export interface DersSatiri {
  satir: string
  bolum: DersBolumu
  /** Kendiliğinden eklenen hazırlık satırı; adım olarak önerilmez, istenirse seçilebilir */
  kendiliginden?: true
}

/** Çözümdeki, adıma koşul yapılabilecek satırlar */
export function dersSatirlari(dosya: string): DersSatiri[] {
  const blok = blokDosyasiOku(dosya)
  const govde = (blok?.kod ?? dosya).replace(/\/\/.*$/gm, '')
  let bolum: DersBolumu = 'kurulum'
  return govde.split('\n').flatMap((ham): DersSatiri[] => {
    const satir = ham.trim()
    if (/^(boş\s+döngü|void\s+loop)\s*\(/.test(satir)) {
      bolum = 'dongu'
      return []
    }
    if (!satir || /^[{}]+;?$/.test(satir) || satir.startsWith('#') || /^(boş\s+kurulum|void\s+setup)\s*\(/.test(satir)) return []
    return [{ satir, bolum, ...(blok && bolum === 'kurulum' && KENDILIGINDEN.test(satir) ? { kendiliginden: true as const } : {}) }]
  })
}

/** Çözümle aynı türde boş bir proje; blok projesinde eklenti tanımları ve değişkenler korunur */
export function bosBaslangic(cozum: string): string {
  const blok = blokDosyasiOku(cozum)
  if (blok && !blok.elleDegismis) {
    const { eklentiler, variables } = blok.durum
    return blokDosyasiYaz({
      blocks: { languageVersion: 0, blocks: [{ type: 'bi_kurulum', x: 24, y: 24 }, { type: 'bi_dongu', x: 24, y: 160 }] },
      ...(variables ? { variables } : {}),
      ...(eklentiler ? { eklentiler } : {})
    })
  }
  return turkceMi(cozum)
    ? `${TURKCE_ISARETI}\nboş kurulum() {\n}\n\nboş döngü() {\n}\n`
    : 'void setup() {\n}\n\nvoid loop() {\n}\n'
}

/** Proje klasörü adı yalnızca ASCII olabilir */
const projeAdi = (baslik: string): string =>
  `Ders_${asciiAd(baslik.replace(/[^\p{L}\p{N}]+/gu, '_')).replace(/[^A-Za-z0-9_]+/g, '').replace(/^_+|_+$/g, '').slice(0, 40) || 'Ozel'}`

export const OZEL_ON_EKI = 'ozel-'

/** Hazır derslerle aynı biçime çevirir; `kart` seçili karttır */
export function dersiHazirla(d: OzelDers, kart: DersKarti): Ders {
  const gereken = new Map<string, number>()
  const adimlar = d.adimlar.map((a): DersAdimi => {
    if (!a.satir) return { metin: a.metin }
    const bolum = a.bolum ?? 'dongu'
    const aranan = sade(a.satir)
    // Aynı satırı isteyen ikinci adım, satırın iki kez yazılmasını ister
    const anahtar = `${bolum}:${aranan}`
    const kac = (gereken.get(anahtar) ?? 0) + 1
    gereken.set(anahtar, kac)
    return { metin: a.metin, tamam: (k) => k[bolum].split('\n').filter((s) => sade(s) === aranan).length >= kac }
  })
  const baglanti =
    kart === d.kart ? d.baglanti : [`Bu ders ${dersKartAdi(d.kart)} için hazırlandı; pin numaraları sende farklı olabilir.`, ...d.baglanti]
  return {
    id: `${OZEL_ON_EKI}${d.id}`,
    projeAdi: projeAdi(d.baslik),
    baslik: d.baslik,
    ozet: d.ozet,
    ogrenilen: d.ogrenilen,
    icerik: () => ({ parcalar: d.parcalar, baglanti, adimlar, gorev: d.gorev, baslangic: d.baslangic, cozum: d.cozum })
  }
}
