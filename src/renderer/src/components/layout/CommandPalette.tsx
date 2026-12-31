import { yeniProjeSor } from '../../utils/yeniProje'
import { useEffect, type ReactElement } from 'react'
import { Command } from 'cmdk'
import { motion } from 'motion/react'
import {
  AlertCircle,
  AppWindow,
  ArrowUp,
  BookMarked,
  Cable,
  Check,
  CircleHelp,
  Compass,
  Cpu,
  FileCode2,
  FilePlus2,
  FolderOpen,
  History,
  LayoutTemplate,
  MessageSquareText,
  Moon,
  Package,
  Save,
  Search,
  Settings,
  Sun,
  TerminalSquare,
  Wifi,
  Zap,
  GraduationCap
} from 'lucide-react'
import { EDITOR_TEMALARI, type EditorTemasi } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import { useBasitMod } from '../../hooks/useBasitMod'
import { ARACLAR, araciCalistir } from '../tools/araclar'
import { useYardim } from '../../state/HelpContext'
import { useT } from '../../i18n'
import { Kbd } from '../common/Tus'
import type { SidebarTab } from './Sidebar'
import type { BottomPanelTab } from './BottomPanel'
import cloudIcon from '../../assets/icon.png'

interface CommandPaletteProps {
  onClose: () => void
  onSelectSidebarTab: (tab: SidebarTab) => void
  onSelectBottomTab: (tab: BottomPanelTab) => void
  onToggleSerial: () => void
  onToggleAi: () => void
  onOpenSettings: () => void
  onOpenTemplates: () => void
  onOpenBellek: () => void
  onOpenModul: () => void
  onOpenOta: () => void
  onOpenDeveloperMessage: () => void
  onOpenAiMode: () => void
}

/**
 * Raycast ruhunda klavye öncelikli Komut Paleti (`Ctrl+K` / `Ctrl+P`).
 * Tüm eylemler doğrudan mevcut AppStateContext / HelpContext işlevlerine bağlanır.
 */
function CommandPalette({
  onClose,
  onSelectSidebarTab,
  onSelectBottomTab,
  onToggleSerial,
  onToggleAi,
  onOpenSettings,
  onOpenTemplates,
  onOpenBellek,
  onOpenModul,
  onOpenOta,
  onOpenDeveloperMessage,
  onOpenAiMode
}: CommandPaletteProps): ReactElement {
  const t = useT()
  const basit = useBasitMod()
  const {
    state,
    compileActive,
    uploadActive,
    openSketchDialog,
    openInNewWindow,
    saveAllTabs,
    setEditorTheme,
    setActiveTab,
    openFileInTab
  } = useAppState()
  const { yardimAc, turuBaslat } = useYardim()

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const calistir = (fn: () => void | Promise<unknown>): void => {
    onClose()
    void fn()
  }

  const itemClass =
    'flex items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-[12.5px] text-ink-secondary transition-colors duration-100'

  const allFiles = state.sketch.workspaceSketches.flatMap((sk) =>
    sk.files.map((f) => ({ ...f, sketchName: sk.name, folderPath: sk.folderPath }))
  )

  return (
    <div
      className="cloud-modal-scrim fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={t('Komut Paleti')}
        initial={{ opacity: 0, scale: 0.96, y: -8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[580px] overflow-hidden rounded-[12px] border border-strong bg-elevated shadow-modal"
      >
        <Command label={t('Komut Paleti')} className="flex flex-col">
          <div className="flex items-center gap-2.5 border-b border-hairline px-3.5 py-2.5">
            <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            <Command.Input
              autoFocus
              placeholder={t('Komut, dosya, panel veya tema ara...')}
              className="h-7 flex-1 bg-transparent text-[13.5px] text-ink outline-none placeholder:text-ink-muted"
            />
            <Kbd>Esc</Kbd>
          </div>

          <Command.List className="max-h-[380px] overflow-y-auto p-1.5">
            <Command.Empty className="py-10 text-center text-[12.5px] text-ink-muted">
              {t('Eşleşen komut veya dosya bulunamadı.')}
            </Command.Empty>

            <Command.Group heading={t('Hızlı eylemler')}>
              <Command.Item
                value="derle compile verify"
                onSelect={() => calistir(compileActive)}
                disabled={state.arduinoCli.busy}
                className={itemClass}
              >
                <Check className="h-4 w-4 shrink-0 text-accent-text" />
                <span className="flex-1">{t('Derle')}</span>
                <Kbd>Ctrl R</Kbd>
              </Command.Item>
              <Command.Item
                value="yukle upload flash"
                onSelect={() => calistir(uploadActive)}
                disabled={state.arduinoCli.busy}
                className={itemClass}
              >
                <ArrowUp className="h-4 w-4 shrink-0 text-accent-text" />
                <span className="flex-1">{t('Karta yükle')}</span>
                <Kbd>Ctrl U</Kbd>
              </Command.Item>
              {!basit && (
                <Command.Item value="ota kablosuz wireless bin upload esp32 esp8266" onSelect={() => calistir(onOpenOta)} className={itemClass}>
                  <Wifi className="h-4 w-4 shrink-0 text-accent-text" />
                  <span className="flex-1">{t('OTA ile Yükle (Kablosuz)')}</span>
                </Command.Item>
              )}
              <Command.Item value="kaydet save all" onSelect={() => calistir(saveAllTabs)} className={itemClass}>
                <Save className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Tüm dosyaları kaydet')}</span>
                <Kbd>Ctrl S</Kbd>
              </Command.Item>
              <Command.Item value="yeni proje sketch blok new" onSelect={() => calistir(yeniProjeSor)} className={itemClass}>
                <FilePlus2 className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Yeni proje')}</span>
                <Kbd>Ctrl N</Kbd>
              </Command.Item>
              <Command.Item value="hazir dersler ders ogren lessons" onSelect={() => calistir(() => onSelectSidebarTab('dersler'))} className={itemClass}>
                <GraduationCap className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Hazır dersler')}</span>
              </Command.Item>
              <Command.Item value="klasor ac open sketch" onSelect={() => calistir(openSketchDialog)} className={itemClass}>
                <FolderOpen className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Klasör aç')}</span>
                <Kbd>Ctrl O</Kbd>
              </Command.Item>
              <Command.Item value="sablon template wizard" onSelect={() => calistir(onOpenTemplates)} className={itemClass}>
                <LayoutTemplate className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Şablondan proje oluştur')}</span>
              </Command.Item>
              <Command.Item value="modul sensor ekle dht oled lora servo" onSelect={() => calistir(onOpenModul)} className={itemClass}>
                <Cpu className="h-4 w-4 shrink-0 text-accent-text" />
                <span className="flex-1">{t('Sensör / Modül Hızlı Ekle')}</span>
              </Command.Item>
              <Command.Item value="flash ram bellek haritasi memory map progmem" onSelect={() => calistir(onOpenBellek)} className={itemClass}>
                <Zap className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Flash / RAM Bellek Haritası')}</span>
              </Command.Item>
              {ARACLAR.map((a) => (
                <Command.Item key={a.id} value={`${a.ad} ${a.arama}`} onSelect={() => calistir(() => araciCalistir(a.id))} className={itemClass}>
                  <a.ikon className="h-4 w-4 text-ink-muted" />
                  <span className="flex-1">{t(a.ad)}</span>
                </Command.Item>
              ))}
              <Command.Item value="yeni pencere new window" onSelect={() => calistir(openInNewWindow)} className={itemClass}>
                <AppWindow className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Yeni Pencere')}</span>
                <Kbd>Ctrl ⇧ N</Kbd>
              </Command.Item>
            </Command.Group>

            {allFiles.length > 0 && (
              <Command.Group heading={t('Proje dosyaları')}>
                {allFiles.map((f) => (
                  <Command.Item
                    key={f.path}
                    value={`${f.sketchName} ${f.name}`}
                    onSelect={() =>
                      calistir(() => {
                        const existing = state.sketch.tabs.find((tab) => tab.path === f.path)
                        if (existing) setActiveTab(f.path)
                        else void openFileInTab(f.path, f.name, f.isMainFile, f.folderPath)
                      })
                    }
                    className={itemClass}
                  >
                    <FileCode2 className="h-4 w-4 shrink-0 text-ink-muted" />
                    <span className="flex-1 truncate font-mono text-[12px]">{f.name}</span>
                    <span className="text-[11px] text-ink-muted">{f.sketchName}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            <Command.Group heading={t('Paneller ve araçlar')}>
                <Command.Item value="cloud ai asistan" onSelect={() => calistir(onToggleAi)} className={itemClass}>
                  <img src={cloudIcon} alt="" className="h-4 w-4 shrink-0 object-contain" />
                  <span className="flex-1">{t('Cloud AI panelini aç/kapat')}</span>
                </Command.Item>
              <Command.Item value="seri monitor serial" onSelect={() => calistir(onToggleSerial)} className={itemClass}>
                <TerminalSquare className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Seri Monitör')}</span>
                <Kbd>Ctrl ⇧ M</Kbd>
              </Command.Item>
              <Command.Item value="dosyalar explorer" onSelect={() => calistir(() => onSelectSidebarTab('dosyalar'))} className={itemClass}>
                <FolderOpen className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Dosyalar paneli')}</span>
              </Command.Item>
              <Command.Item value="notlar notes" onSelect={() => calistir(() => onSelectSidebarTab('notlar'))} className={itemClass}>
                <BookMarked className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Proje notları')}</span>
              </Command.Item>
              <Command.Item value="surum gecmisi history" onSelect={() => calistir(() => onSelectSidebarTab('gecmis'))} className={itemClass}>
                <History className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Sürüm geçmişi')}</span>
              </Command.Item>
              <Command.Item value="kart yoneticisi boards" onSelect={() => calistir(() => onSelectSidebarTab('kartlar'))} className={itemClass}>
                <Cpu className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Kart yöneticisi')}</span>
              </Command.Item>
              <Command.Item value="kutuphane yoneticisi libraries" onSelect={() => calistir(() => onSelectSidebarTab('kutuphaneler'))} className={itemClass}>
                <Package className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Kütüphane yöneticisi')}</span>
              </Command.Item>
              <Command.Item value="pin denetimi pins" onSelect={() => calistir(() => onSelectBottomTab('pinler'))} className={itemClass}>
                <Zap className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Pin denetimi')}</span>
              </Command.Item>
              <Command.Item value="baglanti kilavuzu wiring" onSelect={() => calistir(() => onSelectBottomTab('baglanti'))} className={itemClass}>
                <Cable className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Bağlantı Kılavuzu')}</span>
              </Command.Item>
              <Command.Item value="problems hatalar errors" onSelect={() => calistir(() => onSelectBottomTab('problems'))} className={itemClass}>
                <AlertCircle className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Sorunlar')}</span>
              </Command.Item>
            </Command.Group>

            <Command.Group heading={t('Görünüm ve temalar')}>
              {EDITOR_TEMALARI.map((tema) => {
                const acik = tema.id === 'vs' || tema.id === 'hc-light'
                const secili = state.settings?.editorTheme === tema.id
                return (
                  <Command.Item
                    key={tema.id}
                    value={`tema theme ${tema.label} ${tema.id}`}
                    onSelect={() => calistir(() => setEditorTheme(tema.id as EditorTemasi))}
                    className={itemClass}
                  >
                    {acik ? <Sun className="h-4 w-4 shrink-0 text-ink-muted" /> : <Moon className="h-4 w-4 shrink-0 text-ink-muted" />}
                    <span className="flex-1">{t('Tema')}: {t(tema.label)}</span>
                    {secili && <Check className="h-3.5 w-3.5 text-accent-text" />}
                  </Command.Item>
                )
              })}
            </Command.Group>

            <Command.Group heading={t('Uygulama')}>
              <Command.Item value="ayarlar settings" onSelect={() => calistir(onOpenSettings)} className={itemClass}>
                <Settings className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Uygulama Ayarları')}</span>
              </Command.Item>
              <Command.Item value="yardim help" onSelect={() => calistir(() => yardimAc())} className={itemClass}>
                <CircleHelp className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Yardım ve rehber')}</span>
                <Kbd>F1</Kbd>
              </Command.Item>
              <Command.Item value="baslangic turu tour" onSelect={() => calistir(turuBaslat)} className={itemClass}>
                <CircleHelp className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Başlangıç turunu izle')}</span>
              </Command.Item>
                <Command.Item value="ai ile gelistir preview" onSelect={() => calistir(onOpenAiMode)} className={itemClass}>
                  <Compass className="h-4 w-4 shrink-0 text-accent-text" />
                  <span className="flex-1">{t('AI ile Geliştir (Önizleme)')}</span>
                </Command.Item>
              <Command.Item value="gelistirici notu developer message" onSelect={() => calistir(onOpenDeveloperMessage)} className={itemClass}>
                <MessageSquareText className="h-4 w-4 shrink-0 text-ink-muted" />
                <span className="flex-1">{t('Geliştirici & Sürüm Notu')}</span>
              </Command.Item>
            </Command.Group>
          </Command.List>

          <div className="flex items-center justify-between border-t border-hairline bg-chrome px-3.5 py-2 text-[11px] text-ink-muted">
            <span className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
                {t('Gezin')}
              </span>
              <span className="inline-flex items-center gap-1">
                <Kbd>↵</Kbd>
                {t('Çalıştır')}
              </span>
            </span>
            <span className="font-mono text-[11px]">Cloud IDE</span>
          </div>
        </Command>
      </motion.div>
    </div>
  )
}

export default CommandPalette
