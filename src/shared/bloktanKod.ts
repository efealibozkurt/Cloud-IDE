/**
 * Blok programı → Türkçe kod. Blockly'nin kaydettiği durumu (JSON) okur; Blockly'ye ve DOM'a bağlı değildir.
 *
 * Blok projesi ayrı bir dosya tutmaz: .ino dosyasında önce üretilen Türkçe kod, en sonda da blokların
 * kendisi tek bir yorum satırı olarak durur. Böylece kaydetme, sürüm geçmişi, paylaşım ve derleme
 * olduğu gibi çalışır.
 */
import { ANALOG_PINI, PIN_ADI } from './kartPinAdlari'
import { BUTON_KOMUTU, RGB_KOMUTU } from './kartYardimcilari'
import { eklentiDosyaAdi, eklentiKomutunuBul, gecerliEklentiler, type Eklenti } from './eklenti'
import { SERI_UYELERI, TURKCE_ISARETI, TURKCE_SOZLUK } from './turkceKod'

export interface Blok {
  id?: string
  type: string
  x?: number
  y?: number
  fields?: Record<string, unknown>
  inputs?: Record<string, { block?: Blok; shadow?: Blok }>
  next?: { block?: Blok }
  extraState?: { elseIfCount?: number; hasElse?: boolean }
  enabled?: boolean
  disabledReasons?: string[]
}

export interface BlokDurumu {
  blocks?: { languageVersion?: number; blocks?: Blok[] }
  variables?: { id: string; name: string }[]
  /** Kullanılan eklenti paketleri; proje, paket kurulu olmayan bilgisayarda da açılsın diye dosyada durur */
  eklentiler?: Eklenti[]
}

// Sıra önemli: bir değişkene birden çok tür atanırsa listede sonra gelen kazanır
const TUR_SIRASI = ['mantık', 'tam', 'uzun', 'işaretsiz uzun', 'ondalık', 'metin'] as const
type Tur = (typeof TUR_SIRASI)[number]

const BASLANGIC_DEGERI: Record<Tur, string> = {
  mantık: 'yanlış',
  tam: '0',
  uzun: '0',
  'işaretsiz uzun': '0',
  ondalık: '0',
  metin: '""'
}

const genisTur = (a: Tur, b: Tur): Tur => (TUR_SIRASI.indexOf(a) >= TUR_SIRASI.indexOf(b) ? a : b)

const AYRILMIS = new Set([
  ...Object.keys(TURKCE_SOZLUK),
  ...Object.values(TURKCE_SOZLUK),
  ...Object.keys(SERI_UYELERI),
  ...(
    'alignas alignof and asm auto bitor bitand break case catch char class compl concept const constexpr continue ' +
    'decltype default delete do double dynamic_cast enum explicit export extern false float for friend goto if inline ' +
    'int long mutable namespace new noexcept not nullptr operator or private protected public register return short ' +
    'signed sizeof static struct switch template this throw true try typedef typeid typename union unsigned using ' +
    'virtual void volatile wchar_t while xor abs bit min max word round sq pow sqrt sin cos tan exp log PI F setup loop ' +
    'main size_t uint8_t uint16_t uint32_t int8_t int16_t int32_t boolean array String Serial Wire SPI EEPROM interrupts'
  ).split(' ')
])

function adTemizle(ad: string): string {
  const temiz = ad.trim().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '') || 'değişken'
  return /^\p{N}/u.test(temiz) ? `d_${temiz}` : temiz
}

/** Arduino'nun hazır adlarıyla (A0, D13, B101, LED_BUILTIN…) ve dil kelimeleriyle çakışanı ayırır */
function bosAd(istenen: string, dolu: Set<string>): string {
  let ad = istenen
  for (let n = 2; dolu.has(ad) || AYRILMIS.has(ad) || /^(A|D)\d+$|^B[01]+$/.test(ad); n++) ad = `${istenen}_${n}`
  dolu.add(ad)
  return ad
}

const etkin = (blok: Blok): boolean => blok.enabled !== false && !blok.disabledReasons?.length
const giris = (blok: Blok, ad: string): Blok | undefined => {
  const g = blok.inputs?.[ad]
  return g?.block && etkin(g.block) ? g.block : g?.shadow
}
const alan = (blok: Blok, ad: string): string => String(blok.fields?.[ad] ?? '')
const degiskenKimligi = (blok: Blok): string => (blok.fields?.VAR as { id?: string } | undefined)?.id ?? ''

function* tumBloklar(blok: Blok | undefined): Generator<Blok> {
  for (let b = blok; b; b = b.next?.block) {
    if (etkin(b)) {
      yield b
      for (const ad of Object.keys(b.inputs ?? {})) yield* tumBloklar(giris(b, ad))
    }
  }
}

/** Tam sayı/ondalık gibi sabit bir sayı bloğuysa değeri, değilse null */
const sabitSayi = (blok: Blok | undefined): number | null =>
  blok?.type === 'math_number' ? Number(blok.fields?.NUM ?? 0) : null

function metinSabiti(metin: string): string {
  const kacisli = metin
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, '\\n')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
  return `"${kacisli}"`
}

/** Dosyadan gelen alan koda olduğu gibi girmez: yalnızca D4, A0 gibi adlar */
const pinAdi = (b: Blok, yoksa: string): string => {
  const ad = String(b.fields?.PIN ?? '')
  return PIN_ADI.test(ad) ? ad : yoksa
}

/** Karttaki RGB LED bloğunun renkleri; göz almasın diye kısık tutulur */
export const RGB_RENKLERI: Record<string, string> = {
  KIRMIZI: '64, 0, 0',
  YESIL: '0, 64, 0',
  MAVI: '0, 0, 64',
  SARI: '64, 40, 0',
  MOR: '40, 0, 64',
  TURKUAZ: '0, 48, 48',
  BEYAZ: '48, 48, 48',
  KAPALI: '0, 0, 0'
}

/** Blok durumundan Türkçe kaynak kod (işaret satırı dahil, blok satırı hariç) */
export function bloklardanKod(durum: BlokDurumu, iz?: (blok: Blok) => number | undefined): string {
  const kokler = (durum.blocks?.blocks ?? []).filter(etkin)
  const govdeler = (tur: string): Blok | undefined => {
    const kok = kokler.find((b) => b.type === tur)
    return kok && giris(kok, 'GOVDE')
  }
  const kurulum = govdeler('bi_kurulum')
  const dongu = govdeler('bi_dongu')
  const kullanilan = [...tumBloklar(kurulum), ...tumBloklar(dongu)]
  // Dosyadan okunan tanımlar güvenilmez; kod üretmeden önce yeniden denetlenir
  const eklentiler = gecerliEklentiler(durum.eklentiler)
  const eklentiBloklari = kullanilan.flatMap((b) => {
    const bulunan = eklentiKomutunuBul(eklentiler, b.type)
    if (!bulunan) return []
    const { nesneler } = bulunan.eklenti
    return [{ ...bulunan, nesne: nesneler.includes(alan(b, 'NESNE')) ? alan(b, 'NESNE') : nesneler[0] }]
  })

  // Değişken adları
  const dolu = new Set<string>(eklentiler.flatMap((e) => [e.tur, ...e.nesneler]))
  const adlar = new Map<string, string>()
  for (const d of durum.variables ?? []) adlar.set(d.id, bosAd(adTemizle(d.name), dolu))

  // Değişken türleri: atamalar birbirine bağlı olabildiği için değişmeyene dek yinelenir
  const turler = new Map<string, Tur>()
  const turu = (b: Blok | undefined): Tur => {
    if (!b) return 'tam'
    switch (b.type) {
      case 'text':
        return 'metin'
      case 'logic_boolean':
      case 'logic_compare':
      case 'logic_operation':
      case 'logic_negate':
      case 'bi_dijital_oku':
      case 'bi_buton':
        return 'mantık'
      case 'bi_gecen_sure':
        return 'işaretsiz uzun'
      case 'math_number': {
        const n = sabitSayi(b) ?? 0
        return !Number.isInteger(n) ? 'ondalık' : Math.abs(n) > 32767 ? 'uzun' : 'tam'
      }
      case 'bi_islem':
        return genisTur(genisTur(turu(giris(b, 'A')), turu(giris(b, 'B'))), 'tam')
      case 'variables_get':
        return turler.get(degiskenKimligi(b)) ?? 'mantık'
      default: {
        const donus = eklentiKomutunuBul(eklentiler, b.type)?.komut.dondurur
        return donus === 'ondalık' ? 'ondalık' : donus === 'mantık' ? 'mantık' : donus ? 'uzun' : 'tam'
      }
    }
  }
  const atamalar = kullanilan.filter((b) => b.type === 'variables_set' || b.type === 'math_change')
  for (let degisti = true; degisti; ) {
    degisti = false
    for (const b of atamalar) {
      const kimlik = degiskenKimligi(b)
      const yeni =
        b.type === 'math_change' ? genisTur(turu(giris(b, 'DELTA')), 'tam') : turu(giris(b, 'VALUE'))
      const eski = turler.get(kimlik)
      const sonuc = eski ? genisTur(eski, yeni) : yeni
      if (sonuc !== eski) {
        turler.set(kimlik, sonuc)
        degisti = true
      }
    }
  }

  const degisken = (b: Blok): string => adlar.get(degiskenKimligi(b)) ?? 'değişken'

  /** İfade; başka bir ifadenin içine girerken ayraç gerektiriyorsa `bilesik` */
  const ifade = (b: Blok | undefined, bos = '0'): { kod: string; bilesik: boolean } => {
    const tek = (kod: string): { kod: string; bilesik: boolean } => ({ kod, bilesik: false })
    const cok = (kod: string): { kod: string; bilesik: boolean } => ({ kod, bilesik: true })
    const ic = (ad: string, varsayilan = '0'): string => {
      const alt = ifade(giris(b as Blok, ad), varsayilan)
      return alt.bilesik ? `(${alt.kod})` : alt.kod
    }
    const arg = (ad: string): string => ifade(giris(b as Blok, ad)).kod
    if (!b) return tek(bos)
    switch (b.type) {
      case 'math_number': {
        const n = sabitSayi(b) ?? 0
        return n < 0 ? cok(String(n)) : tek(Number.isFinite(n) ? String(n) : '0')
      }
      case 'text':
        return tek(metinSabiti(alan(b, 'TEXT')))
      case 'logic_boolean':
        return tek(alan(b, 'BOOL') === 'TRUE' ? 'doğru' : 'yanlış')
      case 'logic_compare': {
        const isaret = { EQ: '==', NEQ: '!=', LT: '<', LTE: '<=', GT: '>', GTE: '>=' }[alan(b, 'OP')] ?? '=='
        return cok(`${ic('A')} ${isaret} ${ic('B')}`)
      }
      case 'logic_operation':
        return cok(`${ic('A', 'yanlış')} ${alan(b, 'OP') === 'OR' ? '||' : '&&'} ${ic('B', 'yanlış')}`)
      case 'logic_negate':
        return tek(`!${giris(b, 'BOOL') ? `(${ifade(giris(b, 'BOOL')).kod})` : 'yanlış'}`)
      case 'bi_islem': {
        const isaret = { TOPLA: '+', CIKAR: '-', CARP: '*', BOL: '/', KALAN: '%' }[alan(b, 'OP')] ?? '+'
        return cok(`${ic('A')} ${isaret} ${ic('B')}`)
      }
      case 'bi_rastgele':
        return tek(`rastgele(${arg('A')}, ${ic('B')} + 1)`)
      case 'bi_esle':
        return tek(`eşle(${['X', 'A', 'B', 'C', 'D'].map(arg).join(', ')})`)
      case 'bi_dijital_oku':
        return cok(`dijitalOku(${arg('PIN')}) == ${alan(b, 'DEGER') || 'YÜKSEK'}`)
      case 'bi_analog_oku':
        return tek(`analogOku(${ANALOG_PINI.test(String(b.fields?.PIN)) ? String(b.fields?.PIN) : 'A0'})`)
      case 'bi_buton':
        return tek(`${BUTON_KOMUTU}()`)
      case 'bi_pin_adi':
        return tek(pinAdi(b, '0'))
      case 'bi_gecen_sure':
        return tek('geçenSüre()')
      case 'variables_get':
        return tek(degisken(b))
      default: {
        const kod = eklentiCagrisi(b)
        return kod ? tek(kod) : tek(bos)
      }
    }
  }
  /** `servo1.açıYap(90)`; eklenti bloğu değilse null */
  function eklentiCagrisi(b: Blok): string | null {
    const bulunan = eklentiKomutunuBul(eklentiler, b.type)
    if (!bulunan) return null
    const { eklenti, komut } = bulunan
    const nesne = eklenti.nesneler.includes(alan(b, 'NESNE')) ? alan(b, 'NESNE') : eklenti.nesneler[0]
    const argumanlar = komut.girdiler.map((g) => ifade(giris(b, g.ad), g.tur === 'metin' || g.tur === 'herhangi' ? '""' : '0').kod)
    return `${nesne}.${komut.ad}(${argumanlar.join(', ')})`
  }
  const deger = (b: Blok, ad: string, bos = '0'): string => ifade(giris(b, ad), bos).kod

  const deyimler = (ilk: Blok | undefined, girinti: string, derinlik: number): string[] => {
    const satirlar: string[] = []
    const yaz = (s: string): void => void satirlar.push(girinti + s)
    const ic = (b: Blok, ad: string, d = derinlik): void => {
      satirlar.push(...deyimler(giris(b, ad), `${girinti}  `, d))
    }
    for (let b = ilk; b; b = b.next?.block) {
      if (!etkin(b)) continue
      const no = iz?.(b)
      if (no !== undefined) yaz(`GPIOR0 = ${no};`)
      switch (b.type) {
        case 'bi_pin_mod':
          yaz(`pinAyarla(${deger(b, 'PIN')}, ${alan(b, 'MOD') || 'ÇIKIŞ'});`)
          break
        case 'bi_dijital_yaz':
          yaz(`dijitalYaz(${deger(b, 'PIN')}, ${alan(b, 'DEGER') || 'YÜKSEK'});`)
          break
        case 'bi_dahili_led':
          yaz(`dijitalYaz(DAHİLİ_LED, ${alan(b, 'DEGER') || 'YÜKSEK'});`)
          break
        case 'bi_rgb':
          yaz(`${RGB_KOMUTU}(${RGB_RENKLERI[alan(b, 'RENK')] ?? RGB_RENKLERI.KIRMIZI});`)
          break
        case 'bi_rgb_karisik':
          yaz(`${RGB_KOMUTU}(${deger(b, 'K')}, ${deger(b, 'Y')}, ${deger(b, 'M')});`)
          break
        case 'bi_analog_yaz':
          yaz(`analogYaz(${deger(b, 'PIN')}, ${deger(b, 'DEGER')});`)
          break
        case 'bi_bekle': {
          const sure = giris(b, 'SURE')
          const sabit = sabitSayi(sure)
          if (alan(b, 'BIRIM') !== 'SANIYE') yaz(`bekle(${ifade(sure).kod});`)
          else if (sabit !== null) yaz(`bekle(${Math.max(0, Math.round(sabit * 1000))});`)
          else {
            const s = ifade(sure)
            // UL: Uno'da int 16 bittir, 33 saniyenin üstü taşardı
            yaz(`bekle(${s.bilesik ? `(${s.kod})` : s.kod} * 1000UL);`)
          }
          break
        }
        case 'bi_ses_cal':
          yaz(`sesÇal(${deger(b, 'PIN')}, ${deger(b, 'FREKANS', '440')});`)
          break
        case 'bi_ses_kes':
          yaz(`sesKes(${deger(b, 'PIN')});`)
          break
        case 'bi_yazdir':
          yaz(`Seri.satırYaz(${deger(b, 'DEGER', '""')});`)
          break
        case 'variables_set':
          yaz(`${degisken(b)} = ${deger(b, 'VALUE')};`)
          break
        case 'math_change': {
          const d = ifade(giris(b, 'DELTA'), '1')
          yaz(`${degisken(b)} += ${d.kod};`)
          break
        }
        case 'controls_if': {
          const sayi = b.extraState?.elseIfCount ?? 0
          for (let i = 0; i <= sayi; i++) {
            yaz(`${i ? '} değilse eğer' : 'eğer'} (${deger(b, `IF${i}`, 'yanlış')}) {`)
            ic(b, `DO${i}`)
          }
          if (b.extraState?.hasElse) {
            yaz('} değilse {')
            ic(b, 'ELSE')
          }
          yaz('}')
          break
        }
        case 'controls_repeat_ext': {
          const sayac = derinlik ? `tekrar${derinlik + 1}` : 'tekrar'
          const kac = ifade(giris(b, 'TIMES'))
          yaz(`için (uzun ${sayac} = 0; ${sayac} < ${kac.bilesik ? `(${kac.kod})` : kac.kod}; ${sayac}++) {`)
          ic(b, 'DO', derinlik + 1)
          yaz('}')
          break
        }
        case 'controls_whileUntil': {
          const kosul = deger(b, 'BOOL', 'yanlış')
          yaz(`sürece (${alan(b, 'MODE') === 'UNTIL' ? `!(${kosul})` : kosul}) {`)
          ic(b, 'DO')
          // ESP32'de içi boş döngü bekçi zamanlayıcısını tetikleyip kartı yeniden başlatır
          if (!giris(b, 'DO')) yaz('  bekle(1);')
          yaz('}')
          break
        }
        default: {
          const kod = eklentiCagrisi(b)
          if (kod) yaz(`${kod};`)
        }
      }
    }
    return satirlar
  }

  // Sayaç adları kullanıcının değişkenleriyle çakışmasın
  for (let i = 0; i < 8; i++) {
    const ad = i ? `tekrar${i + 1}` : 'tekrar'
    for (const [kimlik, mevcut] of adlar) if (mevcut === ad) adlar.set(kimlik, bosAd(`${ad}_d`, dolu))
  }

  // Seri port ve çıkış pinleri unutulursa kurulum'a eklenir (yeni başlayanın en sık hatası)
  const hazirlik: string[] = []
  if (kullanilan.some((b) => b.type === 'bi_yazdir')) hazirlik.push('  Seri.başlat(115200);')
  const ayarli = new Set(kullanilan.filter((b) => b.type === 'bi_pin_mod').map((b) => deger(b, 'PIN')))
  const cikislar = new Set<string>()
  for (const b of kullanilan) {
    if (b.type === 'bi_dahili_led') cikislar.add('DAHİLİ_LED')
    else if (b.type === 'bi_dijital_yaz' && (sabitSayi(giris(b, 'PIN')) !== null || giris(b, 'PIN')?.type === 'bi_pin_adi')) cikislar.add(deger(b, 'PIN'))
  }
  for (const pin of cikislar) if (!ayarli.has(pin)) hazirlik.push(`  pinAyarla(${pin}, ÇIKIŞ);`)
  const otomatik = new Set<string>()
  for (const { eklenti, nesne } of eklentiBloklari) {
    if (eklentiBloklari.some((b) => b.eklenti === eklenti && b.nesne === nesne && b.komut.baslatir)) continue
    for (const k of eklenti.komutlar) {
      if (k.otomatik && !eklentiBloklari.some((b) => b.komut === k && b.nesne === nesne)) otomatik.add(`  ${nesne}.${k.ad}();`)
    }
  }
  hazirlik.push(...otomatik)
  const basliklar = [...new Set(eklentiBloklari.map((b) => `#include "${eklentiDosyaAdi(b.eklenti.id)}"`))]

  const bildirimler = [...new Set(kullanilan.filter((b) => degiskenKimligi(b)).map(degiskenKimligi))].map((kimlik) => {
    const tur = turler.get(kimlik) ?? 'tam'
    return `${tur} ${adlar.get(kimlik) ?? 'değişken'} = ${BASLANGIC_DEGERI[tur]};`
  })

  return [
    TURKCE_ISARETI,
    '// Bu kod bloklardan üretildi.',
    '',
    ...(basliklar.length ? [...basliklar, ''] : []),
    ...(bildirimler.length ? [...bildirimler, ''] : []),
    'boş kurulum() {',
    ...hazirlik,
    ...deyimler(kurulum, '  ', 0),
    '}',
    '',
    'boş döngü() {',
    ...deyimler(dongu, '  ', 0),
    '}',
    ''
  ].join('\n')
}

/**
 * Simülasyon için: her deyim bloğunun önünde program GPIOR0 yazmacına sıra numarasını yazar;
 * `idler[no - 1]` o bloğun kimliğidir. Yazmaç AVR'de boşta durur, programın davranışını değiştirmez.
 */
export function izliKod(durum: BlokDurumu): { kod: string; idler: (string | undefined)[] } {
  const idler: (string | undefined)[] = []
  const kod = bloklardanKod(durum, (b) => (idler.length < 255 ? idler.push(b.id) : undefined))
  return { kod, idler }
}

const BLOK_SATIRI = /^\/\/ cloudide:bloklar ([0-9a-z]+) (\{[^\n]*\})[ \t\r]*$/m

/** Kodun elle değiştirildiğini anlamak için kısa özet (FNV-1a) */
function ozet(kod: string): string {
  let h = 0x811c9dc5
  for (const harf of kod.replace(/\r/g, '').trimEnd()) h = Math.imul(h ^ harf.codePointAt(0)!, 0x01000193) >>> 0
  return h.toString(36)
}

export function blokDosyasiYaz(durum: BlokDurumu): string {
  const kod = bloklardanKod(durum)
  return `${kod}\n// cloudide:bloklar ${ozet(kod)} ${JSON.stringify(durum)}\n`
}

export interface BlokDosyasi {
  durum: BlokDurumu
  /** Blok satırı dışındaki kod */
  kod: string
  /** Kod, bloklar üretildikten sonra elle değiştirilmiş */
  elleDegismis: boolean
}

/** Blok projesi değilse (ya da blok satırı bozuksa) null */
export function blokDosyasiOku(icerik: string): BlokDosyasi | null {
  const eslesme = BLOK_SATIRI.exec(icerik)
  if (!eslesme) return null
  try {
    const durum = JSON.parse(eslesme[2]) as BlokDurumu
    const kod = icerik.slice(0, eslesme.index) + icerik.slice(eslesme.index + eslesme[0].length)
    return { durum, kod: `${kod.trimEnd()}\n`, elleDegismis: ozet(kod) !== eslesme[1] }
  } catch {
    return null
  }
}

/** Yazılı görünüm blok satırını göstermez: dosyayı gövde ve blok satırı olarak ayırır */
export function blokSatiriniAyir(icerik: string): { govde: string; satir: string } | null {
  const eslesme = BLOK_SATIRI.exec(icerik)
  if (!eslesme) return null
  // Gövde yazılırken boş satırlar korunmalı; yalnızca blok satırının ayracı atılır
  const sonra = icerik.slice(eslesme.index + eslesme[0].length).replace(/^\r?\n/, '')
  const once = icerik.slice(0, eslesme.index).replace(/\r?\n$/, '')
  return { govde: sonra ? `${once}\n${sonra}` : once, satir: eslesme[0].trimEnd() }
}

export const blokSatiriniBirlestir = (govde: string, satir: string): string => `${govde}\n${satir}\n`

/** Yeni sketch'in hiç dokunulmamış iskeleti mi? Öyleyse bloklara geçerken kaybolacak kod yoktur */
export function bosIskeletMi(icerik: string): boolean {
  const kod = icerik.replace(/\/\/.*$/gm, '').replace(/\s+/g, '')
  return [
    'voidsetup(){Serial.begin(115200);}voidloop(){}',
    'boşkurulum(){Seri.başlat(115200);}boşdöngü(){Seri.satırYaz("Merhaba!");bekle(1000);}'
  ].includes(kod)
}

const sayi = (n: number): { shadow: Blok } => ({ shadow: { type: 'math_number', fields: { NUM: n } } })

/** Yeni blok projesi: karttaki LED'i yakıp söndüren program */
export function blokIskeleti(): BlokDurumu {
  const zincir = (bloklar: Blok[]): Blok => bloklar.reduceRight((sonraki, b) => ({ ...b, next: { block: sonraki } }))
  const led = (deger: string): Blok => ({ type: 'bi_dahili_led', fields: { DEGER: deger } })
  const bekle = (): Blok => ({ type: 'bi_bekle', fields: { BIRIM: 'SANIYE' }, inputs: { SURE: sayi(1) } })
  return {
    blocks: {
      languageVersion: 0,
      blocks: [
        { type: 'bi_kurulum', x: 24, y: 24 },
        {
          type: 'bi_dongu',
          x: 24,
          y: 160,
          inputs: { GOVDE: { block: zincir([led('YÜKSEK'), bekle(), led('DÜŞÜK'), bekle()]) } }
        }
      ]
    }
  }
}
