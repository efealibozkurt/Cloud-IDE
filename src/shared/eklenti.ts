/**
 * Blok eklentileri. Eklenti yalnızca veridir: hangi kütüphane, hangi sınıf, hangi Türkçe komutun
 * kütüphanenin hangi metodunu çağırdığı. C++ kodunu her zaman IDE üretir; paketten gelen hiçbir
 * metin koda olduğu gibi girmez (her ad, sayı ve sabit ayrı ayrı denetlenir).
 *
 * Üretilen `eklenti_<id>.h` İngilizce kütüphaneyi Türkçe adlı bir türle sarar; böylece Türkçe kod
 * yazan `servo1.açıYap(90);` der ve çevirici hiç değişmez.
 */
import { asciiAd, TURKCE_SOZLUK } from './turkceKod'
import deneyapKumandaKolu from './eklentiler/deneyap-kumanda-kolu.json'
import deneyapMesafeIsik from './eklentiler/deneyap-mesafe-isik.json'
import deneyapMotor from './eklentiler/deneyap-motor-surucu.json'
import deneyapRole from './eklentiler/deneyap-role.json'
import deneyapSicaklikNem from './eklentiler/deneyap-sicaklik-nem.json'
import deneyapToprakNemi from './eklentiler/deneyap-toprak-nemi.json'
import dht11 from './eklentiler/dht11.json'
import lcd from './eklentiler/lcd-i2c.json'
import mesafe from './eklentiler/mesafe-hcsr04.json'
import neopixel from './eklentiler/neopixel.json'
import oled from './eklentiler/oled-ssd1306.json'
import servo from './eklentiler/servo.json'

export type EklentiTuru = 'sayı' | 'ondalık' | 'metin' | 'mantık' | 'herhangi'

const SIMGE_ADLARI = ['motor', 'ekran', 'sensor', 'isik', 'ses'] as const
export type EklentiSimgesi = (typeof SIMGE_ADLARI)[number]

export interface EklentiGirdisi {
  ad: string
  tur: EklentiTuru
  varsayilan?: string | number
}

export interface EklentiKomutu {
  ad: string
  /** Bloğun üstündeki yazı; `{girdi}` ve `{nesne}` yer tutucudur */
  blok: string
  girdiler: EklentiGirdisi[]
  /** Sırayla çağrılacak kütüphane metotları: [metot, ...argümanlar] */
  cagrilar: string[][]
  dondurur?: Exclude<EklentiTuru, 'herhangi' | 'metin'>
  /** Programda kullanılmazsa kurulum'a kendiliğinden eklenir (ekran başlatmak gibi) */
  otomatik?: boolean
  /** Pin gibi kurucu argümanı seçtiren komut: nesne bu argümanlarla baştan kurulur, sonra `cagrilar` çalışır */
  yenidenKur?: string[]
  /** Cihazı bu komut başlatır; kullanılan nesneye `otomatik` komutlar eklenmez */
  baslatir?: boolean
}

export interface EklentiKutuphanesi {
  /** Kütüphane Yöneticisi'ndeki ad; başka kaynaktan kurulmaz */
  ad: string
  basliklar: string[]
}

export interface Eklenti {
  cloudidePaketi: 1
  id: string
  ad: string
  aciklama: string
  renk: string
  /** Listede görünen simge; yalnızca görünüm */
  simge?: EklentiSimgesi
  kutuphane: EklentiKutuphanesi
  kartaOzel: { esp32?: EklentiKutuphanesi; esp8266?: EklentiKutuphanesi }
  /** Kütüphanedeki C++ sınıfı */
  sinif: string
  /** Sınıfı saran Türkçe tür */
  tur: string
  /** Hazır tanımlanan nesnelerin adları */
  nesneler: string[]
  kurucu: string[]
  komutlar: EklentiKomutu[]
}

const KIMLIK = /^[a-z][a-z0-9_]{1,30}$/
const TURKCE_AD = /^[\p{L}_][\p{L}\p{N}_]{0,30}$/u
const CPP_AD = /^[A-Za-z_][A-Za-z0-9_]{0,60}$/
const BASLIK = /^[A-Za-z0-9_-]{1,60}\.h$/
// Baştaki tire komut satırı seçeneği, `@` ya da `/` başka bir kaynak olurdu
const KUTUPHANE_ADI = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,60}$/
const SAYI = /^(-?\d{1,9}(\.\d{1,6})?|0x[0-9A-Fa-f]{1,8})$/
const SABIT = /^[A-Z][A-Z0-9_]{0,60}$/
const TURLER: readonly string[] = ['sayı', 'ondalık', 'metin', 'mantık', 'herhangi']

function hata(mesaj: string): never {
  throw new Error(`Eklenti geçersiz: ${mesaj}`)
}

const nesne = (v: unknown, yer: string): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : hata(`${yer} bir nesne olmalı`)

const dizi = (v: unknown, yer: string, enCok: number, enAz = 0): unknown[] =>
  Array.isArray(v) && v.length >= enAz && v.length <= enCok ? v : hata(`${yer} ${enAz}-${enCok} öğeli bir liste olmalı`)

const metin = (v: unknown, desen: RegExp, yer: string): string =>
  typeof v === 'string' && desen.test(v) ? v : hata(`${yer} uygun değil: ${JSON.stringify(v)}`)

/** Ekranda ve yorum satırında görünen yazı: satır sonu ve `\` olamaz (yorum alt satıra taşardı) */
const yazi = (v: unknown, yer: string): string => metin(v, /^[^\\\u0000-\u001f\u007f\u2028\u2029]{1,120}$/, yer)

const turkceAd = (v: unknown, yer: string): string => {
  const ad = metin(v, TURKCE_AD, yer)
  return Object.hasOwn(TURKCE_SOZLUK, ad) ? hata(`${yer} ayrılmış bir kelime: ${ad}`) : ad
}

function kutuphane(v: unknown, yer: string): EklentiKutuphanesi {
  const k = nesne(v, yer)
  return {
    ad: metin(k.ad, KUTUPHANE_ADI, `${yer}.ad`),
    basliklar: dizi(k.basliklar, `${yer}.basliklar`, 6, 1).map((b) => metin(b, BASLIK, `${yer}.basliklar`))
  }
}

function komut(v: unknown): EklentiKomutu {
  const k = nesne(v, 'komut')
  const ad = metin(k.ad, TURKCE_AD, 'komut adı')
  const girdiler = dizi(k.girdiler ?? [], `${ad}.girdiler`, 6).map((g): EklentiGirdisi => {
    const girdi = nesne(g, `${ad}.girdiler`)
    const tur = TURLER.includes(girdi.tur as string) ? (girdi.tur as EklentiTuru) : hata(`${ad}: bilinmeyen girdi türü`)
    const v = girdi.varsayilan
    const varsayilan = typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' ? yazi(v, `${ad}.varsayilan`) : undefined
    return { ad: metin(girdi.ad, TURKCE_AD, `${ad}: girdi adı`), tur, varsayilan }
  })
  const adlar = girdiler.map((g) => g.ad)
  if (new Set(adlar).size !== adlar.length || adlar.includes('nesne')) hata(`${ad}: girdi adları farklı olmalı ve "nesne" olamaz`)
  const arguman = (a: unknown): string =>
    typeof a === 'string' && (adlar.includes(a) || a === '&Wire' || SAYI.test(a) || SABIT.test(a))
      ? a
      : hata(`${ad}: argüman yalnızca girdi adı, sayı, BÜYÜK_HARFLİ sabit ya da &Wire olabilir: ${JSON.stringify(a)}`)
  const yenidenKur = k.yenidenKur === undefined ? undefined : dizi(k.yenidenKur, `${ad}.yenidenKur`, 8, 1).map(arguman)
  const cagrilar = dizi(k.cagrilar ?? [], `${ad}.cagrilar`, 6, yenidenKur ? 0 : 1).map((c) => {
    const [metot, ...argumanlar] = dizi(c, `${ad}.cagrilar`, 9, 1)
    return [metin(metot, CPP_AD, `${ad}: metot adı`), ...argumanlar.map(arguman)]
  })
  const blok = yazi(k.blok, `${ad}.blok`)
  const tutucular = [...blok.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]).filter((t) => t !== 'nesne')
  if (tutucular.length !== adlar.length || adlar.some((a) => !tutucular.includes(a))) hata(`${ad}: blok yazısında her girdi bir kez geçmeli`)
  const sonuc: EklentiKomutu = { ad, blok, girdiler, cagrilar }
  if (k.dondurur !== undefined) {
    if (!['sayı', 'ondalık', 'mantık'].includes(k.dondurur as string) || cagrilar.length !== 1) hata(`${ad}: değer döndüren komut tek çağrı olmalı`)
    sonuc.dondurur = k.dondurur as EklentiKomutu['dondurur']
  }
  if (yenidenKur) {
    if (sonuc.dondurur) hata(`${ad}: yenidenKur kullanan komut değer döndüremez`)
    sonuc.yenidenKur = yenidenKur
  }
  if (k.baslatir === true) sonuc.baslatir = true
  if (k.otomatik === true) {
    if (girdiler.length || sonuc.dondurur) hata(`${ad}: otomatik komutun girdisi ve dönüş değeri olamaz`)
    sonuc.otomatik = true
  }
  return sonuc
}

/** Paketi denetler ve yalnızca bilinen alanlardan oluşan temiz bir kopyasını döndürür */
export function eklentiDogrula(veri: unknown): Eklenti {
  const p = nesne(veri, 'paket')
  if (p.cloudidePaketi !== 1) hata('cloudidePaketi 1 olmalı')
  const ozel = nesne(p.kartaOzel ?? {}, 'kartaOzel')
  const komutlar = dizi(p.komutlar, 'komutlar', 40, 1).map(komut)
  if (new Set(komutlar.map((k) => k.ad)).size !== komutlar.length) hata('komut adları farklı olmalı')
  const nesneler = dizi(p.nesneler, 'nesneler', 8, 1).map((n) => turkceAd(n, 'nesne adı'))
  const sinif = metin(p.sinif, CPP_AD, 'sinif')
  const tur = turkceAd(p.tur, 'tur')
  // Bunlar aynı olursa üretilen başlık derlenmez; hatayı derleyici yerine burada söyleriz
  if (asciiAd(tur) === sinif) hata('tur ile sinif aynı olamaz')
  if (nesneler.includes(tur) || new Set(nesneler).size !== nesneler.length) hata('nesne adları farklı olmalı ve tur ile aynı olamaz')
  if (komutlar.some((k) => k.ad === 'cihaz' || k.ad === tur)) hata('komut adı "cihaz" ya da tur adı olamaz')
  return {
    cloudidePaketi: 1,
    id: metin(p.id, KIMLIK, 'id'),
    ad: yazi(p.ad, 'ad'),
    aciklama: yazi(p.aciklama, 'aciklama'),
    renk: metin(p.renk, /^#[0-9a-fA-F]{6}$/, 'renk'),
    ...(p.simge === undefined
      ? {}
      : { simge: SIMGE_ADLARI.find((s) => s === p.simge) ?? hata(`simge şunlardan biri olmalı: ${SIMGE_ADLARI.join(', ')}`) }),
    kutuphane: kutuphane(p.kutuphane, 'kutuphane'),
    kartaOzel: {
      ...(ozel.esp32 ? { esp32: kutuphane(ozel.esp32, 'kartaOzel.esp32') } : {}),
      ...(ozel.esp8266 ? { esp8266: kutuphane(ozel.esp8266, 'kartaOzel.esp8266') } : {})
    },
    sinif,
    tur,
    nesneler,
    kurucu: dizi(p.kurucu ?? [], 'kurucu', 8).map((a) =>
      typeof a === 'string' && (a === '&Wire' || SAYI.test(a) || SABIT.test(a)) ? a : hata(`kurucu argümanı uygun değil: ${JSON.stringify(a)}`)
    ),
    komutlar
  }
}

/** Geçersiz olanları atlar; proje dosyasından gelen tanımlar için */
export function gecerliEklentiler(veriler: unknown): Eklenti[] {
  if (!Array.isArray(veriler)) return []
  return veriler.flatMap((v) => {
    try {
      return [eklentiDogrula(v)]
    } catch {
      return []
    }
  })
}

export const HAZIR_EKLENTILER: readonly Eklenti[] = [
  servo,
  oled,
  mesafe,
  dht11,
  neopixel,
  lcd,
  deneyapSicaklikNem,
  deneyapMesafeIsik,
  deneyapToprakNemi,
  deneyapRole,
  deneyapKumandaKolu,
  deneyapMotor
].map(eklentiDogrula)

/**
 * İçeriği uygulamayla gelen paketle birebir aynı. Yalnızca kimliğe bakmak yetmez: paylaşılan bir proje
 * hazır bir eklentinin adıyla başka bir tanım taşıyabilir.
 * Hazır bir paket değiştirilirse eski projeler "doğrulanmamış" görünür; o gün eski sürümleri de tutmak gerekir.
 */
export function dogrulanmisMi(eklenti: Eklenti): boolean {
  const hazir = HAZIR_EKLENTILER.find((h) => h.id === eklenti.id)
  // Simge yalnızca görünümdür; simgesi olmadan kaydedilmiş proje de aynı eklentidir
  const oz = (e: Eklenti): string => JSON.stringify({ ...e, simge: undefined })
  return hazir !== undefined && oz(hazir) === oz(eklenti)
}

const DOSYA_SINIRI = 100_000

/** Kullanıcının seçtiği dosya; `digerleri` daha önce yüklenen eklentilerdir */
export function eklentiDosyasiOku(icerik: string, digerleri: readonly Eklenti[]): Eklenti {
  if (icerik.length > DOSYA_SINIRI) hata('dosya çok büyük')
  let veri: unknown
  try {
    veri = JSON.parse(icerik.replace(/^\uFEFF/, ''))
  } catch (err) {
    hata(`dosya JSON olarak okunamadı (${err instanceof Error ? err.message : String(err)})`)
  }
  const eklenti = eklentiDogrula(veri)
  if (HAZIR_EKLENTILER.some((h) => h.id === eklenti.id)) hata(`"${eklenti.id}" hazır bir eklentinin kimliği; başka bir id kullan`)
  const adlar = (e: Eklenti): string[] => [e.tur, ...e.nesneler]
  for (const diger of [...HAZIR_EKLENTILER, ...digerleri]) {
    if (diger.id === eklenti.id) continue
    const ortak = adlar(eklenti).find((ad) => adlar(diger).includes(ad))
    if (ortak) hata(`"${ortak}" adı "${diger.ad}" eklentisinde de var; aynı projede derlenmezdi`)
  }
  return eklenti
}

/** Kartın mimarisine göre kurulacak kütüphane */
export function eklentiKutuphanesi(eklenti: Eklenti, fqbn: string | null | undefined): EklentiKutuphanesi {
  const mimari = (fqbn ?? '').split(':')[1]
  return (mimari === 'esp32' || mimari === 'esp8266' ? eklenti.kartaOzel[mimari] : undefined) ?? eklenti.kutuphane
}

export const eklentiDosyaAdi = (id: string): string => `eklenti_${id}.h`
export const EKLENTI_ISARETI = '// cloudide:eklenti '

const CPP_TURU: Record<EklentiTuru, string> = { sayı: 'long', ondalık: 'float', metin: 'const String&', mantık: 'bool', herhangi: '' }

function komutKodu(k: EklentiKomutu, sinif: string): string {
  const parametre = new Map(k.girdiler.map((g, i) => [g.ad, `p${i + 1}`]))
  // `herhangi` girdiler şablon olur: sayı da metin de yazılabilir
  const sablon = k.girdiler.flatMap((g, i) => (g.tur === 'herhangi' ? [`typename T${i + 1}`] : []))
  const imza = k.girdiler.map((g, i) => `${g.tur === 'herhangi' ? `T${i + 1}` : CPP_TURU[g.tur]} p${i + 1}`).join(', ')
  const degerler = (argumanlar: string[]): string => argumanlar.map((a) => parametre.get(a) ?? a).join(', ')
  const cagri = ([metot, ...argumanlar]: string[]): string => `cihaz.${metot}(${degerler(argumanlar)})`
  const donus = k.dondurur ? CPP_TURU[k.dondurur] : 'void'
  const govde = k.dondurur
    ? [`return ${cagri(k.cagrilar[0])};`]
    : [...(k.yenidenKur ? [`cihaz = ${sinif}(${degerler(k.yenidenKur)});`] : []), ...k.cagrilar.map((c) => `${cagri(c)};`)]
  return [
    `  // ${k.ad}`,
    ...(sablon.length ? [`  template <${sablon.join(', ')}>`] : []),
    `  ${donus} ${asciiAd(k.ad)}(${imza}) {`,
    ...govde.map((s) => `    ${s}`),
    '  }'
  ].join('\n')
}

/** Derlemeye girecek sarmalayıcı başlık dosyası */
export function eklentiBasligi(e: Eklenti): string {
  const ekle = (k: EklentiKutuphanesi): string[] => k.basliklar.map((b) => `#include <${b}>`)
  const ozel = (Object.entries(e.kartaOzel) as [string, EklentiKutuphanesi][]).map(([mimari, k]) => ({ mimari, k }))
  const basliklar = ozel.length
    ? [
        ...ozel.flatMap(({ mimari, k }, i) => [`#${i ? 'elif' : 'if'} defined(ARDUINO_ARCH_${mimari.toUpperCase()})`, ...ekle(k)]),
        '#else',
        ...ekle(e.kutuphane),
        '#endif'
      ]
    : ekle(e.kutuphane)
  const tur = asciiAd(e.tur)
  return [
    `${EKLENTI_ISARETI}${e.id}`,
    `// Cloud IDE bu dosyayı "${e.ad}" eklentisinden üretti; elle yapılan değişiklikler silinir.`,
    '#pragma once',
    ...basliklar,
    '',
    `struct ${tur} {`,
    `  ${e.sinif} cihaz${e.kurucu.length ? `{${e.kurucu.join(', ')}}` : ''};`,
    '',
    e.komutlar.map((k) => komutKodu(k, e.sinif)).join('\n\n'),
    '};',
    '',
    `${tur} ${e.nesneler.map(asciiAd).join(', ')};`,
    ''
  ].join('\n')
}

export const eklentiBlokTuru = (id: string, komut: string): string => `ek.${id}.${komut}`

/** `ek.<id>.<komut>` blok türünün eklentisi ve komutu */
export function eklentiKomutunuBul(eklentiler: readonly Eklenti[], tur: string): { eklenti: Eklenti; komut: EklentiKomutu } | null {
  const [on, id, ad] = tur.split('.')
  if (on !== 'ek') return null
  const eklenti = eklentiler.find((e) => e.id === id)
  const komut = eklenti?.komutlar.find((k) => k.ad === ad)
  return eklenti && komut ? { eklenti, komut } : null
}
