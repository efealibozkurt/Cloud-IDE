import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
  type MouseEvent as ReactMouseEvent
} from 'react'
import { motion } from 'motion/react'
import { Loader2, X } from 'lucide-react'
import type { BuildSizeItem } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import ProblemsPanel from '../build/ProblemsPanel'
import PinPanel from '../build/PinPanel'
import BaglantiKilavuzuPanel from '../build/BaglantiKilavuzuPanel'
import BellekHaritasiModal from '../build/BellekHaritasiModal'
import { YardimDugmesi } from '../common/YardimDugmesi'
import type { YardimKonuId } from '../help/yardimKonulari'
import { usePinSorunlari } from '../../hooks/usePinSorunlari'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'

export type BottomPanelTab = 'cikti' | 'seri' | 'pinler' | 'baglanti' | 'problems'

interface BottomPanelProps {
  activeTab: BottomPanelTab
  onTabChange: (tab: BottomPanelTab) => void
  onClose: () => void
  seri?: ReactNode
}

const YARDIM_KONUSU: Record<BottomPanelTab, YardimKonuId> = {
  cikti: 'derleme',
  seri: 'seri',
  pinler: 'pin',
  baglanti: 'pin',
  problems: 'derleme'
}

const MIN_HEIGHT = 120
const MAX_HEIGHT = 640
const DEFAULT_HEIGHT = 240

/**
 * Alt panel: Çıktı, Seri Monitör, Pin denetimi, Bağlantı Kılavuzu ve Sorunlar sekmeleri.
 * `motion` `layoutId` aktif sekme çizgisi ve görünür mavi hover/drag yeniden boyutlandırma tutamacı.
 */
function BottomPanel({ activeTab, onTabChange, onClose, seri }: BottomPanelProps): ReactElement {
  const t = useT()
  const { state } = useAppState()
  const [height, setHeight] = useState(DEFAULT_HEIGHT)
  const [surukleniyor, setSurukleniyor] = useState(false)
  const [bellekAcik, setBellekAcik] = useState(false)
  const isDragging = useRef(false)
  const dragStartY = useRef(0)
  const dragStartHeight = useRef(0)
  const ciktiRef = useRef<HTMLPreElement>(null)

  const pinSonuc = usePinSorunlari()
  const pinSorunlari = pinSonuc.sorunlar
  const hataSayisi = state.build.errors.filter((h) => h.tur === 'error').length + pinSorunlari.filter((p) => p.tur === 'error').length
  const uyariSayisi =
    state.build.errors.filter((h) => h.tur === 'warning').length +
    pinSorunlari.filter((p) => p.tur !== 'error').length +
    (state.build.denetim?.uyarilar.length ?? 0)

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging.current) return
    const delta = dragStartY.current - e.clientY
    const next = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, dragStartHeight.current + delta))
    setHeight(next)
  }, [])

  const handleMouseUp = useCallback(() => {
    if (!isDragging.current) return
    isDragging.current = false
    setSurukleniyor(false)
    document.body.style.cursor = ''
  }, [])

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [handleMouseMove, handleMouseUp])

  useEffect(() => {
    if (ciktiRef.current) ciktiRef.current.scrollTop = ciktiRef.current.scrollHeight
  }, [state.build.log])

  const startDrag = (e: ReactMouseEvent): void => {
    isDragging.current = true
    setSurukleniyor(true)
    dragStartY.current = e.clientY
    dragStartHeight.current = height
    document.body.style.cursor = 'row-resize'
  }

  const TABS: { id: BottomPanelTab; label: string; badge?: number; badgeErr?: boolean }[] = [
    { id: 'cikti', label: t('Çıktı') },
    ...(seri !== undefined ? [{ id: 'seri' as const, label: t('Seri Monitör') }] : []),
    { id: 'pinler', label: t('Pin denetimi'), badge: pinSorunlari.length || undefined },
    { id: 'baglanti', label: t('Bağlantı Kılavuzu') },
    {
      id: 'problems',
      label: t('Sorunlar'),
      badge: hataSayisi + uyariSayisi || undefined,
      badgeErr: hataSayisi > 0
    }
  ]

  return (
    <section
      style={{ height }}
      className="relative flex shrink-0 flex-col border-t border-hairline bg-surface"
    >
      <div
        onMouseDown={startDrag}
        title={t('Sürükleyerek boyutlandır')}
        className={cn(
          'absolute -top-[3px] left-0 right-0 z-10 h-[5px] cursor-row-resize transition-colors duration-150 hover:bg-accent',
          surukleniyor && 'bg-accent'
        )}
      />

      <nav className="flex h-8 shrink-0 items-center border-b border-hairline bg-chrome px-1">
        {TABS.map((tab) => {
          const aktif = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'relative flex h-full items-center gap-1.5 px-2.5 text-[11.5px] font-medium transition-colors duration-150',
                aktif ? 'text-ink' : 'text-ink-muted hover:text-ink-secondary'
              )}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-px font-mono text-[10px] leading-tight tabular-nums',
                    tab.badgeErr ? 'bg-status-err-soft text-status-err' : 'bg-hover text-ink-secondary'
                  )}
                >
                  {tab.badge}
                </span>
              )}
              {aktif && (
                <motion.span
                  layoutId="bottom-panel-tab-indicator"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute bottom-0 left-1 right-1 h-[2px] rounded-full bg-accent"
                />
              )}
            </button>
          )
        })}
        <div className="flex-1" />
        {state.build.boyut && (
          <button
            type="button"
            onClick={() => setBellekAcik(true)}
            title={t('Flash / RAM bellek haritasını ve kaynak incelemesini aç')}
            className="mr-3 hidden items-center gap-4 rounded-control px-1.5 py-0.5 transition-colors hover:bg-hover md:flex"
            aria-label={t('Bellek kullanımı')}
          >
            {state.build.boyut.flash && <BoyutCubugu ad="Flash" oge={state.build.boyut.flash} />}
            {state.build.boyut.ram && <BoyutCubugu ad="RAM" oge={state.build.boyut.ram} />}
          </button>
        )}
        <YardimDugmesi konu={YARDIM_KONUSU[activeTab]} />
        <button
          type="button"
          onClick={onClose}
          title={t('Alt paneli kapat')}
          aria-label={t('Alt paneli kapat')}
          className="ml-0.5 mr-1 flex h-6 w-6 items-center justify-center rounded-control text-ink-muted transition-[color,background-color] duration-150 hover:bg-hover hover:text-ink"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.85} />
        </button>
      </nav>

      <div className="min-h-0 flex-1 bg-surface">
        {activeTab === 'cikti' && (
          <pre
            ref={ciktiRef}
            className="h-full overflow-x-hidden overflow-y-auto whitespace-pre-wrap px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-ink-secondary [overflow-wrap:anywhere]"
          >
            {state.build.currentOperation && (
              <div className="mb-1.5 flex items-center gap-1.5 font-sans text-[12px] font-medium text-accent-text">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {state.build.currentOperation === 'compile' ? t('Derleniyor...') : t('Yükleniyor...')}
              </div>
            )}
            {state.build.log || t('Henüz bir derleme/yükleme yapılmadı. (Ctrl+R derle, Ctrl+U yükle)')}
          </pre>
        )}
        {activeTab === 'seri' && seri}
        {activeTab === 'pinler' && <PinPanel sonuc={pinSonuc} onOpenBaglanti={() => onTabChange('baglanti')} />}
        {activeTab === 'baglanti' && <BaglantiKilavuzuPanel />}
        {activeTab === 'problems' && <ProblemsPanel pinSorunlari={pinSorunlari} />}
      </div>
      {bellekAcik && <BellekHaritasiModal onClose={() => setBellekAcik(false)} />}
    </section>
  )
}

function bayt(n: number): string {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${(n / 1024).toFixed(n >= 10240 ? 0 : 1)} KB`
}

function BoyutCubugu({ ad, oge }: { ad: string; oge: BuildSizeItem }): ReactElement {
  const oran = Math.min(100, (oge.kullanilan / oge.azami) * 100)
  const renk = oran >= 95 ? 'bg-status-err' : oran >= 85 ? 'bg-status-warn' : 'bg-accent'
  return (
    <div
      className="flex items-center gap-2 text-[11px] text-ink-muted"
      title={`${ad}: ${oge.kullanilan.toLocaleString('tr-TR')} / ${oge.azami.toLocaleString('tr-TR')} bayt`}
    >
      <span>{ad}</span>
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-hairline">
        <span className={cn('block h-full rounded-full transition-[width] duration-200', renk)} style={{ width: `${oran}%` }} />
      </span>
      <span className="font-mono text-[10.5px] tabular-nums text-ink-secondary">
        %{Math.round(oran)} · {bayt(oge.kullanilan)}
      </span>
    </div>
  )
}

export default BottomPanel
