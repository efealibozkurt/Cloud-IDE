/**
 * Kod ve sohbet içindeki parola, anahtar ve Wi-Fi adlarını bulur. İki yerde kullanılır:
 * bulut AI sağlayıcısına gidecek metin maskelenir (yanıtta geri açılır) ve proje paketi (.zip)
 * dışa aktarılırken değerler silinir.
 */

/** Adından parola/anahtar olduğu anlaşılan tanımlar */
const PAROLA_ADI = /sifre|şifre|parola|passw|pass\b|_pass|pass_|pwd|psk|token|secret|api_?key|auth_?key/i
/** Daha az hassas, sık kelime olabilen adlar: yalnızca tırnak içindeyken gizlenir */
const AG_ADI = /ssid/i

const ATAMA = /\b([A-Za-z_]\w*)(?:\s*\[\s*\d*\s*\])?\s*=\s*"((?:\\.|[^"\\\r\n])*)"/g
const TANIM = /#\s*define[ \t]+([A-Za-z_]\w*)[ \t]+"((?:\\.|[^"\\\r\n])*)"/g
const WIFI_CAGRISI = /\b(?:WiFi|WiFiMulti|wifiMulti)\s*\.\s*(?:begin|softAP|addAP)\s*\(\s*"((?:\\.|[^"\\\r\n])*)"\s*(?:,\s*"((?:\\.|[^"\\\r\n])*)")?/g
/** Sohbette yazılan "şifrem: abc12345" biçimi */
const SOHBET = /(?:şifre(?:m|si)?|sifre(?:m|si)?|parola(?:m|sı)?|password)[ \t]*[:=][ \t]*([^\s"'`,;]{8,})/gi

/** Gerçek değer olmayan örnek metinler */
const ORNEK = /^(?:your[_ -]?.*|wifi[_ -]?(?:adi|agi|sifre|name|pass).*|sifre(?:niz|m)?|şifre(?:niz)?|parola(?:niz|nız)?|ssid|password|ag[_ -]?adi|x+|\*+|\.+|<.*>|gizli_bilgi)$/i

/** Bu uzunluktan kısa parolalar yalnızca tırnak içindeyken değiştirilir (düz metni bozmasın) */
const SERBEST_EN_AZ = 6
const DISA_AKTARIM_DEGERI = 'GIZLI_BILGI'

export interface GizliDeger {
  deger: string
  /** true: metnin her yerinde gizlenir; false: yalnızca tırnak içinde */
  serbest: boolean
}

export function gizliDegerleriBul(metinler: Iterable<string>): GizliDeger[] {
  const sonuc = new Map<string, boolean>()
  const ekle = (deger: string | undefined, parola: boolean): void => {
    if (!deger || deger.length < 3 || ORNEK.test(deger) || deger.includes('<GIZLI_')) return
    sonuc.set(deger, (sonuc.get(deger) ?? false) || (parola && deger.length >= SERBEST_EN_AZ))
  }
  for (const metin of metinler) {
    if (!metin) continue
    for (const desen of [ATAMA, TANIM]) {
      for (const m of metin.matchAll(desen)) {
        if (PAROLA_ADI.test(m[1])) ekle(m[2], true)
        else if (AG_ADI.test(m[1])) ekle(m[2], false)
      }
    }
    for (const m of metin.matchAll(WIFI_CAGRISI)) {
      ekle(m[1], false)
      ekle(m[2], true)
    }
    for (const m of metin.matchAll(SOHBET)) ekle(m[1].replace(/[.!?)]+$/, ''), true)
  }
  return [...sonuc].map(([deger, serbest]) => ({ deger, serbest })).sort((a, b) => b.deger.length - a.deger.length)
}

function degistir(metin: string, gizli: GizliDeger, yerine: string): string {
  if (gizli.serbest) return metin.split(gizli.deger).join(yerine)
  return metin.split(`"${gizli.deger}"`).join(`"${yerine}"`)
}

/** FNV-1a: aynı değer her istekte aynı yer tutucuyu alır (sağlayıcı önbelleği bozulmasın) */
function ozet(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(16).padStart(8, '0')
}

/** Oturum boyunca üretilen yer tutucular: kaynağı sohbetten düşse bile yanıtta geri açılabilsin */
const bilinenler = new Map<string, string>()

export function gizliyiGeriAc(metin: string): string {
  return metin.replace(/<GIZLI_([0-9a-f]{8})>/g, (tumu, kod: string) => bilinenler.get(kod) ?? tumu)
}

export interface GizliMaske {
  sayi: number
  maskele: (metin: string) => string
}

export function gizliMaskeOlustur(metinler: Iterable<string>): GizliMaske {
  const degerler = gizliDegerleriBul(metinler)
  for (const g of degerler) bilinenler.set(ozet(g.deger), g.deger)
  return {
    sayi: degerler.length,
    maskele: (metin) => degerler.reduce((m, g) => degistir(m, g, `<GIZLI_${ozet(g.deger)}>`), metin)
  }
}

/** Akan yanıtta yer tutucu iki parçaya bölünebilir: olası yarım yer tutucu bir sonraki parçaya kadar bekletilir */
export function akisAcici(): { isle: (parca: string) => string; bosalt: () => string } {
  let bekleyen = ''
  return {
    isle(parca) {
      let metin = bekleyen + parca
      bekleyen = ''
      const i = metin.lastIndexOf('<')
      if (i >= 0) {
        const kuyruk = metin.slice(i)
        if (kuyruk.length <= 15 && !kuyruk.includes('>') && '<GIZLI_'.startsWith(kuyruk.slice(0, 7))) {
          bekleyen = kuyruk
          metin = metin.slice(0, i)
        }
      }
      return gizliyiGeriAc(metin)
    },
    bosalt() {
      const kalan = bekleyen
      bekleyen = ''
      return kalan
    }
  }
}

/** Dışa aktarılacak dosyalardaki gizli değerleri siler; değerler tüm dosyalardan birlikte toplanır */
export function disaAktarimTemizleyici(metinler: Iterable<string>): (metin: string) => string {
  const degerler = gizliDegerleriBul(metinler)
  return (metin) => degerler.reduce((m, g) => degistir(m, g, DISA_AKTARIM_DEGERI), metin)
}

const AYRILABILIR =
  /^(?:(?:static[ \t]+)?(?:const[ \t]+)?(?:char|String)(?:[ \t]*\*[ \t]*|[ \t]+)(?:const[ \t]+)?([A-Za-z_]\w*)(?:[ \t]*\[[ \t]*\d*[ \t]*\])?[ \t]*=[ \t]*"(?:\\.|[^"\\\r\n])*"[ \t]*;|#[ \t]*define[ \t]+([A-Za-z_]\w*)[ \t]+"(?:\\.|[^"\\\r\n])*")[^\r\n]*$/

export const GIZLI_BASLIK_ADI = 'gizli.h'

/**
 * Dosya düzeyindeki Wi-Fi adı/parola/anahtar tanımlarını `gizli.h` dosyasına taşır.
 * Taşınacak tanım yoksa null döner.
 */
export function gizliBasligaTasi(kod: string, mevcutBaslik = ''): { kod: string; baslik: string; adlar: string[] } | null {
  const sonSatir = kod.includes('\r\n') ? '\r\n' : '\n'
  const kalan: string[] = []
  const tasinan: string[] = []
  const adlar: string[] = []
  let yer = -1
  let derinlik = 0
  for (const satir of kod.split(/\r?\n/)) {
    const m = derinlik === 0 ? AYRILABILIR.exec(satir) : null
    const ad = m?.[1] ?? m?.[2]
    if (ad && (PAROLA_ADI.test(ad) || AG_ADI.test(ad))) {
      if (yer < 0) yer = kalan.length
      tasinan.push(satir)
      adlar.push(ad)
      continue
    }
    const temiz = satir.replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/\/\/.*$/, '')
    derinlik += temiz.split('{').length - temiz.split('}').length
    kalan.push(satir)
  }
  if (tasinan.length === 0) return null
  const include = `#include "${GIZLI_BASLIK_ADI}"`
  if (!kalan.some((s) => s.trim() === include)) kalan.splice(yer, 0, include)
  const onceki = mevcutBaslik.trim()
  const giris = onceki || ['#pragma once', '// Wi-Fi ve parola bilgileri. Bu dosyayı kimseyle paylaşmayın.'].join(sonSatir)
  return { kod: kalan.join(sonSatir), baslik: `${giris}${sonSatir}${tasinan.join(sonSatir)}${sonSatir}`, adlar }
}
