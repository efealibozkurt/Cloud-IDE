/**
 * ST-Link'e bağlı hedef MCU bilgisi.
 *
 * `st-info --probe` çıktısı IDE'nin ana süreci tarafından okunur ve burada
 * çözümlenir: chipid → MCU ailesi + Cortex çekirdeği, Flash/SRAM boyutları.
 */

export interface StlinkHedefi {
  /** ST-Link'in okuduğu SWD chip kimliği, ör. "0x413" */
  chipId: string
  /** st-info'nun dev-type alanı, ör. "STM32F4x5_F4x7" */
  devType: string
  /** Kullanıcıya gösterilen MCU ailesi, ör. "STM32F405/407/415/417" */
  aile: string
  /** Cortex çekirdeği, ör. "Cortex-M4F"; bilinmiyorsa null */
  cekirdek: string | null
  flashKb: number | null
  sramKb: number | null
  /** ST-Link firmware sürümü, ör. "V2J36" */
  stlinkSurumu?: string
}

export type StlinkHedefSonucu =
  | { durum: 'hedef'; hedef: StlinkHedefi }
  | { durum: 'yanit-yok' }
  | { durum: 'arac-yok' }

interface ChipBilgisi {
  mcu: string
  cekirdek: string
}

/** Chip ID → MCU ailesi ve Cortex çekirdeği (ST mikrodenetleyici kimlikleri) */
const CHIPID_TABLOSU: Record<string, ChipBilgisi> = {
  '410': { mcu: 'STM32F10x (orta yoğunluk)', cekirdek: 'Cortex-M3' },
  '412': { mcu: 'STM32F10x (yüksek yoğunluk)', cekirdek: 'Cortex-M3' },
  '414': { mcu: 'STM32F10x (bağlantı hattı)', cekirdek: 'Cortex-M3' },
  '418': { mcu: 'STM32F1x (bağlantı hattı)', cekirdek: 'Cortex-M3' },
  '420': { mcu: 'STM32F1x (değer hattı)', cekirdek: 'Cortex-M3' },
  '430': { mcu: 'STM32F10x (XL yoğunluk)', cekirdek: 'Cortex-M3' },
  '411': { mcu: 'STM32F2xx', cekirdek: 'Cortex-M3' },
  '413': { mcu: 'STM32F405/407/415/417', cekirdek: 'Cortex-M4F' },
  '419': { mcu: 'STM32F42x/F43x', cekirdek: 'Cortex-M4F' },
  '421': { mcu: 'STM32F446', cekirdek: 'Cortex-M4F' },
  '431': { mcu: 'STM32F411', cekirdek: 'Cortex-M4F' },
  '433': { mcu: 'STM32F401', cekirdek: 'Cortex-M4F' },
  '441': { mcu: 'STM32F412', cekirdek: 'Cortex-M4F' },
  '458': { mcu: 'STM32F410', cekirdek: 'Cortex-M4F' },
  '423': { mcu: 'STM32F401 (B/C)', cekirdek: 'Cortex-M4F' },
  '415': { mcu: 'STM32L4xx', cekirdek: 'Cortex-M4F' },
  '435': { mcu: 'STM32L43x/L44x', cekirdek: 'Cortex-M4F' },
  '461': { mcu: 'STM32L496/L4A6', cekirdek: 'Cortex-M4F' },
  '470': { mcu: 'STM32L4Rx/L4Sx', cekirdek: 'Cortex-M4F' },
  '422': { mcu: 'STM32F30x/F31x', cekirdek: 'Cortex-M4F' },
  '432': { mcu: 'STM32F373/378', cekirdek: 'Cortex-M4F' },
  '446': { mcu: 'STM32F303', cekirdek: 'Cortex-M4F' },
  '449': { mcu: 'STM32F7x6', cekirdek: 'Cortex-M7' },
  '451': { mcu: 'STM32F76x/F77x', cekirdek: 'Cortex-M7' },
  '452': { mcu: 'STM32F72x/F73x', cekirdek: 'Cortex-M7' },
  '450': { mcu: 'STM32H74x/H75x', cekirdek: 'Cortex-M7' },
  '480': { mcu: 'STM32H7A3/H7B3', cekirdek: 'Cortex-M7' },
  '440': { mcu: 'STM32F05x', cekirdek: 'Cortex-M0' },
  '444': { mcu: 'STM32F03x', cekirdek: 'Cortex-M0' },
  '445': { mcu: 'STM32F04x', cekirdek: 'Cortex-M0' },
  '448': { mcu: 'STM32F07x', cekirdek: 'Cortex-M0' },
  '417': { mcu: 'STM32L0x1', cekirdek: 'Cortex-M0+' },
  '425': { mcu: 'STM32L0x2', cekirdek: 'Cortex-M0+' },
  '447': { mcu: 'STM32L0x3', cekirdek: 'Cortex-M0+' },
  '457': { mcu: 'STM32L0x0', cekirdek: 'Cortex-M0+' },
  '460': { mcu: 'STM32G07x/G08x', cekirdek: 'Cortex-M0+' },
  '467': { mcu: 'STM32G0B1/G0C1', cekirdek: 'Cortex-M0+' },
  '469': { mcu: 'STM32G47x/G48x', cekirdek: 'Cortex-M4F' },
  '479': { mcu: 'STM32G45x/G46x', cekirdek: 'Cortex-M4F' },
  '497': { mcu: 'STM32WL5x', cekirdek: 'Cortex-M4F' },
  '482': { mcu: 'STM32U5xx', cekirdek: 'Cortex-M33' },
  '484': { mcu: 'STM32H5xx', cekirdek: 'Cortex-M33' }
}

/** Chip ID'den MCU ailesi ve çekirdeğini bulur; bilinmiyorsa null. */
export function chipIdBilgisi(chipId: string): ChipBilgisi | null {
  const ham = chipId.trim().toLowerCase().replace(/^0x/, '').replace(/[^0-9a-f]/g, '')
  if (!ham) return null
  const anahtar = ham.padStart(3, '0')
  return CHIPID_TABLOSU[anahtar] ?? null
}

/**
 * `st-info --probe` çıktısını çözer. Hedef MCU yoksa (chipid satırı yoksa) null döner.
 * flash/sram bayt cinsindendir; KB'a çevrilir.
 */
export function stlinkCiktiCoz(metin: string): StlinkHedefi | null {
  const chip = /^\s*chipid:\s*(0x[0-9a-fA-F]+|\d+)\s*$/m.exec(metin)
  if (!chip) return null
  const chipId = chip[1].toLowerCase().startsWith('0x')
    ? `0x${chip[1].slice(2).toLowerCase()}`
    : `0x${Number(chip[1]).toString(16)}`
  const devType = /^\s*dev-type:\s*(\S+)/m.exec(metin)?.[1] ?? 'bilinmiyor'
  const flashBayt = /^\s*flash:\s*(\d+)/m.exec(metin)?.[1]
  const sramBayt = /^\s*sram:\s*(\d+)/m.exec(metin)?.[1]
  const surum = /^\s*version:\s*(\S+)/m.exec(metin)?.[1]
  const bilgi = chipIdBilgisi(chipId)
  return {
    chipId,
    devType,
    aile: bilgi?.mcu ?? devType,
    cekirdek: bilgi?.cekirdek ?? null,
    flashKb: flashBayt ? Math.round(Number(flashBayt) / 1024) : null,
    sramKb: sramBayt ? Math.round(Number(sramBayt) / 1024) : null,
    stlinkSurumu: surum
  }
}

/** Hedefi tek satırda özetler: "STM32F405/407/415/417 (0x413) · Cortex-M4F · 1024 KB Flash · 192 KB SRAM" */
export function stlinkHedefMetni(hedef: StlinkHedefi): string {
  const parcalar = [`${hedef.aile} (${hedef.chipId})`]
  if (hedef.cekirdek) parcalar.push(hedef.cekirdek)
  if (hedef.flashKb !== null) parcalar.push(`${hedef.flashKb} KB Flash`)
  if (hedef.sramKb !== null) parcalar.push(`${hedef.sramKb} KB SRAM`)
  return parcalar.join(' · ')
}
