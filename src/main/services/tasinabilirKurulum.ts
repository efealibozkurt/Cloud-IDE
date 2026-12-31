import { app, BrowserWindow, dialog } from 'electron'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'path'
import { EN_UZUN_KOK, tasinabilirKokBul, VERI_KLASORU } from '../utils/tasinabilir'

/**
 * Zip sürümündeyse userData'yı uygulama klasöründeki `data`ya çevirir ve kök klasörü döner.
 * Klasöre yazılamıyorsa bilgisayara sessizce yazmak yerine uygulama açılmaz.
 */
export function tasinabilirKur(): string | null {
  const kok = tasinabilirKokBul(process.execPath, app.isPackaged, process.platform)
  if (!kok) return null
  const veri = join(kok, VERI_KLASORU)
  try {
    mkdirSync(veri, { recursive: true })
    const deneme = join(veri, '.yazma-denemesi')
    writeFileSync(deneme, '')
    rmSync(deneme)
  } catch {
    dialog.showErrorBox(
      'Cloud IDE',
      `Bu klasöre yazılamıyor:\n${kok}\n\nZip sürümü ayarlarını kendi klasöründe tutar. Klasörü yazma izniniz olan bir yere taşıyın.\n\nThis folder is not writable. Move it to a location you can write to.`
    )
    app.exit(1)
  }
  app.setPath('userData', veri)
  return kok
}

/** Uzun klasör yolunda bir kez (her yeni konum için) uyarır */
export async function uzunYolUyarisi(pencere: BrowserWindow, kok: string): Promise<void> {
  if (kok.length <= EN_UZUN_KOK) return
  const isaret = join(app.getPath('userData'), 'yol-uyarisi.txt')
  try {
    if (readFileSync(isaret, 'utf8') === kok) return
  } catch {
    // Daha önce uyarılmadı
  }
  await dialog.showMessageBox(pencere, {
    type: 'warning',
    message: 'Klasör yolu çok uzun / Folder path is too long',
    detail: `${kok}\n\nWindows'un 260 karakter sınırı yüzünden bazı kartlar derlenmeyebilir. Uygulama klasörünü C:\\CloudIDE gibi kısa bir yola taşıyın.\n\nSome boards may fail to compile. Move the app folder to a shorter path such as C:\\CloudIDE.`
  })
  writeFileSync(isaret, kok)
}
