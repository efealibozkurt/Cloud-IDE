/** ESP çökme çıktısındaki adresleri ayıklar ve `addr2line` sonucunu okunur karelere çevirir. */

export interface CokmeKaresi {
  adres: string
  islev: string
  /** Kaynak dosyanın tam yolu */
  dosya: string
  satir: number
}

export interface CokmeCozumu {
  kareler: CokmeKaresi[]
  /** Çözülemediyse kullanıcıya gösterilecek neden */
  neden?: string
}

const EN_FAZLA_ADRES = 24

/**
 * Seri satırlardaki program adreslerini sırasıyla döndürür. Xtensa (ESP32/S2/S3 "Backtrace:" ve "PC"),
 * RISC-V (C3 "MEPC"/"RA") ve ESP8266 (">>>stack>>>") biçimlerini tanır. Çökme yoksa boş liste.
 */
export function cokmeAdresleri(satirlar: string[]): string[] {
  const adresler: string[] = []
  const ekle = (a: string): void => {
    if (!adresler.includes(a) && adresler.length < EN_FAZLA_ADRES) adresler.push(a)
  }
  let yigin = false
  for (const satir of satirlar) {
    const iz = satir.match(/Backtrace:\s*((?:0x[0-9a-f]{8}:0x[0-9a-f]{8}\s*)+)/i)
    if (iz) {
      for (const m of iz[1].matchAll(/(0x4[0-9a-f]{7}):/gi)) ekle(m[1])
      continue
    }
    const sayac = satir.match(/^\s*(?:PC|MEPC)\s*:\s*(0x4[0-9a-f]{7})/i)
    if (sayac) ekle(sayac[1])
    const donus = satir.match(/\bRA\s*:\s*(0x4[0-9a-f]{7})/i)
    if (sayac && donus) ekle(donus[1])
    const epc = satir.match(/\bepc1=(0x4[0-9a-f]{7})/i)
    if (epc) ekle(epc[1])
    if (satir.includes('>>>stack>>>')) yigin = true
    else if (satir.includes('<<<stack<<<')) yigin = false
    else if (yigin) {
      // ESP8266 yığın dökümü: yalnızca kod bölgesindeki (0x402xxxxx) değerler adres olabilir
      for (const m of satir.split(':').slice(1).join(':').matchAll(/\b(402[0-9a-f]{5})\b/gi)) ekle(`0x${m[1]}`)
    }
  }
  return adresler
}

/** `addr2line -pfiaC` çıktısı; kaynağı bilinmeyen (`??`) kareler atlanır */
export function addr2lineCiktisi(cikti: string): CokmeKaresi[] {
  const kareler: CokmeKaresi[] = []
  let adres = ''
  for (const satir of cikti.split(/\r?\n/)) {
    const ana = satir.match(/^(0x[0-9a-f]+):\s+(.*) at (.+):(\d+)/i)
    const icIce = ana ? null : satir.match(/^\s*\(inlined by\)\s+(.*) at (.+):(\d+)/)
    if (ana) adres = ana[1]
    const [islev, dosya, no] = ana ? ana.slice(2) : icIce ? icIce.slice(1) : []
    if (!dosya || dosya.startsWith('??') || islev === '??') continue
    kareler.push({ adres, islev, dosya, satir: Number(no) })
  }
  return kareler
}

/** Ayrıntılı derleme günlüğünden ELF dosyasını ve aynı araç zincirinin addr2line yolunu bulur */
export function derlemeAraclari(log: string): { elf: string; addr2line: string } | null {
  const coz = (s: string): string => s.replace(/\\\\/g, '\\')
  const derleyici = log.match(/"([^"\r\n]*-elf-)g\+\+(\.exe)?"/) ?? log.match(/^(\S*-elf-)g\+\+(\.exe)?(?=\s)/m)
  const elf = log.match(/"([^"\r\n]+\.ino\.elf)"/) ?? log.match(/(?:^|\s)([^\s"]+\.ino\.elf)(?=\s|$)/m)
  if (!derleyici || !elf) return null
  return { elf: coz(elf[1]), addr2line: `${coz(derleyici[1])}addr2line${derleyici[2] ?? ''}` }
}
