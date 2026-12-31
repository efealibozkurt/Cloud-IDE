import { yeniProjeSor } from './utils/yeniProje'
import YeniProjePenceresi from './components/sketch/YeniProjePenceresi'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { DEFAULT_EDITOR_THEME } from '@shared/types'
import { kartSimulasyonuTanimla } from '@shared/kartSimulasyonu'
import KartSimulasyonuPanel from './components/simulation/KartSimulasyonuPanel'
import KartTanimaBandi from './components/common/KartTanimaBandi'
import TopBar from './components/layout/TopBar'
import StatusBar from './components/layout/StatusBar'
import CommandPalette from './components/layout/CommandPalette'
import Sidebar, { type SidebarTab } from './components/layout/Sidebar'
import EditorArea from './components/layout/EditorArea'
import BottomPanel, { type BottomPanelTab } from './components/layout/BottomPanel'
import SagPanel, { type SagSekme } from './components/layout/SagPanel'
import SerialMonitor, { type SeriHedef } from './components/serial/SerialMonitor'
import CliStatusBanner from './components/common/CliStatusBanner'
import AIModeScreen, { type AIModeOrigin } from './components/ai/AIModeScreen'
import AgentPanel from './components/ai/AgentPanel'
import SettingsModal from './components/settings/SettingsModal'
import SplashScreen from './components/splash/SplashScreen'
import SablonSihirbazi from './components/sketch/SablonSihirbazi'
import BellekHaritasiModal from './components/build/BellekHaritasiModal'
import ModulEkleModal from './components/build/ModulEkleModal'
import OtaModal from './components/ota/OtaModal'
import AraclarKatmani from './components/tools/AraclarKatmani'
import { TurOtomatikBaslat, YardimProvider } from './state/HelpContext'
import DilSecimi from './components/common/DilSecimi'
import { dilSecilmisMi, cevir } from './i18n'
import DeveloperMessageModal from './components/common/DeveloperMessageModal'
import { ToastProvider } from './state/ToastContext'
import { SimulasyonModelleriProvider } from './state/SimulasyonModelContext'
import { AppStateProvider, useAppState } from './state/AppStateContext'
import { SerialProvider } from './state/SerialContext'
import { AgentProvider } from './state/AgentContext'
import { acikTemaMi, uiTemasiniUygula } from './utils/themeSync'

const SERI_KONUM_ANAHTARI = 'cloud_ide_seri_konum'
type SeriKonum = 'sag' | 'alt'

function kayitliSeriKonumu(): SeriKonum {
  try {
    return localStorage.getItem(SERI_KONUM_ANAHTARI) === 'alt' ? 'alt' : 'sag'
  } catch {
    return 'sag'
  }
}

function App(): ReactElement {
  return (
    <ToastProvider>
      <SimulasyonModelleriProvider>
        <AppStateProvider>
          <SerialProvider>
            <AgentProvider>
              <AppShell />
            </AgentProvider>
          </SerialProvider>
        </AppStateProvider>
      </SimulasyonModelleriProvider>
    </ToastProvider>
  )
}

function AppShell(): ReactElement {
  const {
    state,
    saveTab,
    compileActive,
    uploadActive,
    openSketchDialog,
    openInNewWindow,
    closeTab,
    hasUnsavedChanges,
    toggleDretAi,
    closeDretAi,
    setEditorTheme
  } = useAppState()

  const [appVersion, setAppVersion] = useState('0.0.0')
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('dosyalar')
  const [sidebarAcikIstek, setSidebarAcikIstek] = useState(0)
  // Kapalı başlar: derleme/yükleme başlayınca ya da durum çubuğundan açılır
  const [bottomPanelOpen, setBottomPanelOpen] = useState(false)
  const [bottomPanelTab, setBottomPanelTab] = useState<BottomPanelTab>('cikti')
  const [aiModeOrigin, setAiModeOrigin] = useState<AIModeOrigin | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [bellekOpen, setBellekOpen] = useState(false)
  const [modulOpen, setModulOpen] = useState(false)
  const [otaOpen, setOtaOpen] = useState(false)
  const [developerMessageOpen, setDeveloperMessageOpen] = useState(false)
  const [splashGorunur, setSplashGorunur] = useState(true)
  const [dilSecimiAcik, setDilSecimiAcik] = useState(() => !dilSecilmisMi())
  const [asgariSureTamam, setAsgariSureTamam] = useState(false)
  const oncekiIslemRef = useRef<string | null>(null)
  const ilkTemaRef = useRef(true)

  // Editör teması değiştiğinde tüm IDE kabuğunun CSS değişkenlerini eşzamanlı güncelle
  const editorTheme = state.settings?.editorTheme ?? DEFAULT_EDITOR_THEME
  const ayarlarYuklendi = Boolean(state.settings)
  useEffect(() => {
    // Ayarlar gelmeden varsayılan temayı dayatma: main.tsx son temayı zaten uyguladı
    if (!ayarlarYuklendi) return
    uiTemasiniUygula(editorTheme, !ilkTemaRef.current)
    ilkTemaRef.current = false
  }, [editorTheme, ayarlarYuklendi])

  const [seriKonum, setSeriKonum] = useState<SeriKonum>(kayitliSeriKonumu)
  const [sagSeriAcik, setSagSeriAcik] = useState(false)
  const [seriTam, setSeriTam] = useState(false)
  const [sagSekme, setSagSekme] = useState<SagSekme>('seri')
  const [sagKartAcik, setSagKartAcik] = useState(false)
  const seciliFqbn = state.arduinoCli.selectedFqbn
  const kartDestekli = Boolean(kartSimulasyonuTanimla(seciliFqbn))
  const sagKart = sagKartAcik && kartDestekli
  const sagSeri = seriKonum === 'sag' && sagSeriAcik
  const sagAi = state.dretAi.open
  const sagAktif: SagSekme =
    sagSekme === 'seri' && sagSeri
      ? 'seri'
      : sagSekme === 'kart' && sagKart
        ? 'kart'
        : sagSekme === 'ai' && sagAi
          ? 'ai'
          : sagSeri
            ? 'seri'
            : sagKart
              ? 'kart'
              : 'ai'
  const seriGorunur =
    seriTam || (seriKonum === 'sag' ? sagSeri && sagAktif === 'seri' : bottomPanelOpen && bottomPanelTab === 'seri')

  // Desteklenen bir kart seçildiğinde sağ panelde kart simülasyonunu aç
  useEffect(() => {
    if (kartSimulasyonuTanimla(seciliFqbn)) {
      setSagKartAcik(true)
      setSagSekme('kart')
    } else {
      setSagKartAcik(false)
    }
  }, [seciliFqbn])

  const toggleKartSimulasyonu = (): void => {
    if (!kartDestekli) return
    if (sagKart && sagAktif === 'kart') {
      setSagKartAcik(false)
    } else {
      setSagKartAcik(true)
      setSagSekme('kart')
    }
  }

  useEffect(() => {
    if (state.dretAi.open) setSagSekme('ai')
  }, [state.dretAi.open])
  useEffect(() => {
    if (!state.dretAi.seed) return
    setSagSekme('ai')
    setSeriTam(false)
  }, [state.dretAi.seed])

  useEffect(() => {
    window.api.app.getVersion().then(setAppVersion)
  }, [])

  useEffect(() => {
    const zamanlayici = setTimeout(() => setAsgariSureTamam(true), 1000)
    return () => clearTimeout(zamanlayici)
  }, [])

  const handleSplashTamamlandi = (): void => {
    setSplashGorunur(false)
  }

  const toggleSerialMonitor = (): void => {
    if (seriTam) {
      setSeriTam(false)
      return
    }
    if (seriKonum === 'sag') {
      if (seriGorunur) {
        setSagSeriAcik(false)
      } else {
        setSagSeriAcik(true)
        setSagSekme('seri')
      }
      return
    }
    if (seriGorunur) {
      setBottomPanelOpen(false)
      return
    }
    setBottomPanelTab('seri')
    setBottomPanelOpen(true)
  }
  const seriDegistirRef = useRef(toggleSerialMonitor)
  seriDegistirRef.current = toggleSerialMonitor

  const seriKonumunuSec = (hedef: SeriHedef): void => {
    if (hedef === 'tam') {
      setSeriTam(true)
      return
    }
    setSeriTam(false)
    if (hedef === 'cik') return
    setSeriKonum(hedef)
    try {
      localStorage.setItem(SERI_KONUM_ANAHTARI, hedef)
    } catch {
      // yalnızca bu oturumda geçerli olur
    }
    if (hedef === 'sag') {
      setSagSeriAcik(true)
      setSagSekme('seri')
      setBottomPanelTab((s) => (s === 'seri' ? 'cikti' : s))
    } else {
      setSagSeriAcik(false)
      setBottomPanelTab('seri')
      setBottomPanelOpen(true)
    }
  }

  const openBottomTab = (tab: BottomPanelTab): void => {
    setBottomPanelTab(tab)
    setBottomPanelOpen(true)
  }

  const openSidebarTab = (tab: SidebarTab): void => {
    setSidebarTab(tab)
    setSidebarAcikIstek((n) => n + 1)
  }

  const toggleTheme = (): void => {
    void setEditorTheme(acikTemaMi(editorTheme) ? 'vs-dark' : 'vs')
  }

  useEffect(() => {
    if (!seriTam) return
    const tus = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      if (settingsOpen || paletteOpen || templatesOpen || developerMessageOpen || aiModeOrigin || document.querySelector('[role="dialog"]')) return
      e.preventDefault()
      e.stopImmediatePropagation()
      setSeriTam(false)
    }
    window.addEventListener('keydown', tus, true)
    return () => window.removeEventListener('keydown', tus, true)
  }, [seriTam, settingsOpen, paletteOpen, templatesOpen, developerMessageOpen, aiModeOrigin])

  useEffect(() => {
    const onceki = oncekiIslemRef.current
    const simdi = state.build.currentOperation
    if (simdi && !onceki) {
      setBottomPanelOpen(true)
      setBottomPanelTab('cikti')
    }
    if (!simdi && onceki === 'compile' && state.build.errors.length > 0) {
      setBottomPanelTab('problems')
    }
    oncekiIslemRef.current = simdi
  }, [state.build.currentOperation, state.build.errors])

  // Klavye kısayolları: Ctrl+K / Ctrl+P komut paleti + IDE kısayolları
  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      const ctrl = e.ctrlKey || e.metaKey
      if (!ctrl) return
      const tus = e.key.toLowerCase()
      if (tus === 'k' || (tus === 'p' && !e.shiftKey)) {
        e.preventDefault()
        setPaletteOpen((a) => !a)
      } else if (tus === 's') {
        e.preventDefault()
        if (state.sketch.activeTabPath) void saveTab(state.sketch.activeTabPath)
      } else if (tus === 'r') {
        e.preventDefault()
        void compileActive()
      } else if (tus === 'u') {
        e.preventDefault()
        void uploadActive()
      } else if (tus === 'n') {
        e.preventDefault()
        if (e.shiftKey) void openInNewWindow()
        else yeniProjeSor()
      } else if (tus === 'o') {
        e.preventDefault()
        void openSketchDialog()
      } else if (tus === 'w') {
        e.preventDefault()
        if (state.sketch.activeTabPath) closeTab(state.sketch.activeTabPath)
      } else if (e.shiftKey && tus === 'm') {
        e.preventDefault()
        seriDegistirRef.current()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.sketch.activeTabPath, saveTab, compileActive, uploadActive, openSketchDialog, closeTab])

  useEffect(() => {
    return window.api.window.onCloseRequested(() => {
      if (!hasUnsavedChanges()) {
        window.api.window.replyCloseRequest(true)
        return
      }
      const devamEt = window.confirm(cevir('Kaydedilmemiş değişiklikler var. Kaydetmeden çıkılsın mı?'))
      window.api.window.replyCloseRequest(devamEt)
    })
  }, [hasUnsavedChanges])

  return (
    <YardimProvider surum={appVersion}>
      <TurOtomatikBaslat hazir={!splashGorunur && !developerMessageOpen && !dilSecimiAcik && state.ready} />
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-canvas text-ink">
        <TopBar
          onToggleSerialMonitor={toggleSerialMonitor}
          serialMonitorActive={seriGorunur}
          onToggleKartSimulasyonu={kartDestekli ? toggleKartSimulasyonu : undefined}
          kartSimulasyonuActive={sagKart && sagAktif === 'kart'}
          onOpenAiMode={(origin) => setAiModeOrigin(origin)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenDeveloperMessage={() => setDeveloperMessageOpen(true)}
          onToggleDretAi={() => {
            if (sagAi && sagAktif !== 'ai') setSagSekme('ai')
            else toggleDretAi()
          }}
          dretAiActive={sagAi && sagAktif === 'ai'}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          onToggleTheme={toggleTheme}
          onOpenOta={() => setOtaOpen(true)}
        />
        <CliStatusBanner />
        <KartTanimaBandi />

        <div className="relative flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1">
              <Sidebar activeTab={sidebarTab} onTabChange={setSidebarTab} forceOpenSignal={sidebarAcikIstek} />
              <EditorArea
                onOpenTemplates={() => setTemplatesOpen(true)}
                onOpenLessons={() => openSidebarTab('dersler')}
                onOpenCommandPalette={() => setPaletteOpen(true)}
              />
            </div>

            {bottomPanelOpen && (
              <BottomPanel
                activeTab={bottomPanelTab}
                onTabChange={setBottomPanelTab}
                onClose={() => setBottomPanelOpen(false)}
                seri={seriKonum === 'alt' ? (seriTam ? null : <SerialMonitor konum="alt" onKonum={seriKonumunuSec} />) : undefined}
              />
            )}
          </div>

          {(sagSeri || sagKart || sagAi) && (
            <SagPanel
              seri={
                sagSeri ? (
                  seriTam ? <div /> : <SerialMonitor konum="sag" onKonum={seriKonumunuSec} onKapat={() => setSagSeriAcik(false)} />
                ) : null
              }
              kart={sagKart ? <KartSimulasyonuPanel onKapat={() => setSagKartAcik(false)} /> : null}
              ai={sagAi ? <AgentPanel onClose={closeDretAi} /> : null}
              aktif={sagAktif}
              onSekme={setSagSekme}
            />
          )}

          {seriTam && (
            <div className="absolute inset-0 z-40 bg-surface">
              <SerialMonitor konum="tam" onKonum={seriKonumunuSec} />
            </div>
          )}
        </div>

        <StatusBar
          appVersion={appVersion}
          onOpenBottomTab={openBottomTab}
          onToggleSerial={toggleSerialMonitor}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {paletteOpen && (
          <CommandPalette
            onClose={() => setPaletteOpen(false)}
            onSelectSidebarTab={openSidebarTab}
            onSelectBottomTab={openBottomTab}
            onToggleSerial={toggleSerialMonitor}
            onToggleAi={() => {
              if (sagAi && sagAktif !== 'ai') setSagSekme('ai')
              else toggleDretAi()
            }}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenTemplates={() => setTemplatesOpen(true)}
            onOpenBellek={() => setBellekOpen(true)}
            onOpenModul={() => setModulOpen(true)}
            onOpenOta={() => setOtaOpen(true)}
            onOpenDeveloperMessage={() => setDeveloperMessageOpen(true)}
            onOpenAiMode={() => setAiModeOrigin({ x: window.innerWidth - 80, y: 24 })}
          />
        )}
        {templatesOpen && <SablonSihirbazi onKapat={() => setTemplatesOpen(false)} />}
        <AraclarKatmani />
        <YeniProjePenceresi />
        {bellekOpen && <BellekHaritasiModal onClose={() => setBellekOpen(false)} />}
        {modulOpen && <ModulEkleModal kullanilanPinler={[]} onClose={() => setModulOpen(false)} />}
        {otaOpen && (
          <OtaModal
            onClose={() => setOtaOpen(false)}
            onOpenSerial={() => {
              if (!seriGorunur) toggleSerialMonitor()
            }}
          />
        )}
        {aiModeOrigin && <AIModeScreen origin={aiModeOrigin} onClose={() => setAiModeOrigin(null)} />}
        {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
        {developerMessageOpen && <DeveloperMessageModal onClose={() => setDeveloperMessageOpen(false)} />}
        {dilSecimiAcik && <DilSecimi onSecildi={() => setDilSecimiAcik(false)} />}
        {splashGorunur && (
          <SplashScreen
            hazir={state.ready && asgariSureTamam}
            onTamamlandi={handleSplashTamamlandi}
            surum={appVersion === '0.0.0' ? undefined : appVersion}
          />
        )}
      </div>
    </YardimProvider>
  )
}

export default App
