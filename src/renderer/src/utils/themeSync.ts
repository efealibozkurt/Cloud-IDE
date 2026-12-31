import type { EditorTemasi } from '@shared/types'

export type UiThemeMode = 'dark' | 'light' | 'hc-dark' | 'hc-light'

export function editorTemasindanUiTemasi(editorTheme?: EditorTemasi | string): UiThemeMode {
  if (editorTheme === 'vs') return 'light'
  if (editorTheme === 'hc-black') return 'hc-dark'
  if (editorTheme === 'hc-light') return 'hc-light'
  return 'dark'
}

export function acikTemaMi(editorTheme?: EditorTemasi | string): boolean {
  const mode = editorTemasindanUiTemasi(editorTheme)
  return mode === 'light' || mode === 'hc-light'
}

const TEMA_ANAHTARI = 'cloud_ide_tema'

/** Ayarlar yüklenmeden önce son kullanılan temayı uygular: açılışta koyu parlama olmaz. */
export function sonTemayiUygula(): void {
  try {
    const son = localStorage.getItem(TEMA_ANAHTARI)
    if (son) uiTemasiniUygula(son)
  } catch {
    // Depolama kapalıysa varsayılan tema kalır
  }
}

/**
 * Editör temasını belge kökündeki `data-theme` ve `.dark` sınıfıyla eşler.
 * Kullanıcı etkileşimiyle değiştiğinde View Transitions API destekleniyorsa yumuşak geçiş yapar.
 */
export function uiTemasiniUygula(editorTheme: EditorTemasi | string, animasyonlu = false): void {
  const mode = editorTemasindanUiTemasi(editorTheme)
  const isDark = mode === 'dark' || mode === 'hc-dark'
  const root = document.documentElement

  try {
    localStorage.setItem(TEMA_ANAHTARI, editorTheme)
  } catch {
    // Depolama kapalıysa hatırlanmaz
  }

  const uygula = (): void => {
    root.dataset.theme = mode
    root.classList.toggle('dark', isDark)
    root.style.colorScheme = isDark ? 'dark' : 'light'
  }

  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (animasyonlu && !reduced && typeof document.startViewTransition === 'function' && root.dataset.theme !== mode) {
    try {
      document.startViewTransition(uygula)
      return
    } catch {
      // Desteklenmeyen/meşgul geçişte doğrudan uygula
    }
  }
  uygula()
}
