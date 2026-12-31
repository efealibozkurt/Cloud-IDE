import { turkceMi } from '@shared/turkceKod'
import TurkBayragi from '../common/TurkBayragi'
import { ayniDosyaMi } from '../../utils/paths'
import AracMenusu from '../tools/AracMenusu'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AppWindow, ArrowUp, BookOpen, Check, ChevronDown, CircleHelp, CircuitBoard, Compass, MessageSquareText, Moon, MoreHorizontal, RefreshCw, Settings, Square, Sun, TerminalSquare, Usb, Wifi, Search } from 'lucide-react'
import { BAUD_RATES, type BaudRate } from '@shared/types'
import { tumKartlariDuzlestir, useAppState } from '../../state/AppStateContext'
import { useYardim } from '../../state/HelpContext'
import CloudAiDugmesi from './CloudAiDugmesi'
import { useBasitMod } from '../../hooks/useBasitMod'
import KartAyarlari from '../boards/KartAyarlari'
import GuncellemeDugmesi from './GuncellemeDugmesi'
import ExamplesMenu from './ExamplesMenu'
import BoardPicker from '../boards/BoardPicker'
import type { AIModeOrigin } from '../ai/AIModeScreen'
import { useT } from '../../i18n'
import { acikTemaMi } from '../../utils/themeSync'
import { cn } from '../../utils/cn'
import beyazCloudIde from '../../assets/beyaz_cloud_ide.png'
import siyahCloudIde from '../../assets/siyah_cloud_ide.png'
import cloudSimgesi from '../../assets/icon.png'
import { portAciklamasi, portTuru } from '@shared/portTanima'
import { Kbd } from '../common/Tus'

interface TopBarProps {
  onToggleSerialMonitor: () => void
  serialMonitorActive: boolean
  onToggleKartSimulasyonu?: () => void
  kartSimulasyonuActive?: boolean
  onOpenAiMode: (origin: AIModeOrigin) => void
  onOpenSettings: () => void
  onOpenDeveloperMessage?: () => void
  onToggleDretAi: () => void
  dretAiActive: boolean
  onOpenCommandPalette: () => void
  onToggleTheme: () => void
  onOpenOta: () => void
}

/**
 * Zed IDE çizgisinde tek satır (44px) üst araç çubuğu:
 * marka işareti, Derle/Yükle (çalışırken Durdur), Örnekler, birleşik donanım hedef kapsülü
 * (Kart + Ayar + Port + Baud), Seri Monitör, Cloud AI ve ikincil `⋯` menüsü.
 * Bölgeler içerikleri kadar yer kaplar; boşluk kapsülün iki yanına dağılır. Basit modda
 * kapsülde yalnızca kart ve port kalır.
 */
function TopBar({
  onToggleSerialMonitor,
  serialMonitorActive,
  onToggleKartSimulasyonu,
  kartSimulasyonuActive,
  onOpenAiMode,
  onOpenSettings,
  onOpenDeveloperMessage,
  onToggleDretAi,
  dretAiActive,
  onOpenCommandPalette,
  onToggleTheme,
  onOpenOta
}: TopBarProps): ReactElement {
  const {
    state,
    selectFqbn,
    selectPort,
    selectBaud,
    refreshPorts,
    compileActive,
    uploadActive,
    openInNewWindow,
    setActiveSketch,
    calisanIslem,
    stopBuild
  } = useAppState()
  const { platforms, ports, busy, selectedFqbn, selectedPort, selectedBaud, status } = state.arduinoCli
  const editorTheme = state.settings?.editorTheme
  const isLight = acikTemaMi(editorTheme)

  const t = useT()
  const basit = useBasitMod()
  const { yardimAc } = useYardim()
  const kartlar = tumKartlariDuzlestir(platforms)
  const mesgulNedeni = busy ? t('Bir derleme/yükleme işlemi zaten çalışıyor') : undefined
  // Derle'nin uygulanacağı projenin ana dosyası Türkçe yazıldıysa düğmede bayrak görünür
  const derlenecekKlasor = state.sketch.activeSketchPath || state.sketch.info?.folderPath || ''
  const turkceDerlenecek = state.sketch.tabs.some(
    (s) => s.isMainFile && ayniDosyaMi(s.sketchFolderPath || derlenecekKlasor, derlenecekKlasor) && turkceMi(s.content)
  )
  const kartTakili = ports.some((p) => portTuru(p) === 'kart')

  const [ornekMenuAcik, setOrnekMenuAcik] = useState(false)
  const [dahaFazlaAcik, setDahaFazlaAcik] = useState(false)
  const [yukleMenuAcik, setYukleMenuAcik] = useState(false)
  const ornekMenuRef = useRef<HTMLDivElement>(null)
  const dahaFazlaRef = useRef<HTMLDivElement>(null)
  const yukleMenuRef = useRef<HTMLDivElement>(null)
  const moreBtnRef = useRef<HTMLButtonElement>(null)

  const aiModunuAc = (): void => {
    const r = moreBtnRef.current?.getBoundingClientRect()
    setDahaFazlaAcik(false)
    onOpenAiMode(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth - 120, y: 24 })
  }

  useEffect(() => {
    if (!ornekMenuAcik && !dahaFazlaAcik && !yukleMenuAcik) return
    const disaTiklama = (e: MouseEvent): void => {
      if (ornekMenuAcik && ornekMenuRef.current && !ornekMenuRef.current.contains(e.target as Node)) {
        setOrnekMenuAcik(false)
      }
      if (dahaFazlaAcik && dahaFazlaRef.current && !dahaFazlaRef.current.contains(e.target as Node)) {
        setDahaFazlaAcik(false)
      }
      if (yukleMenuAcik && yukleMenuRef.current && !yukleMenuRef.current.contains(e.target as Node)) {
        setYukleMenuAcik(false)
      }
    }
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setOrnekMenuAcik(false)
        setDahaFazlaAcik(false)
        setYukleMenuAcik(false)
      }
    }
    window.addEventListener('mousedown', disaTiklama)
    window.addEventListener('keydown', tus)
    return () => {
      window.removeEventListener('mousedown', disaTiklama)
      window.removeEventListener('keydown', tus)
    }
  }, [ornekMenuAcik, dahaFazlaAcik, yukleMenuAcik])

  const durdurDugmesi = (baslik: string): ReactElement => (
    <button
      type="button"
      onClick={() => void stopBuild()}
      title={baslik}
      aria-label={baslik}
      className="inline-flex h-[30px] min-w-[30px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[7px] border border-status-err-border bg-status-err-soft px-2.5 text-[12px] font-medium text-status-err transition-[filter,transform] duration-150 hover:brightness-125 active:scale-[0.98]"
    >
      <Square className="h-3 w-3 fill-current" strokeWidth={2} aria-hidden="true" />
      <span className="hidden min-[1100px]:inline">{t('Durdur')}</span>
    </button>
  )

  return (
    <header
      role="toolbar"
      aria-label={t('Ana araç çubuğu')}
      className="flex h-11 shrink-0 items-center gap-1.5 border-b border-hairline bg-chrome px-2.5 select-none min-[1280px]:gap-2 min-[1280px]:px-3"
    >
      {/* Sol bölge: Marka + Derle/Yükle/Örnekler */}
      <div className="flex shrink-0 items-center gap-1 min-[1200px]:gap-1.5">
        <div className="flex shrink-0 items-center min-[1200px]:mr-1.5">
          <img
            src={cloudSimgesi}
            alt="Cloud IDE"
            className="h-6 w-6 object-contain min-[1640px]:hidden"
            draggable={false}
          />
          <img
            src={isLight ? siyahCloudIde : beyazCloudIde}
            alt="Cloud IDE"
            className="hidden h-[22px] w-auto object-contain min-[1640px]:block"
            draggable={false}
          />
        </div>

        <span role="separator" aria-orientation="vertical" className="hidden h-4 w-px shrink-0 bg-hairline min-[1180px]:block" />


        {/* Derle / Yükle birincil donanım eylemleri */}
        <div role="group" aria-label={t('Derleme eylemleri')} data-tur="derle" className="flex shrink-0 items-center gap-1">
          {calisanIslem === 'derleme' ? (
            durdurDugmesi(t('Derlemeyi durdur'))
          ) : (
          <button
            type="button"
            onClick={() => void compileActive()}
            disabled={busy}
            title={mesgulNedeni ?? (turkceDerlenecek ? t('Türkçe kodu derle (Ctrl+R)') : t("Sketch'i derle (Ctrl+R)"))}
            aria-label={turkceDerlenecek ? t('Derle (Türkçe derleyici)') : t('Derle')}
            className="inline-flex h-[30px] min-w-[30px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[7px] border border-hairline bg-surface px-2.5 text-[12px] font-medium text-ink transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:enabled:border-strong hover:enabled:bg-hover active:enabled:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Check className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={2.2} aria-hidden="true" />
            <span className="hidden min-[1100px]:inline">{t('Derle')}</span>
            {turkceDerlenecek && <TurkBayragi />}
          </button>
          )}

          <div ref={yukleMenuRef} className="relative flex shrink-0">
            {calisanIslem === 'yukleme' ? (
              durdurDugmesi(t('Yüklemeyi durdur'))
            ) : (
            <>
            <button
              type="button"
              onClick={() => void uploadActive()}
              disabled={busy}
              title={mesgulNedeni ?? t('Karta yükle (Ctrl+U)')}
              aria-label={t('Yükle')}
              className={cn(basit && 'rounded-r-[7px]', "inline-flex h-[30px] min-w-[30px] items-center justify-center gap-1.5 whitespace-nowrap rounded-l-[7px] border border-white/10 bg-accent px-2.5 text-[12px] font-medium text-white shadow-keycap transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:enabled:bg-accent-hover active:enabled:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45")}
            >
              <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
              <span className="hidden min-[1100px]:inline">{t('Yükle')}</span>
            </button>
            {!basit && (
            <button
              type="button"
              onClick={() => setYukleMenuAcik((a) => !a)}
              aria-expanded={yukleMenuAcik}
              aria-haspopup="menu"
              aria-label={t('Yükleme yöntemi')}
              title={t('USB veya kablosuz OTA yükleme seç')}
              className="inline-flex h-[30px] w-[22px] items-center justify-center rounded-r-[7px] border border-l border-white/10 border-l-white/20 bg-accent text-white shadow-keycap transition-[background-color] duration-150 hover:bg-accent-hover"
            >
              <ChevronDown className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
            </button>
            )}
            </>
            )}
            <AnimatePresence>
              {yukleMenuAcik && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.12 }}
                  className="absolute left-0 top-full z-50 mt-1.5 w-56 rounded-panel border border-strong bg-elevated p-1 shadow-popover"
                >
                  <button
                    type="button"
                    role="menuitem"
                    disabled={busy}
                    onClick={() => {
                      setYukleMenuAcik(false)
                      void uploadActive()
                    }}
                    className="flex w-full items-center gap-2 rounded-control px-2.5 py-2 text-left text-[12px] text-ink-secondary transition-colors hover:enabled:bg-hover hover:enabled:text-ink disabled:opacity-45"
                  >
                    <ArrowUp className="h-3.5 w-3.5 text-ink-muted" />
                    <span className="flex-1">{t('USB ile Yükle')}</span>
                    <Kbd>Ctrl U</Kbd>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setYukleMenuAcik(false)
                      onOpenOta()
                    }}
                    className="flex w-full items-center gap-2 rounded-control px-2.5 py-2 text-left text-[12px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
                  >
                    <Wifi className="h-3.5 w-3.5 text-accent-text" />
                    <span className="flex-1">{t('OTA ile Yükle (Kablosuz)')}</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Örnekler menüsü */}
        <div ref={ornekMenuRef} data-tur="ornekler" className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setOrnekMenuAcik((a) => !a)
              setDahaFazlaAcik(false)
            }}
            aria-expanded={ornekMenuAcik}
            aria-haspopup="menu"
            title={t('Kurulu kütüphane/kart örneklerini aç')}
            aria-label={t('Örnekler')}
            className={cn(
              'inline-flex h-[30px] min-w-[30px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[7px] px-2 text-[12px] font-medium transition-colors duration-150',
              ornekMenuAcik ? 'secili-dugme' : 'text-ink-secondary hover:bg-hover hover:text-ink'
            )}
          >
            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden min-[1280px]:inline">{t('Örnekler')}</span>
          </button>
          <AnimatePresence>{ornekMenuAcik && <ExamplesMenu onClose={() => setOrnekMenuAcik(false)} />}</AnimatePresence>
        </div>

        <AracMenusu />

        {/* Çoklu proje seçici */}
        {state.sketch.workspaceSketches.length > 1 && (
          <select
            value={state.sketch.activeSketchPath || state.sketch.info?.folderPath || ''}
            onChange={(e) => setActiveSketch(e.target.value)}
            aria-label={t('Derlenecek proje')}
            title={t('Derle ve Yükle düğmeleri bu projeye uygulanır')}
            className="h-[30px] min-w-[70px] max-w-[130px] shrink rounded-[7px] border border-hairline bg-surface px-2 text-[12px] text-ink outline-none focus:border-accent-text min-[1280px]:max-w-[160px]"
          >
            {state.sketch.workspaceSketches.map((sk) => (
              <option key={sk.folderPath} value={sk.folderPath}>
                {sk.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="min-w-0 flex-1" />

      {/* Orta bölge: Birleşik Donanım Hedef Kapsülü */}
      <div
        role="group"
        aria-label={t('Hedef kart ve port')}
        className="hidden h-[32px] min-w-0 shrink items-center gap-0.5 rounded-[8px] border border-hairline bg-surface px-1 md:flex"
      >
        <div data-tur="kart" className="flex w-[260px] min-w-[124px] shrink items-center gap-0.5">
          <BoardPicker boards={kartlar} value={selectedFqbn} disabled={busy || !status?.found} onChange={selectFqbn} />
          {!basit && <KartAyarlari />}
        </div>

        <span role="separator" aria-orientation="vertical" className="mx-0.5 h-4 w-px shrink-0 bg-hairline" />

        <div data-tur="port" className="flex w-[230px] min-w-[116px] shrink items-center gap-0.5">
          <span
            className={cn(
              'ml-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
              ports.some((p) => p.address === selectedPort) && kartTakili ? 'bg-status-ok' : kartTakili ? 'bg-accent-text' : 'bg-ink-muted/40'
            )}
            aria-hidden="true"
          />
          <div className="relative flex min-w-0 flex-1 items-center">
            <select
              disabled={busy || !status?.found}
              value={selectedPort ?? ''}
              onChange={(e) => selectPort(e.target.value || null)}
              aria-label={t('Port seçici')}
              title={t('Port seçici (3 saniyede bir otomatik yenilenir)')}
              className="cloud-bare-select cloud-port-select h-[28px] w-full min-w-0 cursor-pointer overflow-hidden text-ellipsis whitespace-nowrap rounded-[5px] bg-transparent pl-1 pr-6 text-[12px] leading-[28px] text-ink outline-none transition-colors hover:enabled:bg-hover disabled:cursor-not-allowed disabled:text-ink-muted"
            >
              <option value="">{kartTakili ? t('Port seçin') : t('Kart takılı değil')}</option>
              {selectedPort && !ports.some((p) => p.address === selectedPort) && (
                <option value={selectedPort}>{t('{port} takılı değil', { port: selectedPort })}</option>
              )}
              {(
                [
                  [t('Kartınız'), ports.filter((p) => portTuru(p) === 'kart')],
                  [t('Diğer portlar'), ports.filter((p) => portTuru(p) !== 'kart')]
                ] as const
              ).map(
                ([baslik, grup]) =>
                  grup.length > 0 && (
                    <optgroup key={baslik} label={baslik}>
                      {grup.map((p) => (
                        <option key={p.address} value={p.address}>
                          {p.address} · {t(portAciklamasi(p))}
                        </option>
                      ))}
                    </optgroup>
                  )
              )}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-1 h-3.5 w-3.5 text-ink-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          {!basit && (
          <>
          <button
            type="button"
            onClick={() => void refreshPorts()}
            disabled={busy || !status?.found}
            title={t('Port listesini şimdi yenile')}
            aria-label={t('Port listesini şimdi yenile')}
            className="hidden h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[5px] text-ink-muted transition-colors hover:enabled:bg-hover hover:enabled:text-ink disabled:cursor-not-allowed disabled:opacity-40 min-[1440px]:flex"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('cloudide:kart-tani'))}
            disabled={busy || !status?.found}
            title={t('Kartı tanı (bootloader imzası)')}
            aria-label={t('Kartı tanı')}
            className="hidden h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[5px] text-ink-muted transition-colors hover:enabled:bg-hover hover:enabled:text-ink disabled:cursor-not-allowed disabled:opacity-40 min-[1440px]:flex"
          >
            <Usb className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
          </>
          )}
        </div>

        {/* Baud basit modda gizlidir; Seri Monitör'ün araç çubuğundan da seçilir */}
        {!basit && (
        <>
        <span role="separator" aria-orientation="vertical" className="mx-0.5 hidden h-4 w-px shrink-0 bg-hairline min-[1180px]:block" />

        <div className="relative hidden shrink-0 items-center min-[1180px]:flex">
          <select
            disabled={busy}
            value={selectedBaud}
            onChange={(e) => selectBaud(Number(e.target.value) as BaudRate)}
            aria-label={t('Baud hızı')}
            title={t('Baud hızı')}
            className="cloud-bare-select cloud-baud-select h-[28px] w-[78px] cursor-pointer whitespace-nowrap rounded-[5px] bg-transparent pl-2 pr-6 font-mono text-[11.5px] leading-[28px] tabular-nums text-ink-secondary outline-none transition-colors hover:enabled:bg-hover disabled:cursor-not-allowed disabled:opacity-45"
          >
            {BAUD_RATES.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-1 h-3.5 w-3.5 text-ink-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </div>
        </>
        )}
      </div>

      <div className="min-w-0 flex-1" />

      {/* Sağ bölge: Yardımcı araçlar, Cloud AI ve ayarlar */}
      <div className="flex shrink-0 items-center justify-end gap-1 min-[1200px]:gap-1.5">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          title={t('Komut Paleti (Ctrl+K)')}
          aria-label={t('Komut Paleti')}
          className="hidden h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] text-ink-muted transition-colors duration-150 hover:bg-hover hover:text-ink min-[1080px]:flex"
        >
          <Search className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>

      {onToggleKartSimulasyonu && (
        <button
          type="button"
          onClick={onToggleKartSimulasyonu}
          title={t('Kart simülasyonunu aç/kapat')}
          aria-label={t('Kart simülasyonu')}
          aria-pressed={Boolean(kartSimulasyonuActive)}
          className={cn(
            'inline-flex h-[30px] min-w-[30px] shrink-0 items-center justify-center gap-1.5 rounded-[7px] border px-2 text-[12px] font-medium transition-colors duration-150',
            kartSimulasyonuActive
              ? 'secili-dugme'
              : 'border-transparent text-ink-secondary hover:bg-hover hover:text-ink'
          )}
        >
          <CircuitBoard className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span className="hidden whitespace-nowrap min-[1560px]:inline">{t('Kart')}</span>
        </button>
      )}

      <button
        type="button"
        onClick={onToggleSerialMonitor}
        title={t("Seri Monitör'ü aç/kapat (Ctrl+Shift+M)")}
        aria-label={t('Seri Monitör')}
        aria-pressed={serialMonitorActive}
        className={cn(
          'inline-flex h-[30px] min-w-[30px] shrink-0 items-center justify-center gap-1.5 rounded-[7px] border px-2 text-[12px] font-medium transition-colors duration-150',
          serialMonitorActive
            ? 'secili-dugme'
            : 'border-transparent text-ink-secondary hover:bg-hover hover:text-ink'
        )}
      >
        <TerminalSquare className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        <span className="hidden whitespace-nowrap min-[1560px]:inline">{t('Seri Monitör')}</span>
      </button>

      <CloudAiDugmesi aktif={dretAiActive} onClick={onToggleDretAi} />

      <GuncellemeDugmesi />

      {/* İkincil eylemler taşma menüsü (üst çubuktaki görsel gürültüyü azaltır) */}
      <div ref={dahaFazlaRef} className="relative shrink-0">
        <button
          ref={moreBtnRef}
          type="button"
          onClick={() => {
            setDahaFazlaAcik((a) => !a)
            setOrnekMenuAcik(false)
          }}
          aria-expanded={dahaFazlaAcik}
          aria-haspopup="menu"
          title={t('Diğer işlemler')}
          aria-label={t('Diğer işlemler')}
          className={cn(
            'flex h-[30px] w-[30px] items-center justify-center rounded-[7px] transition-colors duration-150',
            dahaFazlaAcik ? 'secili-dugme' : 'text-ink-muted hover:bg-hover hover:text-ink'
          )}
        >
          <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>

        <AnimatePresence>
          {dahaFazlaAcik && (
            <motion.div
              role="menu"
              aria-label={t('Diğer işlemler')}
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-0 top-full z-50 mt-2 w-60 origin-top-right overflow-hidden rounded-[10px] border border-strong bg-elevated p-1 shadow-popover"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setDahaFazlaAcik(false)
                  onOpenCommandPalette()
                }}
                className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-[12px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink min-[1080px]:hidden"
              >
                <Search className="h-3.5 w-3.5 text-ink-muted" />
                <span className="flex-1">{t('Komut Paleti')}</span>
                <Kbd>Ctrl K</Kbd>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setDahaFazlaAcik(false)
                  onToggleTheme()
                }}
                className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-[12px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
              >
                {isLight ? <Moon className="h-3.5 w-3.5 text-ink-muted" /> : <Sun className="h-3.5 w-3.5 text-ink-muted" />}
                <span>{isLight ? t('Koyu temaya geç') : t('Açık temaya geç')}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setDahaFazlaAcik(false)
                  void openInNewWindow()
                }}
                className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-[12px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
              >
                <AppWindow className="h-3.5 w-3.5 text-ink-muted" />
                <span className="flex-1">{t('Yeni Pencere')}</span>
                <Kbd>Ctrl ⇧ N</Kbd>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={aiModunuAc}
                className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-[12px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
              >
                <Compass className="h-3.5 w-3.5 text-accent-text" />
                <span className="flex-1">{t('AI ile Geliştir')}</span>
                <span className="text-[11px] text-ink-muted">{t('Önizleme')}</span>
              </button>

              {onOpenDeveloperMessage && (
                <>
                  <div className="my-1 border-t border-hairline" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDahaFazlaAcik(false)
                      onOpenDeveloperMessage()
                    }}
                    className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-[12px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
                  >
                    <MessageSquareText className="h-3.5 w-3.5 text-ink-muted" />
                    <span>{t('Geliştirici & Sürüm Notu')}</span>
                  </button>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <button
        type="button"
        onClick={() => yardimAc()}
        data-tur="yardim"
        title={t('Yardım ve rehber (F1)')}
        aria-label={t('Yardım ve rehber')}
        className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] text-ink-muted transition-colors duration-150 hover:bg-hover hover:text-ink"
      >
        <CircleHelp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onOpenSettings}
        title={t('Uygulama Ayarları')}
        aria-label={t('Uygulama Ayarları')}
        className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] text-ink-muted transition-colors duration-150 hover:bg-hover hover:text-ink"
      >
        <Settings className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
      </div>
    </header>
  )
}

export default TopBar
