/**
 * Blok tarifi → blok durumu. Yapay zekâ Blockly'nin ham JSON'unu değil bu sade tarifi yazar; burada
 * denetlenip blok editörünün açacağı duruma çevrilir. Editörün kabul etmeyeceği bir yapı (ör. koşul
 * yerine sayı) daha yazılmadan, modelin düzeltebileceği bir mesajla reddedilir.
 */
import type { Blok, BlokDurumu } from './bloktanKod'
import { PIN_ADI, type BlokKarti } from './kartPinAdlari'
import { BUTON_KOMUTU, RGB_KOMUTU } from './kartYardimcilari'
import { eklentiBlokTuru, HAZIR_EKLENTILER, type Eklenti, type EklentiTuru } from './eklenti'

/** Modele verilen tarif kılavuzu; buradaki her ad `tariftenBloklar` tarafından tanınır */
export const BLOK_TARIFI_KILAVUZU = `content bir JSON nesnesidir: {"kurulum": [komut, ...], "dongu": [komut, ...]}
Komutlar:
{"blok":"dahili_led","durum":"yak"|"söndür"}
{"blok":"pin_yaz","pin":13,"durum":"yak"|"söndür"}
{"blok":"pin_modu","pin":2,"mod":"çıkış"|"giriş"|"giriş_pullup"}
{"blok":"pin_gucu","pin":9,"deger":İFADE}            (0-255)
{"blok":"bekle","sure":İFADE,"birim":"saniye"|"milisaniye"}
{"blok":"ses_cal","pin":8,"frekans":İFADE}
{"blok":"ses_kes","pin":8}
{"blok":"yaz","deger":İFADE}                         (seri monitöre alt alta yazar)
{"blok":"ata","degisken":"sayaç","deger":İFADE}
{"blok":"artir","degisken":"sayaç","miktar":İFADE}
{"blok":"eger","kosul":KOŞUL,"yap":[...],"degilse_eger":[{"kosul":KOŞUL,"yap":[...]}],"degilse":[...]}
{"blok":"tekrarla","kez":İFADE,"yap":[...]}
{"blok":"surece","kosul":KOŞUL,"olana_kadar":false,"yap":[...]}
İFADE: sayı, "metin", {"degisken":"ad"}, {"analog_oku":"A0".."A5"}, {"gecen_sure":true},
{"islem":"+"|"-"|"*"|"/"|"%","a":İFADE,"b":İFADE}, {"rastgele":[alt,üst]}, {"esle":[x,a,b,c,d]} ya da KOŞUL
KOŞUL: true, false, {"degisken":"ad"}, {"pin_oku":2,"durum":"yüksek"|"düşük"},
{"karsilastir":"=="|"!="|"<"|"<="|">"|">=","a":İFADE,"b":İFADE}, {"ve":[KOŞUL,KOŞUL]}, {"veya":[KOŞUL,KOŞUL]}, {"degil":KOŞUL}
"pin" bir sayıdır (ya da {"degisken":...}; Deneyap kartlarında "D4" gibi pin adı). Sayıyla ya da adla verilen çıkış pinlerinin modu ve seri portun başlatılması kendiliğinden eklenir; giriş pinleri ve pin numarası değişken olan çıkışlar için kurulum'a pin_modu yaz.`

/** Sensör, ekran, motor gibi parçaların komutları; `menude` kullanıcının blok menüsüne eklediği eklentilerdir */
export function eklentiTarifKilavuzu(eklentiler: readonly Eklenti[], menude: readonly string[] = []): string {
  const satirlar = eklentiler.map((e) => {
    const komutlar = e.komutlar.map((k) => {
      const girdiler = k.girdiler.map((g) => `${g.ad}:${g.tur}`).join(', ')
      return `${k.ad}(${girdiler})${k.dondurur ? ` → ${k.dondurur}` : ''}${k.otomatik ? ' [kendiliğinden eklenir]' : ''}`
    })
    return `- ${e.id} (${e.ad}; nesne: ${e.nesneler.join('/')})${menude.includes(e.id) ? ' [kullanıcının menüsünde]' : ''}: ${komutlar.join(' · ')}`
  })
  return `EKLENTİ BLOKLARI (sensör, ekran, motor…). Komut: {"blok":"eklenti","eklenti":KİMLİK,"komut":AD,"nesne":NESNE,"girdiler":{GİRDİ:değer}}. Değer döndüren komut (→) İFADE ya da KOŞUL yerine yazılır: {"eklenti":KİMLİK,"komut":AD,"nesne":NESNE}.
${satirlar.join('\n')}`
}

/** Seçili ESP32 tabanlı karta özgü kurallar; `bloklar` blok tarifi mi, Türkçe yazılı kod mu */
export function kartKilavuzu(kart: BlokKarti, bloklar: boolean): string {
  const satirlar: string[] = []
  if (kart.pinler) {
    const { dijital, analog } = kart.pinler
    satirlar.push(
      `SEÇİLİ KART DENEYAP: pinleri her yerde kartın üstündeki adlarla yaz (${bloklar ? '"pin":"D4"' : 'D4, A0'}); GPIO numarası yazma. Dijital: ${dijital[0]}–${dijital.at(-1)}, analog: ${analog[0]}–${analog.at(-1)}.`
    )
  } else {
    satirlar.push(`SEÇİLİ KART ESP32: analog okuma için şu GPIO'ları kullan: ${kart.analog.join(', ')}. Klasik ESP32'de GPIO 6–11 kullanılmaz; çıkış için ${kart.varsayilan.cikis} ve ${kart.varsayilan.pwm} uygundur.`)
  }
  satirlar.push('Analog okuma 0–4095 verir.')
  if (bloklar) {
    if (kart.rgb) satirlar.push('Karttaki RGB LED: {"blok":"rgb","renk":"kırmızı"|"yeşil"|"mavi"|"sarı"|"mor"|"turkuaz"|"beyaz"|"söndür"} ya da {"blok":"rgb","kirmizi":İFADE,"yesil":İFADE,"mavi":İFADE} (0-255).')
    if (kart.buton) satirlar.push('Karttaki düğme koşulu: {"buton":true}; basılı değil için {"degil":{"buton":true}}. Pin modu gerekmez.')
  } else {
    if (kart.rgb) satirlar.push(`Karttaki RGB LED için ${RGB_KOMUTU}(kırmızı, yeşil, mavi) yaz (0-255; söndürmek için ${RGB_KOMUTU}(0, 0, 0)). Tanım ya da kütüphane ekleme, derleyici hazır verir.`)
    if (kart.buton) satirlar.push(`Karttaki düğme için ${BUTON_KOMUTU}() hazırdır; pin modu gerekmez.`)
  }
  return satirlar.join('\n')
}

/** Eklentilerin pin bekleyen girdileri */
export const PIN_GIRDILERI: readonly string[] = ['pin', 'trig', 'echo']

export class BlokTarifiHatasi extends Error {
  constructor(yer: string, mesaj: string) {
    super(`${yer}: ${mesaj}`)
    this.name = 'BlokTarifiHatasi'
  }
}

type Nesne = Record<string, unknown>
type Giris = { block?: Blok; shadow?: Blok }

const nesneMi = (v: unknown): v is Nesne => typeof v === 'object' && v !== null && !Array.isArray(v)

const AZAMI_DERINLIK = 8

function sec<T extends string>(deger: unknown, secenekler: Record<string, T>, yer: string): T {
  const karsilik = secenekler[String(deger).toLocaleLowerCase('tr')]
  if (!karsilik) throw new BlokTarifiHatasi(yer, `"${String(deger)}" geçersiz; seçenekler: ${Object.keys(secenekler).join(', ')}`)
  return karsilik
}

const DURUM = { yak: 'YÜKSEK', söndür: 'DÜŞÜK', yüksek: 'YÜKSEK', düşük: 'DÜŞÜK' } as const
const MOD = { çıkış: 'ÇIKIŞ', giriş: 'GİRİŞ', giriş_pullup: 'GİRİŞ_PULLUP' } as const
const BIRIM = { saniye: 'SANIYE', milisaniye: 'MILISANIYE' } as const
const KARSILASTIRMA = { '==': 'EQ', '!=': 'NEQ', '<': 'LT', '<=': 'LTE', '>': 'GT', '>=': 'GTE' } as const
const ISLEM = { '+': 'TOPLA', '-': 'CIKAR', '*': 'CARP', '/': 'BOL', '%': 'KALAN' } as const
/** En çok analog pini olan Deneyap kartında A0–A17 */
const ANALOG: Record<string, string> = Object.fromEntries([
  ...Array.from({ length: 18 }, (_, i) => [`a${i}`, `A${i}`]),
  // ESP32'de analog pinler numarayla yazılır
  ...Array.from({ length: 40 }, (_, i) => [String(i), String(i)])
])
const RGB_ADLARI: Record<string, string> = {
  kırmızı: 'KIRMIZI', kirmizi: 'KIRMIZI', yeşil: 'YESIL', yesil: 'YESIL', mavi: 'MAVI', sarı: 'SARI', sari: 'SARI',
  mor: 'MOR', turkuaz: 'TURKUAZ', beyaz: 'BEYAZ', söndür: 'KAPALI', sondur: 'KAPALI', kapalı: 'KAPALI'
}

export function tariftenBloklar(tarif: unknown, eklentiler: readonly Eklenti[] = HAZIR_EKLENTILER): BlokDurumu {
  if (!nesneMi(tarif) || (!Array.isArray(tarif.kurulum) && !Array.isArray(tarif.dongu))) {
    throw new BlokTarifiHatasi('tarif', '{"kurulum": [...], "dongu": [...]} biçiminde olmalı')
  }

  const degiskenler = new Map<string, string>()
  const degisken = (ad: unknown, yer: string): { id: string } => {
    const temiz = typeof ad === 'string' ? ad.trim() : ''
    if (!temiz) throw new BlokTarifiHatasi(yer, 'değişken adı boş olamaz')
    let id = degiskenler.get(temiz)
    if (!id) degiskenler.set(temiz, (id = `v${degiskenler.size + 1}`))
    return { id }
  }

  const kullanilan = new Set<Eklenti>()
  type Beklenen = 'sayi' | 'kosul' | 'metin' | 'herhangi'
  const BEKLENEN: Record<EklentiTuru, Beklenen> = { sayı: 'sayi', ondalık: 'sayi', mantık: 'kosul', metin: 'metin', herhangi: 'herhangi' }

  /** Eklenti komutu: hem deyim bloğu hem (değer döndürüyorsa) ifade */
  const eklentiBlogu = (k: Nesne, yer: string, derinlik: number): { blok: Blok; donus?: string } => {
    const eklenti = eklentiler.find((e) => e.id === k.eklenti)
    if (!eklenti) throw new BlokTarifiHatasi(yer, `"${String(k.eklenti)}" diye bir eklenti yok; olanlar: ${eklentiler.map((e) => e.id).join(', ')}`)
    const komut = eklenti.komutlar.find((c) => c.ad === k.komut)
    if (!komut) throw new BlokTarifiHatasi(yer, `${eklenti.id} eklentisinde "${String(k.komut)}" yok; komutlar: ${eklenti.komutlar.map((c) => c.ad).join(', ')}`)
    const nesne = String(k.nesne ?? eklenti.nesneler[0])
    if (!eklenti.nesneler.includes(nesne)) throw new BlokTarifiHatasi(yer, `nesne şunlardan biri olmalı: ${eklenti.nesneler.join(', ')}`)
    const verilen = nesneMi(k.girdiler) ? k.girdiler : {}
    const bilinmeyen = Object.keys(verilen).find((ad) => !komut.girdiler.some((g) => g.ad === ad))
    if (bilinmeyen) throw new BlokTarifiHatasi(yer, `${komut.ad} komutunda "${bilinmeyen}" girdisi yok; girdiler: ${komut.girdiler.map((g) => g.ad).join(', ') || 'yok'}`)
    const inputs = Object.fromEntries(
      komut.girdiler.map((g) => {
        const deger = verilen[g.ad] ?? g.varsayilan ?? (g.tur === 'mantık' ? true : g.tur === 'metin' ? '' : 0)
        const alanYeri = `${yer}.girdiler.${g.ad}`
        return [g.ad, PIN_GIRDILERI.includes(g.ad) ? pinIfadesi(deger, alanYeri, derinlik + 1) : ifade(deger, BEKLENEN[g.tur], alanYeri, derinlik + 1)]
      })
    )
    kullanilan.add(eklenti)
    return {
      blok: {
        type: eklentiBlokTuru(eklenti.id, komut.ad),
        // Tek nesneli eklentinin bloğunda seçim listesi yoktur
        ...(eklenti.nesneler.length > 1 && { fields: { NESNE: nesne } }),
        ...(komut.girdiler.length && { inputs })
      },
      donus: komut.dondurur
    }
  }

  const sayiBlogu = (n: number): Blok => ({ type: 'math_number', fields: { NUM: n } })
  const metinBlogu = (s: string): Blok => ({ type: 'text', fields: { TEXT: s } })

  /** Pin yuvası: sayı, değişken ya da "D4" gibi kart üstü ad */
  const pinIfadesi = (v: unknown, yer: string, derinlik = 0): Giris =>
    typeof v === 'string' && PIN_ADI.test(v.toUpperCase())
      ? { shadow: { type: 'bi_pin_adi', fields: { PIN: v.toUpperCase() } } }
      : ifade(v, 'sayi', yer, derinlik)

  /** `tur`: hedef girişin kabul ettiği değer — editör yanlış türü bağlamaz */
  const ifade = (v: unknown, tur: Beklenen, yer: string, derinlik = 0): Giris => {
    if (derinlik > AZAMI_DERINLIK) throw new BlokTarifiHatasi(yer, 'ifade çok iç içe')
    const alt = (x: unknown, t: 'sayi' | 'kosul' | 'herhangi', ad: string): Giris => ifade(x, t, `${yer}.${ad}`, derinlik + 1)
    const sayiIste = (): void => {
      if (tur === 'metin') throw new BlokTarifiHatasi(yer, 'burada metin gerekli')
      if (tur === 'kosul') throw new BlokTarifiHatasi(yer, 'burada koşul gerekli (ör. {"karsilastir": ">", "a": ..., "b": ...})')
    }
    const kosulIste = (): void => {
      if (tur === 'metin') throw new BlokTarifiHatasi(yer, 'burada metin gerekli')
      if (tur === 'sayi') throw new BlokTarifiHatasi(yer, 'burada sayı gerekli, koşul verilemez')
    }

    if (typeof v === 'number' && Number.isFinite(v)) {
      sayiIste()
      return { shadow: sayiBlogu(v) }
    }
    if (typeof v === 'boolean') {
      kosulIste()
      return { block: { type: 'logic_boolean', fields: { BOOL: v ? 'TRUE' : 'FALSE' } } }
    }
    if (typeof v === 'string') {
      if (tur !== 'herhangi' && tur !== 'metin') throw new BlokTarifiHatasi(yer, `burada metin verilemez: "${v}"`)
      return { shadow: metinBlogu(v) }
    }
    if (!nesneMi(v)) throw new BlokTarifiHatasi(yer, 'değer eksik ya da tanınmıyor')

    if ('eklenti' in v) {
      const { blok, donus } = eklentiBlogu(v, yer, derinlik)
      if (!donus) throw new BlokTarifiHatasi(yer, `"${String(v.komut)}" değer döndürmez; komut olarak kullan`)
      if (donus === 'mantık') kosulIste()
      else sayiIste()
      return { block: blok }
    }
    if ('degisken' in v) return { block: { type: 'variables_get', fields: { VAR: degisken(v.degisken, yer) } } }
    if ('buton' in v) {
      kosulIste()
      return { block: { type: 'bi_buton' } }
    }
    if ('pin_oku' in v) {
      kosulIste()
      const DEGER = sec(v.durum ?? 'yüksek', DURUM, `${yer}.durum`)
      return { block: { type: 'bi_dijital_oku', fields: { DEGER }, inputs: { PIN: pinIfadesi(v.pin_oku, `${yer}.pin_oku`, derinlik + 1) } } }
    }
    if ('karsilastir' in v) {
      kosulIste()
      const OP = sec(v.karsilastir, KARSILASTIRMA, `${yer}.karsilastir`)
      return { block: { type: 'logic_compare', fields: { OP }, inputs: { A: alt(v.a, 'herhangi', 'a'), B: alt(v.b, 'herhangi', 'b') } } }
    }
    for (const [anahtar, OP] of [['ve', 'AND'], ['veya', 'OR']] as const) {
      if (!(anahtar in v)) continue
      kosulIste()
      const ciftler = v[anahtar]
      if (!Array.isArray(ciftler) || ciftler.length !== 2) throw new BlokTarifiHatasi(yer, `"${anahtar}" iki koşul ister`)
      const inputs = { A: alt(ciftler[0], 'kosul', `${anahtar}[0]`), B: alt(ciftler[1], 'kosul', `${anahtar}[1]`) }
      return { block: { type: 'logic_operation', fields: { OP }, inputs } }
    }
    if ('degil' in v) {
      kosulIste()
      return { block: { type: 'logic_negate', inputs: { BOOL: alt(v.degil, 'kosul', 'degil') } } }
    }
    sayiIste()
    if ('analog_oku' in v) return { block: { type: 'bi_analog_oku', fields: { PIN: sec(v.analog_oku, ANALOG, `${yer}.analog_oku`) } } }
    if ('gecen_sure' in v) return { block: { type: 'bi_gecen_sure' } }
    if ('islem' in v) {
      const OP = sec(v.islem, ISLEM, `${yer}.islem`)
      return { block: { type: 'bi_islem', fields: { OP }, inputs: { A: alt(v.a, 'sayi', 'a'), B: alt(v.b, 'sayi', 'b') } } }
    }
    for (const [anahtar, type, adlar] of [['rastgele', 'bi_rastgele', ['A', 'B']], ['esle', 'bi_esle', ['X', 'A', 'B', 'C', 'D']]] as const) {
      if (!(anahtar in v)) continue
      const degerler = v[anahtar]
      if (!Array.isArray(degerler) || degerler.length !== adlar.length) {
        throw new BlokTarifiHatasi(yer, `"${anahtar}" ${adlar.length} değer ister`)
      }
      return { block: { type, inputs: Object.fromEntries(adlar.map((ad, i) => [ad, alt(degerler[i], 'sayi', `${anahtar}[${i}]`)])) } }
    }
    throw new BlokTarifiHatasi(yer, `tanınmayan ifade: ${JSON.stringify(v).slice(0, 80)}`)
  }

  let komutSayisi = 0

  const komut = (k: unknown, yer: string, derinlik: number): Blok => {
    if (!nesneMi(k)) throw new BlokTarifiHatasi(yer, 'her komut {"blok": "..."} biçiminde bir nesne olmalı')
    komutSayisi++
    const pin = (): Giris => pinIfadesi(k.pin, `${yer}.pin`)
    const sayi = (ad: string): Giris => ifade(k[ad], 'sayi', `${yer}.${ad}`)
    const govde = (liste: unknown, ad: string): Giris | undefined => zincir(liste, `${yer}.${ad}`, derinlik + 1)

    switch (k.blok) {
      case 'eklenti': {
        const { blok, donus } = eklentiBlogu(k, yer, derinlik)
        if (donus) throw new BlokTarifiHatasi(yer, `"${String(k.komut)}" değer döndürür; bir girdinin ya da koşulun içinde kullan`)
        return blok
      }
      case 'rgb':
        return k.renk !== undefined
          ? { type: 'bi_rgb', fields: { RENK: sec(k.renk, RGB_ADLARI, `${yer}.renk`) } }
          : { type: 'bi_rgb_karisik', inputs: { K: sayi('kirmizi'), Y: sayi('yesil'), M: sayi('mavi') } }
      case 'dahili_led':
        return { type: 'bi_dahili_led', fields: { DEGER: sec(k.durum, DURUM, `${yer}.durum`) } }
      case 'pin_yaz':
        return { type: 'bi_dijital_yaz', fields: { DEGER: sec(k.durum, DURUM, `${yer}.durum`) }, inputs: { PIN: pin() } }
      case 'pin_modu':
        return { type: 'bi_pin_mod', fields: { MOD: sec(k.mod, MOD, `${yer}.mod`) }, inputs: { PIN: pin() } }
      case 'pin_gucu':
        return { type: 'bi_analog_yaz', inputs: { PIN: pin(), DEGER: sayi('deger') } }
      case 'bekle':
        return { type: 'bi_bekle', fields: { BIRIM: sec(k.birim ?? 'saniye', BIRIM, `${yer}.birim`) }, inputs: { SURE: sayi('sure') } }
      case 'ses_cal':
        return { type: 'bi_ses_cal', inputs: { PIN: pin(), FREKANS: sayi('frekans') } }
      case 'ses_kes':
        return { type: 'bi_ses_kes', inputs: { PIN: pin() } }
      case 'yaz':
        return { type: 'bi_yazdir', inputs: { DEGER: ifade(k.deger, 'herhangi', `${yer}.deger`) } }
      case 'ata':
        return {
          type: 'variables_set',
          fields: { VAR: degisken(k.degisken, yer) },
          inputs: { VALUE: ifade(k.deger, 'herhangi', `${yer}.deger`) }
        }
      case 'artir':
        return {
          type: 'math_change',
          fields: { VAR: degisken(k.degisken, yer) },
          inputs: { DELTA: ifade(k.miktar ?? 1, 'sayi', `${yer}.miktar`) }
        }
      case 'eger': {
        const inputs: Record<string, Giris> = { IF0: ifade(k.kosul, 'kosul', `${yer}.kosul`) }
        const yap = govde(k.yap, 'yap')
        if (yap) inputs.DO0 = yap
        const ekler = Array.isArray(k.degilse_eger) ? k.degilse_eger : []
        ekler.forEach((ek, i) => {
          if (!nesneMi(ek)) throw new BlokTarifiHatasi(`${yer}.degilse_eger[${i}]`, '{"kosul", "yap"} nesnesi olmalı')
          inputs[`IF${i + 1}`] = ifade(ek.kosul, 'kosul', `${yer}.degilse_eger[${i}].kosul`)
          const icerik = govde(ek.yap, `degilse_eger[${i}].yap`)
          if (icerik) inputs[`DO${i + 1}`] = icerik
        })
        const degilse = govde(k.degilse, 'degilse')
        if (degilse) inputs.ELSE = degilse
        const blok: Blok = { type: 'controls_if', inputs }
        if (ekler.length || degilse) blok.extraState = { ...(ekler.length && { elseIfCount: ekler.length }), ...(degilse && { hasElse: true }) }
        return blok
      }
      case 'tekrarla': {
        const DO = govde(k.yap, 'yap')
        return { type: 'controls_repeat_ext', inputs: { TIMES: sayi('kez'), ...(DO && { DO }) } }
      }
      case 'surece': {
        const DO = govde(k.yap, 'yap')
        return {
          type: 'controls_whileUntil',
          fields: { MODE: k.olana_kadar === true ? 'UNTIL' : 'WHILE' },
          inputs: { BOOL: ifade(k.kosul, 'kosul', `${yer}.kosul`), ...(DO && { DO }) }
        }
      }
      default:
        throw new BlokTarifiHatasi(yer, `"${String(k.blok)}" diye bir blok yok. Sensör, ekran ve motor için "eklenti" bloğunu kullan; fonksiyon bloğu yoktur.`)
    }
  }

  const zincir = (liste: unknown, yer: string, derinlik: number): Giris | undefined => {
    if (liste === undefined || liste === null) return undefined
    if (!Array.isArray(liste)) throw new BlokTarifiHatasi(yer, 'komut listesi ([...]) olmalı')
    if (derinlik > AZAMI_DERINLIK) throw new BlokTarifiHatasi(yer, 'bloklar çok iç içe')
    if (komutSayisi + liste.length > 300) throw new BlokTarifiHatasi(yer, 'program çok büyük (en çok 300 komut)')
    const bloklar = liste.map((k, i) => komut(k, `${yer}[${i}]`, derinlik))
    if (!bloklar.length) return undefined
    return { block: bloklar.reduceRight((sonraki, b) => ({ ...b, next: { block: sonraki } })) }
  }

  const kurulum = zincir(tarif.kurulum, 'kurulum', 0)
  const kurulumBoyu = komutSayisi
  const dongu = zincir(tarif.dongu, 'dongu', 0)

  return {
    ...(kullanilan.size && { eklentiler: [...kullanilan] }),
    ...(degiskenler.size && { variables: [...degiskenler].map(([name, id]) => ({ id, name })) }),
    blocks: {
      languageVersion: 0,
      blocks: [
        { type: 'bi_kurulum', x: 24, y: 24, ...(kurulum && { inputs: { GOVDE: kurulum } }) },
        // Döngü bloğu kurulumun altına, üst üste binmeyecek kadar aşağıya
        { type: 'bi_dongu', x: 24, y: 160 + kurulumBoyu * 56, ...(dongu && { inputs: { GOVDE: dongu } }) }
      ]
    }
  }
}
