import { BrowserWindow, nativeTheme } from 'electron'

/** Editör temasına göre işletim sistemi başlık çubuğunu ve pencere arka planını eşler. */
export function pencereTemasiniUygula(editorTheme?: string): void {
  const acik = editorTheme === 'vs' || editorTheme === 'hc-light'
  const arkaplan =
    editorTheme === 'vs'
      ? '#f5f7fa'
      : editorTheme === 'hc-light'
        ? '#ffffff'
        : editorTheme === 'hc-black'
          ? '#000000'
          : '#0c1015'

  nativeTheme.themeSource = acik ? 'light' : 'dark'
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.setBackgroundColor(arkaplan)
  }
}

export function pencereArkaplanRengi(editorTheme?: string): string {
  if (editorTheme === 'vs') return '#f5f7fa'
  if (editorTheme === 'hc-light') return '#ffffff'
  if (editorTheme === 'hc-black') return '#000000'
  return '#0c1015'
}
