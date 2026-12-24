/** Editör araçları: güvenli yeniden girintileme, projede arama ve tanım bulma. */

interface Tarama {
  blokYorum: boolean
  /** Açık ham metnin kapanışı, ör. `)rawliteral"` */
  hamSon: string | null
}

/** Satırın yorum ve metin sabitleri çıkarılmış halini döndürür; çok satırlı yapıların durumunu günceller */
function kodKismi(satir: string, durum: Tarama): string {
  let kod = ''
  let i = 0
  while (i < satir.length) {
    if (durum.blokYorum) {
      const son = satir.indexOf('*/', i)
      if (son < 0) return kod
      durum.blokYorum = false
      i = son + 2
    } else if (durum.hamSon) {
      const son = satir.indexOf(durum.hamSon, i)
      if (son < 0) return kod
      i = son + durum.hamSon.length
      durum.hamSon = null
    } else if (satir.startsWith('//', i)) {
      return kod
    } else if (satir.startsWith('/*', i)) {
      durum.blokYorum = true
      i += 2
    } else if (satir[i] === 'R' && satir[i + 1] === '"' && satir.indexOf('(', i + 2) >= 0) {
      const ac = satir.indexOf('(', i + 2)
      durum.hamSon = `)${satir.slice(i + 2, ac)}"`
      i = ac + 1
      kod += '""'
    } else if (satir[i] === '"' || satir[i] === "'") {
      const tirnak = satir[i++]
      while (i < satir.length && satir[i] !== tirnak) i += satir[i] === '\\' ? 2 : 1
      i++
      kod += '""'
    } else {
      kod += satir[i++]
    }
  }
  return kod
}

interface Blok {
  /** Bloğu açan satırın girinti düzeyi */
  taban: number
  anahtar: boolean
  durumGoruldu: boolean
  /** Blok açılmadan önceki parantez derinliği (ör. `server.on("/", []() {`) */
  parantez: number
}

const DENETIM = /^(?:\}\s*)?(?:else\s+if|if|for|while)\b.*\)$|^(?:\}\s*)?else$/
const DURUM_ETIKETI = /^(?:case\b.*|default\s*):(?!:)/
const ERISIM_ETIKETI = /^(?:public|private|protected)\s*:(?!:)/

/**
 * Kodu 2 boşluklu girintiyle yeniden hizalar. Yalnızca satır başı ve sonundaki boşluklar değişir;
 * çok satırlı yorum ve ham metin (R"( ... )") içleri olduğu gibi kalır.
 */
export function bicimlendir(kod: string): string {
  const satirSonu = kod.includes('\r\n') ? '\r\n' : '\n'
  const durum: Tarama = { blokYorum: false, hamSon: null }
  const bloklar: Blok[] = []
  let parantez = 0
  let fazla = 0
  let oncekiKod = ''
  let oncekiDevam = false
  /** Parantez açan satırın ne kadar kaydığı; devam satırları aynı miktarda kayar */
  let kayma = 0

  const sonuc = kod.split(/\r?\n/).map((ham) => {
    const yorumIci = durum.blokYorum
    const hamIci = durum.hamSon !== null
    const metin = ham.trim()
    const kodu = kodKismi(ham, durum).trim()
    if (hamIci) {
      // Ham metnin kapandığı satırdaki kod da sayılır ama satıra dokunulmaz
      parantez = sayimlar(kodu, bloklar, 0, parantez)
      if (kodu) oncekiKod = kodu
      return ham
    }
    if (yorumIci) return ham.replace(/[ \t]+$/, '')
    if (oncekiDevam) {
      oncekiDevam = ham.endsWith('\\')
      return ham
    }
    oncekiDevam = ham.endsWith('\\')
    const acikMetin = durum.hamSon !== null
    if (!metin) return ''
    if (metin.startsWith('#')) return acikMetin ? ham : metin

    const tepe = bloklar[bloklar.length - 1]
    let duzey = tepe ? tepe.taban + 1 : 0
    const kapananlar = kodu.match(/^[})\]\s]*/)![0].split('}').length - 1
    if (kapananlar > 0) {
      const hedef = bloklar[bloklar.length - kapananlar]
      duzey = hedef ? hedef.taban : 0
    } else if (tepe?.anahtar) {
      if (DURUM_ETIKETI.test(kodu)) tepe.durumGoruldu = true
      else if (tepe.durumGoruldu) duzey++
    } else if (tepe && ERISIM_ETIKETI.test(kodu)) {
      duzey = tepe.taban
    }

    const devamMi =
      parantez > 0 || /^(?:&&|\|\||<<|\?|:(?!:)|\+(?!\+)|\.)/.test(kodu) || /(?:&&|\|\||<<|[+=?|])$/.test(oncekiKod)
    let girinti: number
    if (devamMi && kapananlar === 0) {
      const hizali = ham.length - ham.trimStart().length + kayma
      girinti = hizali > duzey * 2 ? hizali : (duzey + 2) * 2
    } else {
      fazla = DENETIM.test(oncekiKod) && !kodu.startsWith('{') ? fazla + 1 : 0
      girinti = (duzey + fazla) * 2
      kayma = girinti - (ham.length - ham.trimStart().length)
    }

    parantez = sayimlar(kodu, bloklar, Math.floor(girinti / 2), parantez, oncekiKod)
    if (kodu) oncekiKod = kodu
    // Satır sonunda açık kalan metnin boşlukları korunur
    return ' '.repeat(girinti) + (acikMetin ? ham.trimStart() : metin)
  })
  return sonuc.join(satirSonu)
}

/** Satırdaki parantez ve süslü parantezleri işler; güncel parantez derinliğini döndürür */
function sayimlar(kod: string, bloklar: Blok[], duzey: number, parantez: number, onceki = ''): number {
  for (let i = 0; i < kod.length; i++) {
    const c = kod[i]
    if (c === '(' || c === '[') parantez++
    else if (c === ')' || c === ']') parantez = Math.max(0, parantez - 1)
    else if (c === '{') {
      const oncesi = kod.slice(0, i).trim() || onceki
      bloklar.push({ taban: duzey, anahtar: /\bswitch\s*\(.*\)$/.test(oncesi), durumGoruldu: false, parantez })
      parantez = 0
    } else if (c === '}') parantez = bloklar.pop()?.parantez ?? 0
  }
  return parantez
}

export interface AranacakDosya {
  path: string
  name: string
  icerik: string
}

export interface AramaSonucu {
  path: string
  name: string
  satir: number
  metin: string
}

export function projedeAra(dosyalar: AranacakDosya[], aranan: string, sinir = 200): AramaSonucu[] {
  const hedef = aranan.toLocaleLowerCase('en')
  const sonuc: AramaSonucu[] = []
  if (!hedef.trim()) return sonuc
  for (const d of dosyalar) {
    const satirlar = d.icerik.split(/\r?\n/)
    for (let i = 0; i < satirlar.length && sonuc.length < sinir; i++) {
      if (satirlar[i].toLocaleLowerCase('en').includes(hedef)) {
        sonuc.push({ path: d.path, name: d.name, satir: i + 1, metin: satirlar[i].trim().slice(0, 200) })
      }
    }
  }
  return sonuc
}

/** Adın tanımlandığı yeri döndürür: işlev, #define, tür, değişken; hiçbiri yoksa prototip */
export function tanimBul(dosyalar: AranacakDosya[], ad: string): { path: string; satir: number } | null {
  if (!/^[A-Za-z_]\w*$/.test(ad)) return null
  const tur = String.raw`^\s*(?!(?:return|else|delete|new|throw|case|goto)\b)(?:[\w:<>,]+[\s*&]+)+`
  const desenler = [
    new RegExp(`${tur}(?:\\w+::)?${ad}\\s*\\([^;=]*(?:\\{.*)?$`),
    new RegExp(`^\\s*#\\s*define\\s+${ad}\\b`),
    new RegExp(`\\b(?:class|struct|enum(?:\\s+class)?|namespace)\\s+${ad}\\b(?!\\s*[;*&\\w])|^\\s*\\}\\s*${ad}\\s*;`),
    new RegExp(`${tur}${ad}\\s*(?:=(?!=)|;|\\[|,|\\{|\\([^)]*\\)\\s*;)`),
    new RegExp(`${tur}${ad}\\s*\\(`)
  ]
  const temiz = dosyalar.map((d) => {
    const durum: Tarama = { blokYorum: false, hamSon: null }
    return { path: d.path, satirlar: d.icerik.split(/\r?\n/).map((s) => kodKismi(s, durum)) }
  })
  for (const desen of desenler) {
    for (const d of temiz) {
      const i = d.satirlar.findIndex((s) => desen.test(s))
      if (i >= 0) return { path: d.path, satir: i + 1 }
    }
  }
  return null
}
