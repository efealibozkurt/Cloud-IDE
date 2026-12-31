import { existsSync } from 'fs'
import { dirname, isAbsolute, join, relative, sep } from 'path'

/**
 * Zip sürümü (taşınabilir mod): exe'nin yanında `tasinabilir.txt` varsa ayarlar, sohbetler,
 * kart paketleri ve sketch'ler bilgisayara değil uygulamanın kendi klasörüne yazılır.
 */

export const ISARET_DOSYASI = 'tasinabilir.txt'
export const VERI_KLASORU = 'data'

/** Windows'ta bundan uzun bir klasör yolunda derin kart paketi dosyaları 260 karakter sınırını aşabilir */
export const EN_UZUN_KOK = 70

const KOK_ONEKI = '@kok'

export function tasinabilirKokBul(
  execPath: string,
  paketli: boolean,
  platform: NodeJS.Platform,
  varMi: (yol: string) => boolean = existsSync
): string | null {
  if (!paketli || platform !== 'win32') return null
  const kok = dirname(execPath)
  return varMi(join(kok, ISARET_DOSYASI)) ? kok : null
}

/**
 * Diske yazılan yolları uygulama klasörüne göreli tutar; klasör taşınınca ya da USB belleğin
 * sürücü harfi değişince kayıtlar bozulmaz. Kök yoksa (kurulu sürüm) yollar aynen kalır.
 */
export class YolCevirici {
  constructor(private readonly kok: string | null = null) {}

  sakla(yol: string): string {
    if (!this.kok || !yol || !isAbsolute(yol)) return yol
    const goreli = relative(this.kok, yol)
    if (goreli === '') return KOK_ONEKI
    // Klasörün dışında ya da başka sürücüde
    if (goreli === '..' || goreli.startsWith(`..${sep}`) || isAbsolute(goreli)) return yol
    return `${KOK_ONEKI}/${goreli.split(sep).join('/')}`
  }

  coz(kayit: string): string {
    if (!this.kok || !kayit) return kayit
    if (kayit === KOK_ONEKI) return this.kok
    if (!kayit.startsWith(`${KOK_ONEKI}/`)) return kayit
    return join(this.kok, kayit.slice(KOK_ONEKI.length + 1))
  }
}
