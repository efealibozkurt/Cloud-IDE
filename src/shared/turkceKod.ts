/**
 * Türkçe kod → Arduino C++ çeviricisi (deneysel). Başında `// cloudide:türkçe` satırı olan kaynak
 * dosyalar derlenmeden önce çevrilir; dosya uzantısı .ino/.h/.cpp olarak kalır.
 *
 * Kelime düzeyinde çalışır: yorumlara, metinlere ve `#include <...>` satırlarına dokunmaz; tanımadığı
 * kelimeleri olduğu gibi bırakır, bu yüzden her Arduino kütüphanesi kendi adlarıyla kullanılabilir.
 * Satır ekleyip silmez: derleyici hatasındaki satır numarası Türkçe koddaki satırla aynıdır.
 */

/** C++ türleri ve niteleyicileri */
export const TURLER: Readonly<Record<string, string>> = {
  boş: 'void',
  tam: 'int',
  uzun: 'long',
  işaretsiz: 'unsigned',
  ondalık: 'float',
  mantık: 'bool',
  karakter: 'char',
  bayt: 'byte',
  metin: 'String',
  sabit: 'const'
}

const KELIMELER: Record<string, string> = {
  // Akış
  eğer: 'if',
  değilse: 'else',
  için: 'for',
  sürece: 'while',
  yap: 'do',
  seç: 'switch',
  durumda: 'case',
  varsayılan: 'default',
  kır: 'break',
  devam: 'continue',
  döndür: 'return',
  doğru: 'true',
  yanlış: 'false',
  // Program iskeleti
  kurulum: 'setup',
  döngü: 'loop',
  // Komutlar
  pinAyarla: 'pinMode',
  dijitalYaz: 'digitalWrite',
  dijitalOku: 'digitalRead',
  analogOku: 'analogRead',
  analogYaz: 'analogWrite',
  bekle: 'delay',
  mikroBekle: 'delayMicroseconds',
  geçenSüre: 'millis',
  rastgele: 'random',
  eşle: 'map',
  sınırla: 'constrain',
  sesÇal: 'tone',
  sesKes: 'noTone',
  darbeÖlç: 'pulseIn',
  // Sabitler
  YÜKSEK: 'HIGH',
  DÜŞÜK: 'LOW',
  GİRİŞ: 'INPUT',
  ÇIKIŞ: 'OUTPUT',
  GİRİŞ_PULLUP: 'INPUT_PULLUP',
  DAHİLİ_LED: 'LED_BUILTIN',
  // Seri port
  Seri: 'Serial'
}

/** Yalnızca `Seri.` sonrasında çevrilir; başka nesnelerin metotlarına dokunulmaz */
export const SERI_UYELERI: Record<string, string> = {
  başlat: 'begin',
  yaz: 'print',
  satırYaz: 'println',
  oku: 'read',
  hazır: 'available'
}

export const TURKCE_SOZLUK: Readonly<Record<string, string>> = { ...TURLER, ...KELIMELER }

const HARFLER: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'C', Ğ: 'G', İ: 'I', Ö: 'O', Ş: 'S', Ü: 'U' }

/**
 * Uno ve Deneyap derleyicileri Türkçe harfli adları kabul etmez. `sayaç` → `tr_sayac_<kod>`: kod, hangi
 * sıradaki harflerin Türkçe olduğunu tutar, böylece `ısı`, `işi` ve `isi` birbirine karışmaz.
 */
export function asciiAd(ad: string): string {
  let kod = 0n
  const duz = Array.from(ad, (harf, i) => {
    const karsilik = HARFLER[harf]
    if (!karsilik) return harf
    kod |= 1n << BigInt(i)
    return karsilik
  }).join('')
  return kod ? `tr_${duz}_${kod.toString(36)}` : ad
}

const PARCA = new RegExp(
  [
    /(?<yorum>\/\/(?:\\\r?\n|[^\n])*|\/\*[\s\S]*?(?:\*\/|$))/,
    /(?<ham>(?:u8|[uUL])?R"(?<ayrac>[^\s()\\"]{0,16})\((?:[\s\S]*?\)\k<ayrac>"|[\s\S]*$))/,
    /(?<sabit>(?:u8|[uUL])?(?:"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?))/,
    /(?<baslik>#[ \t]*include[ \t]*<[^>\n]*>)/,
    /(?<sayi>\.?\d(?:[eEpP][+-]|'[0-9A-Za-z_]|[0-9A-Za-z_.])*)/,
    /(?<ad>[\p{L}_$][\p{L}\p{M}\p{N}_$]*)/u,
    /(?<bosluk>\s+)/,
    /(?<isaret>->|::|\.\.\.|[\s\S])/
  ]
    .map((r) => r.source)
    .join('|'),
  'gu'
)

export interface CeviriHatasi {
  satir: number
  mesaj: string
}

interface Kayma {
  /** C++ satırındaki başlangıç sütunu (1'den) */
  sutun: number
  uzunluk: number
  ozgunUzunluk: number
}

export interface CeviriSonucu {
  /** Derlenecek C++ kodu; satır sayısı girdiyle aynıdır */
  kod: string
  /** Satır → uzunluğu değişen kelimeler; derleyicinin sütununu Türkçe koddaki sütuna çevirmek için */
  kaymalar: Record<number, Kayma[]>
  /** C++'ta kullanılan ad → kullanıcının yazdığı Türkçe harfli ad */
  adlar: Record<string, string>
  hatalar: CeviriHatasi[]
}

export function turkceKoduCevir(kaynak: string): CeviriSonucu {
  const adlar: Record<string, string> = {}
  const hatalar: CeviriHatasi[] = []
  const kaymalar: Record<number, Kayma[]> = {}
  let satir = 1
  let sutun = 1 // C++ çıktısındaki sütun
  // Boşluk ve yorum dışındaki son iki parça
  let onceki = ''
  let dahaOnceki = ''

  const kod = kaynak.replace(PARCA, (parca: string, ...ekler: unknown[]) => {
    const grup = ekler[ekler.length - 1] as Record<string, string | undefined>
    let sonuc = parca
    if (grup.ad !== undefined) {
      const ad = parca.normalize('NFC')
      const uye = onceki === '.' || onceki === '->' || onceki === '::'
      let sozluk: Record<string, string> | null = uye ? null : TURKCE_SOZLUK
      if (onceki === '.' && (dahaOnceki === 'Seri' || dahaOnceki === 'Serial')) sozluk = SERI_UYELERI

      if (sozluk && Object.hasOwn(sozluk, ad)) {
        // `tam bekle = 5` gibi: ayrılmış kelime ad olarak kullanılmış
        if (Object.hasOwn(TURLER, onceki) && !Object.hasOwn(TURLER, ad) && ad !== 'kurulum' && ad !== 'döngü') {
          hatalar.push({ satir, mesaj: `'${ad}' ayrılmış bir kelime; değişken ya da fonksiyon adı olamaz.` })
        }
        sonuc = sozluk[ad]
      } else {
        sonuc = asciiAd(ad)
        if (sonuc !== ad) adlar[sonuc] = ad
      }
    }
    if (grup.bosluk === undefined && grup.yorum === undefined) {
      dahaOnceki = onceki
      onceki = grup.ad !== undefined ? parca.normalize('NFC') : parca
    }
    const satirlar = sonuc.split('\n')
    if (satirlar.length > 1) {
      satir += satirlar.length - 1
      sutun = satirlar[satirlar.length - 1].length + 1
    } else {
      if (sonuc.length !== parca.length) (kaymalar[satir] ??= []).push({ sutun, uzunluk: sonuc.length, ozgunUzunluk: parca.length })
      sutun += sonuc.length
    }
    return sonuc
  })

  return { kod, kaymalar, adlar, hatalar }
}

/** Derleyici çıktısındaki C++ adlarını kullanıcının yazdığı adlara geri çevirir */
export function derleyiciCiktisiniCevir(cikti: string, adlar: Record<string, string>): string {
  return cikti.replace(/\btr_\w+/g, (ad) => adlar[ad] ?? ad)
}

/** C++ kodundaki bir sütunun Türkçe koddaki karşılığı */
export function ozgunSutun(ceviri: CeviriSonucu, satir: number, sutun: number): number {
  let fark = 0
  for (const k of ceviri.kaymalar[satir] ?? []) {
    if (sutun < k.sutun) break
    if (sutun < k.sutun + k.uzunluk) return k.sutun + fark
    fark += k.ozgunUzunluk - k.uzunluk
  }
  return sutun + fark
}

/** Dosyanın Türkçe yazıldığını belirten satır; ilk beş satırdan birinde olmalı */
export const TURKCE_ISARETI = '// cloudide:türkçe'

export function turkceMi(kaynak: string): boolean {
  return /^[ \t\uFEFF]*\/\/[ \t]*cloudide[ \t]*:[ \t]*t[üu]rk[çc]e/im.test(kaynak.split('\n', 5).join('\n'))
}

/** Kod çözümleyicileri (pin denetimi, şema, bellek) C++ okur: Türkçe dosyayı çevirir, diğerine dokunmaz */
export function cppKarsiligi(kaynak: string): string {
  return turkceMi(kaynak) ? turkceKoduCevir(kaynak).kod : kaynak
}

function kelimeGecer(satir: string, kelime: string): boolean {
  return new RegExp(`(?<![\\p{L}\\p{N}_])${kelime}(?![\\p{L}\\p{N}_])`, 'u').test(satir)
}

/**
 * Derleyici mesajındaki adları kullanıcının yazdığı hâle döndürür. `'delay'` yalnızca o satırda
 * gerçekten `bekle` yazılmışsa `'bekle'` olur.
 */
export function derleyiciMesajiniCevir(mesaj: string, adlar: Record<string, string>, ozgunSatir = ''): string {
  let sonuc = derleyiciCiktisiniCevir(mesaj, adlar)
  for (const [turkce, cpp] of Object.entries(TURKCE_SOZLUK)) {
    if (kelimeGecer(ozgunSatir, turkce)) sonuc = sonuc.replace(new RegExp(`(['‘])${cpp}(?=['’(])`, 'g'), `$1${turkce}`)
  }
  return sonuc
}

const ACIKLAMALAR: Array<[RegExp, (m: RegExpExecArray) => string]> = [
  [/['‘](.+?)['’] was not declared in this scope/, (m) => `“${m[1]}” tanınmıyor. Yazımını kontrol et; bu bir değişkense kullanmadan önce tanımla.`],
  [/expected ['‘]\}['’] at end of input/, () => 'Açılan bir süslü parantez { kapatılmamış.'],
  [/expected declaration before ['‘]\}['’]/, () => 'Fazladan bir } var.'],
  [/expected ['‘](.+?)['’] (?:before|at end)/, (m) => `Bir “${m[1]}” eksik. Çoğu zaman bu satırın ya da bir öncekinin sonunda unutulur.`],
  [/expected primary-expression/, () => 'Burada bir değer bekleniyordu; fazla ya da eksik bir işaret olabilir.'],
  [/expected unqualified-id/, () => 'Bu satır beklenmedik bir yerde. Parantezleri kontrol et.'],
  [/['‘](.+?)['’] does not name a type/, (m) => `“${m[1]}” bir tür değil. Yazımını ve komutun bir fonksiyonun içinde olduğunu kontrol et.`],
  [/too few arguments to function/, () => 'Komuta eksik bilgi verilmiş; parantezin içindekileri say.'],
  [/too many arguments to function/, () => 'Komuta fazla bilgi verilmiş; parantezin içindekileri say.'],
  [/has no member named ['‘](.+?)['’]/, (m) => `Bu nesnede “${m[1]}” diye bir komut yok. Büyük-küçük harfi kontrol et.`],
  [/([\w./-]+\.h(?:pp)?): No such file or directory/, (m) => `“${m[1]}” bulunamadı. Kütüphane yöneticisinden kütüphanesini kur.`],
  [/redefinition of|redeclaration of|conflicting declaration/, () => 'Aynı ad iki kez tanımlanmış.'],
  [/invalid conversion|cannot convert/, () => 'Türler uyuşmuyor: örneğin sayı beklenen yere metin yazılmış olabilir.'],
  [/lvalue required/, () => 'Sol tarafa değer verilemez. Karşılaştırmak için == kullan.'],
  [/undefined reference to [`'‘](?:setup|loop)/, () => 'Programda hem kurulum hem döngü fonksiyonu olmalı.'],
  [/unused variable ['‘](.+?)['’]/, (m) => `“${m[1]}” tanımlanmış ama hiç kullanılmamış.`]
]

/** Sık görülen derleyici hatalarının yeni başlayanlar için açıklaması; tanınmıyorsa null */
export function hataAciklamasi(mesaj: string): string | null {
  for (const [desen, anlat] of ACIKLAMALAR) {
    const eslesme = desen.exec(mesaj)
    if (eslesme) return anlat(eslesme)
  }
  return null
}

/** Kod dili Türkçe iken yeni sketch'in başlangıç kodu */
export function turkceIskelet(ad: string): string {
  return `${TURKCE_ISARETI}
// ${ad}

boş kurulum() {
  // Kart açılınca bir kez çalışır.
  Seri.başlat(115200);
}

boş döngü() {
  // Kart açık kaldığı sürece tekrar tekrar çalışır.
  Seri.satırYaz("Merhaba!");
  bekle(1000);
}
`
}
