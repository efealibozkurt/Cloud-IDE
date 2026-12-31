/** Simülasyon, çalışan bloğu blok editörüne bu olayla bildirir */
export const CALISAN_BLOK_OLAYI = 'cloudide:calisan-blok'

export interface CalisanBlok {
  /** Simülasyonun derlediği izli kod; editördeki bloklar değiştiyse eşleşmez */
  kod: string
  /** 1'den başlayan blok numarası */
  no: number
}

export const calisanBlokBildir = (blok: CalisanBlok | null): void => {
  window.dispatchEvent(new CustomEvent<CalisanBlok | null>(CALISAN_BLOK_OLAYI, { detail: blok }))
}
