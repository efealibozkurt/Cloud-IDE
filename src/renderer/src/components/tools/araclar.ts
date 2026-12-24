import { KeyRound, type LucideIcon } from 'lucide-react'

export type AracId = 'gizliye-tasi'

export interface Arac {
  id: AracId
  /** Çeviri anahtarı (Türkçe metin) */
  ad: string
  /** Komut paletinde arama için ek sözcükler */
  arama: string
  ikon: LucideIcon
  kisayol?: string
}

/** Üst çubuktaki "Araçlar" menüsü ve komut paleti aynı listeyi gösterir */
export const ARACLAR: Arac[] = [
  { id: 'gizliye-tasi', ad: 'Şifreleri gizli.h dosyasına taşı', arama: 'wifi sifre parola secrets gizli', ikon: KeyRound }
]

export const ARAC_OLAYI = 'cloud:arac'

export function araciCalistir(id: AracId): void {
  window.dispatchEvent(new CustomEvent<AracId>(ARAC_OLAYI, { detail: id }))
}
