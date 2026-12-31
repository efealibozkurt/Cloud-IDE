import { useEffect, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { Cpu, Files, GraduationCap, History, Library, NotebookText, PanelLeftClose, type LucideIcon } from 'lucide-react'
import FileTree from '../sketch/FileTree'
import BoardManager from '../boards/BoardManager'
import LibraryManager from '../libraries/LibraryManager'
import HistoryPanel from '../history/HistoryPanel'
import NotlarPanel from '../notes/NotlarPanel'
import DerslerPanel from '../lessons/DerslerPanel'
import { useAppState } from '../../state/AppStateContext'
import { useKutuphaneGuncellemeleri } from '../../hooks/useKutuphaneGuncellemeleri'
import { YardimDugmesi } from '../common/YardimDugmesi'
import type { YardimKonuId } from '../help/yardimKonulari'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'

export type SidebarTab = 'dosyalar' | 'dersler' | 'notlar' | 'gecmis' | 'kartlar' | 'kutuphaneler'

interface SidebarProps {
  activeTab: SidebarTab
  onTabChange: (tab: SidebarTab) => void
  forceOpenSignal?: number
}

const YARDIM_KONUSU: Record<SidebarTab, YardimKonuId> = {
  dosyalar: 'projeler',
  dersler: 'baslangic',
  notlar: 'notlar',
  gecmis: 'gecmis',
  kartlar: 'kartlar',
  kutuphaneler: 'kartlar'
}

const ACIK_ANAHTARI = 'cloud_ide_sidebar_open'

const TABS: { id: SidebarTab; baslik: string; ipucu: string; Ikon: LucideIcon }[] = [
  { id: 'dosyalar', baslik: 'Dosyalar', ipucu: 'Dosyalar ve projeler', Ikon: Files },
  { id: 'dersler', baslik: 'Hazır dersler', ipucu: 'Hazır dersler', Ikon: GraduationCap },
  { id: 'notlar', baslik: 'Proje notları', ipucu: 'Proje notları', Ikon: NotebookText },
  { id: 'gecmis', baslik: 'Sürüm geçmişi', ipucu: 'Sürüm geçmişi', Ikon: History },
  { id: 'kartlar', baslik: 'Kart yöneticisi', ipucu: 'Kart yöneticisi', Ikon: Cpu },
  { id: 'kutuphaneler', baslik: 'Kütüphane yöneticisi', ipucu: 'Kütüphane yöneticisi', Ikon: Library }
]

/**
 * Sol taraf: Activity rail (`lucide-react` + `motion` `layoutId` göstergesi) +
 * seçili panel. Açık bölümün ikonuna tekrar tıklamak paneli kapatır.
 */
function Sidebar({ activeTab: istenen, onTabChange, forceOpenSignal }: SidebarProps): ReactElement {
  const [acik, setAcik] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) return false
    try {
      return localStorage.getItem(ACIK_ANAHTARI) !== 'false'
    } catch {
      return true
    }
  })

  useEffect(() => {
    const boyutIzle = (): void => {
      if (window.innerWidth < 768) setAcik(false)
    }
    window.addEventListener('resize', boyutIzle)
    return () => window.removeEventListener('resize', boyutIzle)
  }, [])

  useEffect(() => {
    if (forceOpenSignal && forceOpenSignal > 0) setAcik(true)
  }, [forceOpenSignal])

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) return
    try {
      localStorage.setItem(ACIK_ANAHTARI, String(acik))
    } catch {
      // depolama kullanılamıyorsa tercih yalnızca bu oturumda geçerli olur
    }
  }, [acik])

  const t = useT()
  const { state } = useAppState()
  const { guncellemeler } = useKutuphaneGuncellemeleri(Boolean(state.arduinoCli.status?.found))
  const rozetSayisi: Partial<Record<SidebarTab, number>> = { kutuphaneler: guncellemeler.length }

  const aktif = TABS.find((tab) => tab.id === istenen) ?? TABS[0]
  const activeTab = aktif.id

  const sekmeTiklandi = (id: SidebarTab): void => {
    if (id === activeTab) {
      setAcik((a) => !a)
    } else {
      onTabChange(id)
      setAcik(true)
    }
  }

  return (
    <aside className="relative flex shrink-0 border-r border-hairline bg-surface">
      <nav
        aria-label={t('Yan çubuk')}
        data-tur="yancubuk"
        className="flex w-12 shrink-0 flex-col items-center gap-1 border-r border-hairline bg-chrome py-2"
      >
        {TABS.map((tab) => {
          const secili = tab.id === activeTab && acik
          const { Ikon } = tab
          return (
            <div key={tab.id} className="group relative">
              <button
                type="button"
                onClick={() => sekmeTiklandi(tab.id)}
                aria-label={t(tab.ipucu)}
                aria-pressed={secili}
                className={cn(
                  'relative flex h-9 w-9 items-center justify-center rounded-control transition-[color,background-color] duration-150',
                  secili ? 'secili-satir' : 'text-ink-muted hover:bg-hover hover:text-ink'
                )}
              >
                {secili && (
                  <motion.span
                    layoutId="sidebar-active-rail"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute -left-[6px] top-1.5 bottom-1.5 w-[2px] rounded-full bg-accent"
                  />
                )}
                <Ikon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                {(rozetSayisi[tab.id] ?? 0) > 0 && (
                  <span
                    className="absolute right-0.5 top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-accent px-1 font-mono text-[9px] font-semibold leading-none tabular-nums text-white"
                    aria-label={t('{n} güncelleme var', { n: rozetSayisi[tab.id] ?? 0 })}
                  >
                    {rozetSayisi[tab.id]}
                  </span>
                )}
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute left-full top-1/2 z-50 ml-2.5 -translate-y-1/2 whitespace-nowrap rounded-control border border-strong bg-elevated px-2 py-1 text-[11.5px] font-medium text-ink opacity-0 shadow-popover transition-opacity delay-200 duration-150 group-hover:opacity-100"
              >
                {t(tab.ipucu)}
              </span>
            </div>
          )
        })}
      </nav>

      {acik && (
        <div className="flex w-[240px] flex-col border-r border-hairline bg-surface max-md:absolute max-md:inset-y-0 max-md:left-12 max-md:z-30 max-md:shadow-popover md:w-[228px] md:border-r-0 min-[1100px]:w-[280px]">
          <div className="flex h-9 shrink-0 items-center justify-between border-b border-hairline px-3">
            <h2 className="truncate text-[12.5px] font-semibold tracking-[-0.01em] text-ink">{t(aktif.baslik)}</h2>
            <span className="flex items-center gap-0.5">
              <YardimDugmesi konu={YARDIM_KONUSU[activeTab]} />
              <button
                type="button"
                onClick={() => setAcik(false)}
                aria-label={t('Paneli daralt')}
                title={t('Paneli daralt')}
                className="flex h-6 w-6 items-center justify-center rounded-control text-ink-muted transition-[color,background-color] duration-150 hover:bg-hover hover:text-ink"
              >
                <PanelLeftClose className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {activeTab === 'dosyalar' && <FileTree />}
            {activeTab === 'dersler' && <DerslerPanel />}
            {activeTab === 'notlar' && <NotlarPanel />}
            {activeTab === 'gecmis' && <HistoryPanel />}
            {activeTab === 'kartlar' && <BoardManager />}
            {activeTab === 'kutuphaneler' && <LibraryManager />}
          </div>
        </div>
      )}
    </aside>
  )
}

export default Sidebar
