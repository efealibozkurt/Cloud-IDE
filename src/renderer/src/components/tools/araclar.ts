import { AlignLeft, FileArchive, FolderUp, KeyRound, PackagePlus, Search, Stethoscope, type LucideIcon } from 'lucide-react'

export type AracId = 'bicimlendir' | 'proje-ara' | 'kart-testi' | 'dosya-yukle' | 'bin-aktar' | 'zip-kutuphane' | 'gizliye-tasi'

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
  { id: 'bicimlendir', ad: 'Kodu biçimlendir', arama: 'format girinti duzenle', ikon: AlignLeft, kisayol: 'Ctrl+T' },
  { id: 'proje-ara', ad: 'Projede ara', arama: 'find search bul', ikon: Search, kisayol: 'Ctrl+Shift+F' },
  { id: 'kart-testi', ad: 'Kartımı test et', arama: 'test donanim wifi i2c led', ikon: Stethoscope },
  { id: 'dosya-yukle', ad: 'data klasörünü karta yükle (LittleFS)', arama: 'littlefs spiffs web html dosya sistemi', ikon: FolderUp },
  { id: 'bin-aktar', ad: 'Derlenmiş dosyayı dışa aktar (.bin)', arama: 'export binary hex bin', ikon: FileArchive },
  { id: 'zip-kutuphane', ad: 'ZIP dosyasından kütüphane kur', arama: 'zip library kitaplik ekle', ikon: PackagePlus },
  { id: 'gizliye-tasi', ad: 'Şifreleri gizli.h dosyasına taşı', arama: 'wifi sifre parola secrets gizli', ikon: KeyRound }
]

export const ARAC_OLAYI = 'cloud:arac'

/** Kütüphane listesi değişti (ör. ZIP'ten kurulum) */
export const KUTUPHANE_OLAYI = 'cloud:kutuphane'

/** Editörde F12: imleçteki adın tanımına git */
export const TANIM_OLAYI = 'cloud:tanim'

export function araciCalistir(id: AracId): void {
  window.dispatchEvent(new CustomEvent<AracId>(ARAC_OLAYI, { detail: id }))
}
