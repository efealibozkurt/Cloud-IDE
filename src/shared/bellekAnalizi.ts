/**
 * Derleme sonrası gerçek Flash/RAM kullanımını tamamlayan saf statik kaynak bellek analizi.
 * Hiçbir sayı uydurulmaz: diziler bildirilen eleman sayısı × kart mimarisine göre bilinen tip boyutundan
 * (tahmin olarak etiketlenerek) hesaplanır; RAM iyileştirme ipuçları yalnızca AVR (Uno/Nano/Mega vb.)
 * gibi düşük RAM'li kartlarda veya büyük PROGMEM'siz sabit dizilerde öne çıkarılır.
 */

export interface BellekKaynakDosyasi {
  dosya: string
  icerik: string
}

export interface BellekDiziKaydi {
  ad: string
  tip: string
  elemanSayisi: number
  tahminiBayt: number
  progmemMi: boolean
  constMi: boolean
  dosya: string
  satir: number
}

export interface BellekIpucu {
  tur: 'progmem-dizi' | 'f-makrosu' | 'buyuk-string'
  dosya: string
  satir: number
  mesaj: string
  tasarrufBayt?: number
}

export interface BellekAnalizSonucu {
  avrMi: boolean
  diziler: BellekDiziKaydi[]
  toplamProgmemBayt: number
  toplamRamDiziBayt: number
  ipuclari: BellekIpucu[]
  fMakrosuEksikSayisi: number
}

function tipBayti(hamTip: string, avrMi: boolean): number | null {
  const t = hamTip.replace(/\s+/g, ' ').trim()
  if (/\b(uint8_t|int8_t|unsigned char|signed char|char|byte|bool|boolean)\b/.test(t)) return 1
  if (/\b(uint16_t|int16_t|unsigned short|short|word)\b/.test(t)) return 2
  if (/\b(uint32_t|int32_t|unsigned long|long|float)\b/.test(t)) return 4
  if (/\b(uint64_t|int64_t|unsigned long long|long long)\b/.test(t)) return 8
  if (/\bdouble\b/.test(t)) return avrMi ? 4 : 8
  if (/\b(unsigned int|int)\b/.test(t)) return avrMi ? 2 : 4
  if (/\bString\b/.test(t)) return avrMi ? 6 : 16
  return null
}

export function avrKartiMi(fqbn?: string | null): boolean {
  if (!fqbn) return false
  return /:avr:/i.test(fqbn) || /\b(uno|nano|mega|leonardo|micro|promini)\b/i.test(fqbn)
}

/** Yorumları satır sayısını koruyarak boşluğa çevirir (string literallerini korur). */
function yorumlariTemizle(kod: string): string {
  let cikti = ''
  let i = 0
  let tirnak: '"' | "'" | null = null
  while (i < kod.length) {
    const ch = kod[i]
    const sonraki = kod[i + 1]
    if (tirnak) {
      cikti += ch
      if (ch === '\\' && i + 1 < kod.length) {
        cikti += kod[i + 1]
        i += 2
        continue
      }
      if (ch === tirnak) tirnak = null
      i++
      continue
    }
    if (ch === '"' || ch === "'") {
      tirnak = ch
      cikti += ch
      i++
      continue
    }
    if (ch === '/' && sonraki === '/') {
      while (i < kod.length && kod[i] !== '\n') {
        cikti += ' '
        i++
      }
      continue
    }
    if (ch === '/' && sonraki === '*') {
      cikti += '  '
      i += 2
      while (i < kod.length && !(kod[i] === '*' && kod[i + 1] === '/')) {
        cikti += kod[i] === '\n' ? '\n' : ' '
        i++
      }
      if (i < kod.length) {
        cikti += '  '
        i += 2
      }
      continue
    }
    cikti += ch
    i++
  }
  return cikti
}

const DIZI_DESENI =
  /^\s*(?:(static|extern|volatile|const)\s+)*((?:unsigned|signed)\s+(?:long\s+long|long|short|int|char)|uint(?:8|16|32|64)_t|int(?:8|16|32|64)_t|char|byte|bool|boolean|word|short|int|long|float|double|String)\s+(?:(PROGMEM)\s+)?([A-Za-z_]\w*)\s*(?:(PROGMEM)\s*)?\[(\d+(?:\s*\*\s*\d+)*)\](?:\s*\[(\d+)\])?(?:\s*(PROGMEM))?/

const SERIAL_LITERAL_DESENI = /\bSerial\d*\.(?:print|println)\s*\(\s*"((?:\\.|[^"\\]){8,})"\s*\)/g

function boyutIfadesiCoz(ifade: string): number {
  const sayilar = ifade
    .split('*')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
  if (sayilar.length === 0) return 0
  return sayilar.reduce((a, b) => a * b, 1)
}

export function kaynakBellekAnalizi(dosyalar: BellekKaynakDosyasi[], fqbn?: string | null): BellekAnalizSonucu {
  const avrMi = avrKartiMi(fqbn)
  const diziler: BellekDiziKaydi[] = []
  const ipuclari: BellekIpucu[] = []
  let fMakrosuEksikSayisi = 0

  for (const d of dosyalar) {
    const temiz = yorumlariTemizle(d.icerik)
    const satirlar = temiz.split(/\r?\n/)

    let derinlik = 0
    for (let i = 0; i < satirlar.length; i++) {
      const satir = satirlar[i]
      const satirNo = i + 1

      // Global kapsamda dizi/tampon tanımlarını tara
      if (derinlik === 0) {
        const eslesme = DIZI_DESENI.exec(satir)
        if (eslesme) {
          const onMetin = satir.slice(0, eslesme.index + eslesme[0].length)
          const constMi = /\bconst\b/.test(onMetin)
          const externMi = /\bextern\b/.test(onMetin)
          const progmemMi = /\bPROGMEM\b/.test(satir)
          const tip = eslesme[2]
          const ad = eslesme[4]
          const b1 = boyutIfadesiCoz(eslesme[6] ?? '')
          const b2 = eslesme[7] ? boyutIfadesiCoz(eslesme[7]) : 1
          const elemanSayisi = b1 * b2
          const bayt = tipBayti(tip, avrMi)
          if (!externMi && bayt && elemanSayisi > 0) {
            const tahminiBayt = elemanSayisi * bayt
            diziler.push({ ad, tip, elemanSayisi, tahminiBayt, progmemMi, constMi, dosya: d.dosya, satir: satirNo })
            if (avrMi && constMi && !progmemMi && tahminiBayt >= 32) {
              ipuclari.push({
                tur: 'progmem-dizi',
                dosya: d.dosya,
                satir: satirNo,
                tasarrufBayt: tahminiBayt,
                mesaj: `"${ad}" sabit dizisi (~${tahminiBayt} B) PROGMEM ile Flash belleğe taşınarak RAM boşaltılabilir.`
              })
            }
          }
        }
      }

      // F() makrosu olmayan Serial.print("...") çağrılarını bul
      SERIAL_LITERAL_DESENI.lastIndex = 0
      let lit: RegExpExecArray | null
      while ((lit = SERIAL_LITERAL_DESENI.exec(satir)) !== null) {
        const ic = lit[1]
        const tasarruf = ic.length + 1
        fMakrosuEksikSayisi++
        if (avrMi && ipuclari.length < 24) {
          ipuclari.push({
            tur: 'f-makrosu',
            dosya: d.dosya,
            satir: satirNo,
            tasarrufBayt: tasarruf,
            mesaj: `Serial çıktısındaki "${ic.slice(0, 24)}${ic.length > 24 ? '…' : ''}" metni F("...") içine alınarak ~${tasarruf} B RAM korunabilir.`
          })
        } else if (!avrMi && tasarruf >= 64 && ipuclari.length < 16) {
          ipuclari.push({
            tur: 'buyuk-string',
            dosya: d.dosya,
            satir: satirNo,
            mesaj: `Uzun sabit metin (~${tasarruf} B) tespit edildi; sık tekrarda yardımcı sabit kullanabilirsiniz.`
          })
        }
      }

      for (const ch of satir) {
        if (ch === '{') derinlik++
        else if (ch === '}') derinlik = Math.max(0, derinlik - 1)
      }
    }
  }

  diziler.sort((a, b) => b.tahminiBayt - a.tahminiBayt)
  const toplamProgmemBayt = diziler.filter((d) => d.progmemMi).reduce((t, d) => t + d.tahminiBayt, 0)
  const toplamRamDiziBayt = diziler.filter((d) => !d.progmemMi).reduce((t, d) => t + d.tahminiBayt, 0)

  return {
    avrMi,
    diziler: diziler.slice(0, 30),
    toplamProgmemBayt,
    toplamRamDiziBayt,
    ipuclari,
    fMakrosuEksikSayisi
  }
}
