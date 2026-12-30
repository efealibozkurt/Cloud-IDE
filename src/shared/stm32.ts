/**
 * STM32 (STMicroelectronics Arduino core / STM32duino) desteği için ortak sabitler
 * ve desteklenen kart profilleri.
 */

/** STM32duino kart yöneticisi indeksi */
export const STM32_CORE_ID = 'STMicroelectronics:stm32'

export const STM32_BOARD_MANAGER_URL =
  'https://raw.githubusercontent.com/stm32duino/BoardManagerFiles/main/package_stmicroelectronics_index.json'

/** STM32F405/407 ve F401/F411 için Generic F4 kartı */
export const STM32_GENF4_FQBN = 'STMicroelectronics:stm32:GenF4'

/** STM32F103 (BluePill) için Generic F1 kartı */
export const STM32_GENF1_FQBN = 'STMicroelectronics:stm32:GenF1'

/** Hedefteki STM32F407VG (1 MB Flash, 192 KB SRAM) için board part numarası */
export const STM32F407_PNUM = 'BLACK_F407VG'

export interface Stm32Profil {
  id: 'stm32f407' | 'stm32f103' | 'stm32f401' | 'stm32f411'
  /** İlk kurulum/şeritlerde gösterilen ad */
  ad: string
  /** Kısa ad (bildirim/buton) */
  kisaAd: string
  /** Hedef MCU (yazılımda görünen çip adı) */
  cip: string
  cekirdek: string
  /** st-info chipid eşleşmeleri (küçük harf 0x...) */
  chipIdler: readonly string[]
  fqbn: string
  pnum: string
  flashKb: number
  sramKb: number
  /** Görsel simülasyon kartı destekleniyor mu? (şimdilik yalnız STM32F407) */
  sim: boolean
}

export const STM32_PROFILLERI: readonly Stm32Profil[] = [
  {
    id: 'stm32f407',
    ad: 'STM32F407 (ST-Link)',
    kisaAd: 'STM32F407',
    cip: 'STM32F407VGT6',
    cekirdek: 'Cortex-M4F',
    chipIdler: ['0x413'],
    fqbn: STM32_GENF4_FQBN,
    pnum: STM32F407_PNUM,
    flashKb: 1024,
    sramKb: 192,
    sim: true
  },
  {
    id: 'stm32f103',
    ad: 'STM32F103 (BluePill)',
    kisaAd: 'BluePill F103',
    cip: 'STM32F103C8T6',
    cekirdek: 'Cortex-M3',
    chipIdler: ['0x410'],
    fqbn: STM32_GENF1_FQBN,
    pnum: 'BLUEPILL_F103C8',
    flashKb: 64,
    sramKb: 20,
    sim: false
  },
  {
    id: 'stm32f401',
    ad: 'STM32F401 (BlackPill)',
    kisaAd: 'BlackPill F401',
    cip: 'STM32F401CCU6',
    cekirdek: 'Cortex-M4F',
    chipIdler: ['0x423', '0x433'],
    fqbn: STM32_GENF4_FQBN,
    pnum: 'BLACKPILL_F401CC',
    flashKb: 256,
    sramKb: 64,
    sim: false
  },
  {
    id: 'stm32f411',
    ad: 'STM32F411 (BlackPill)',
    kisaAd: 'BlackPill F411',
    cip: 'STM32F411CEU6',
    cekirdek: 'Cortex-M4F',
    chipIdler: ['0x431'],
    fqbn: STM32_GENF4_FQBN,
    pnum: 'BLACKPILL_F411CE',
    flashKb: 512,
    sramKb: 128,
    sim: false
  }
]

export function stm32Mi(fqbn: string | null | undefined): boolean {
  return Boolean(fqbn && /^STMicroelectronics:stm32:/i.test(fqbn))
}

/** STM32F405/407 (Generic F4 veya F407 Discovery) kartı mı? */
export function stm32F407Mi(fqbn: string | null | undefined): boolean {
  return Boolean(fqbn && /^STMicroelectronics:stm32:(GenF4|DiscoF407VG)(:|$)/i.test(fqbn))
}

/** `st-info --probe` chipid değerinden desteklenen STM32 profilini bulur */
export function stm32ProfilChipId(chipId: string | null | undefined): Stm32Profil | null {
  if (!chipId) return null
  const norm = chipId.trim().toLowerCase()
  return STM32_PROFILLERI.find((p) => p.chipIdler.includes(norm)) ?? null
}

/** Board part numarasından (pnum) profili bulur (büyük/küçük harf duyarsız) */
export function stm32ProfilPnum(pnum: string | null | undefined): Stm32Profil | null {
  if (!pnum) return null
  const n = pnum.trim().toUpperCase()
  return STM32_PROFILLERI.find((p) => p.pnum.toUpperCase() === n) ?? null
}

/**
 * FQBN'den (kart seçenekleriyle birlikte olabilir) STM32 profilini çıkarır.
 * Örn. `STMicroelectronics:stm32:GenF4:pnum=BLACKPILL_F411CE` → F411 profili.
 * GenF4 `pnum` yoksa eski davranış korunur: STM32F407 profili.
 */
export function stm32ProfilFqbn(fqbn: string | null | undefined): Stm32Profil | null {
  if (!fqbn) return null
  const pnum = /(?:^|:)pnum=([^:]+)/i.exec(fqbn)?.[1]
  if (pnum) {
    const profil = stm32ProfilPnum(pnum)
    if (profil) return profil
  }
  const f = fqbn.toLowerCase()
  if (/^stmicroelectronics:stm32:genf1(:|$)/.test(f)) {
    return STM32_PROFILLERI.find((p) => p.id === 'stm32f103') ?? null
  }
  if (/^stmicroelectronics:stm32:(genf4|discof407vg)(:|$)/.test(f)) {
    return STM32_PROFILLERI.find((p) => p.id === 'stm32f407') ?? null
  }
  return null
}
