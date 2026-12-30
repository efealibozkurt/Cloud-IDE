/**
 * STM32 (STMicroelectronics Arduino core / STM32duino) desteği için ortak sabitler.
 */

/** STM32duino kart yöneticisi indeksi */
export const STM32_CORE_ID = 'STMicroelectronics:stm32'

export const STM32_BOARD_MANAGER_URL =
  'https://raw.githubusercontent.com/stm32duino/BoardManagerFiles/main/package_stmicroelectronics_index.json'

/** STM32F405/407 için Generic F4 kartı */
export const STM32_GENF4_FQBN = 'STMicroelectronics:stm32:GenF4'

/** Hedefteki STM32F407VG (1 MB Flash, 192 KB SRAM) için board part numarası */
export const STM32F407_PNUM = 'BLACK_F407VG'

export function stm32Mi(fqbn: string | null | undefined): boolean {
  return Boolean(fqbn && /^STMicroelectronics:stm32:/i.test(fqbn))
}

/** STM32F405/407 (Generic F4 veya F407 Discovery) kartı mı? */
export function stm32F407Mi(fqbn: string | null | undefined): boolean {
  return Boolean(fqbn && /^STMicroelectronics:stm32:(GenF4|DiscoF407VG)(:|$)/i.test(fqbn))
}
