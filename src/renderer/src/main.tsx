import React from 'react'
import { arayuzGunluguKur } from './utils/arayuzGunlugu'
import ReactDOM from 'react-dom/client'
import { MotionConfig } from 'motion/react'
// CSP uyumlu yerel yazı tipleri (harici Google Fonts bağlantısı yok)
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import '@fontsource/jetbrains-mono/600.css'
import '@fontsource/bricolage-grotesque/600.css'
// Tüm monaco-editor paketi yerine çekirdek editör + temel düzenleyici katkıları
// (suggest/hover/parameterHints/snippet/codicon/find vb.) + C++ dil desteği
// içe aktarılır. Diğer onlarca dil paketi ve ağır worker'lar dışarıda bırakılır.
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import 'monaco-editor/esm/vs/editor/editor.all'
import 'monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution'
import { loader } from '@monaco-editor/react'
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import { monacoTemalariniKur } from './components/editor/monacoThemes'
import App from './App'
import { LanguageProvider } from './i18n'
import './index.css'
import { sonTemayiUygula } from './utils/themeSync'

/**
 * Monaco'yu CDN yerine yerel (npm) paketten yükletir; strict CSP
 * (script-src 'self') altında dış domainlere istek atılmasını engeller.
 */
self.MonacoEnvironment = {
  getWorker() {
    return new EditorWorker()
  }
}
loader.config({ monaco })
monacoTemalariniKur()

arayuzGunluguKur()

sonTemayiUygula()

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </MotionConfig>
  </React.StrictMode>
)
