import { useEffect, useRef, useState, type ReactElement } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, CheckCircle2, Cloud, Cpu, Loader2, Usb, XCircle, Circle, Search, GraduationCap } from 'lucide-react'
import { useBasitMod } from '../../hooks/useBasitMod'
import type { BuildSizeItem } from '@shared/types'
import { surumAdiBul } from '@shared/surumAdlari'
import { tumKartlariDuzlestir, useAppState } from '../../state/AppStateContext'
import { useSerialStatus } from '../../state/SerialContext'
import { usePinSorunlari } from '../../hooks/usePinSorunlari'
import { useT } from '../../i18n'
import SurumYumurtasi from '../common/SurumYumurtasi'
import type { BottomPanelTab } from './BottomPanel'
import { cn } from '../../utils/cn'

interface StatusBarProps {
  appVersion: string
  onOpenBottomTab: (tab: BottomPanelTab) => void
  onToggleSerial: () => void
  onOpenCommandPalette: () => void
  onOpenSettings: () => void
}

function bayt(n: number): string {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${(n / 1024).toFixed(n >= 10240 ? 0 : 1)} KB`
}

function MiniBar({ ad, oge }: { ad: string; oge: BuildSizeItem }): ReactElement {
  const oran = Math.min(100, (oge.kullanilan / oge.azami) * 100)
  const renk = oran >= 95 ? 'bg-status-err' : oran >= 85 ? 'bg-status-warn' : 'bg-accent'
  return (
    <span
      className="hidden items-center gap-1.5 font-mono text-[11px] tabular-nums text-ink-muted min-[1120px]:inline-flex"
      title={`${ad}: ${oge.kullanilan.toLocaleString('tr-TR')} / ${oge.azami.toLocaleString('tr-TR')} bayt`}
    >
      <span>{ad}</span>
      <span className="h-1 w-10 overflow-hidden rounded-full bg-hover">
        <span className={cn('block h-full transition-[width] duration-300', renk)} style={{ width: `${oran}%` }} />
      </span>
      <span className="text-ink-secondary">
        %{Math.round(oran)} <span className="text-ink-muted">({bayt(oge.kullanilan)})</span>
      </span>
    </span>
  )
}

/**
 * Zed IDE çizgisinde 24px alt durum çubuğu.
 * Üst çubuktaki çift BETA rozetini, hata/uyarı sayacını ve bellek özetini tek sakin şeritte toplar.
 */
function StatusBar({ appVersion, onOpenBottomTab, onToggleSerial, onOpenCommandPalette, onOpenSettings }: StatusBarProps): ReactElement {
  const t = useT()
  const basit = useBasitMod()
  const { state } = useAppState()
  const pinSonuc = usePinSorunlari()
  const [yumurtaAcik, setYumurtaAcik] = useState(false)
  const [eggTikSayisi, setEggTikSayisi] = useState(0)
  const eggTimerRef = useRef<number | null>(null)
  const EGG_EK_TIK = 5
  const EGG_TOPLAM_TIK = EGG_EK_TIK + 1

  useEffect(() => {
    return () => {
      if (eggTimerRef.current !== null) window.clearTimeout(eggTimerRef.current)
    }
  }, [])

  const rozeteTiklandi = (): void => {
    if (eggTimerRef.current !== null) window.clearTimeout(eggTimerRef.current)
    const yeni = eggTikSayisi + 1
    if (yeni >= EGG_TOPLAM_TIK) {
      setEggTikSayisi(0)
      setYumurtaAcik(true)
      return
    }
    setEggTikSayisi(yeni)
    eggTimerRef.current = window.setTimeout(() => {
      setEggTikSayisi(0)
    }, 3500)
  }
  const eggKalan = eggTikSayisi > 0 ? EGG_TOPLAM_TIK - eggTikSayisi : 0

  const hataSayisi = state.build.errors.filter((h) => h.tur === 'error').length
  const uyariSayisi = state.build.errors.filter((h) => h.tur === 'warning').length
  const pinSorun = pinSonuc.sorunlar.length
  const seciliKart = tumKartlariDuzlestir(state.arduinoCli.platforms).find((b) => b.fqbn === state.arduinoCli.selectedFqbn)
  const { status: serialDurum } = useSerialStatus()
  const op = state.build.currentOperation

  return (
    <>
      <footer className="flex h-6 shrink-0 items-center justify-between gap-3 border-t border-hairline bg-chrome px-2.5 text-[11px] text-ink-muted select-none">
        <div className="flex min-w-0 items-center gap-3">
          {/* Derleme / Sorunlar özeti */}
          {op ? (
            <span className="inline-flex items-center gap-1.5 text-accent-text">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              <span>{op === 'compile' ? t('Derleniyor...') : t('Yükleniyor...')}</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onOpenBottomTab('problems')}
              title={t('Sorunlar sekmesini aç')}
              className="inline-flex items-center gap-2 rounded-[4px] px-1 py-0.5 tabular-nums transition-colors hover:bg-hover hover:text-ink"
            >
              <span className={cn('inline-flex items-center gap-1', hataSayisi > 0 && 'text-status-err')}>
                <XCircle className="h-3 w-3" aria-hidden="true" />
                {hataSayisi}
              </span>
              <span className={cn('inline-flex items-center gap-1', uyariSayisi > 0 && 'text-status-warn')}>
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                {uyariSayisi}
              </span>
            </button>
          )}

          {/* Pin denetimi durumu */}
          {state.sketch.info && (
            <button
              type="button"
              onClick={() => onOpenBottomTab('pinler')}
              title={t('Pin denetimini aç')}
              className="hidden items-center gap-1 rounded-[4px] px-1 py-0.5 transition-colors hover:bg-hover hover:text-ink min-[700px]:inline-flex"
            >
              {pinSorun > 0 ? (
                <AlertTriangle className="h-3 w-3 text-status-warn" aria-hidden="true" />
              ) : !seciliKart ? (
                <Circle className="h-3 w-3 text-ink-muted" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-3 w-3 text-status-ok" aria-hidden="true" />
              )}
              <span className="tabular-nums">
                {pinSorun > 0 ? t('{n} bulgu', { n: pinSorun }) : seciliKart ? t('Pinler uygun') : t('Kart seçilmedi')}
              </span>
            </button>
          )}

          {/* Seçili kart */}
          {seciliKart && (
            <span className="hidden min-w-0 items-center gap-1 truncate min-[860px]:inline-flex" title={seciliKart.fqbn}>
              <Cpu className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{seciliKart.name}</span>
            </span>
          )}

          {/* Seri bağlantı özeti */}
          <button
            type="button"
            onClick={onToggleSerial}
            className="hidden items-center gap-1 rounded-[4px] px-1 py-0.5 transition-colors hover:bg-hover hover:text-ink min-[960px]:inline-flex"
            title={t("Seri Monitör'ü aç/kapat (Ctrl+Shift+M)")}
          >
            <Usb className={cn('h-3 w-3', serialDurum.open && 'text-status-ok')} aria-hidden="true" />
            <span className="font-mono text-[11px] tabular-nums">
              {serialDurum.open ? `${serialDurum.port ?? ''} @ ${serialDurum.baud ?? ''}` : state.arduinoCli.selectedPort ?? t('Port yok')}
            </span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {state.build.boyut?.flash && <MiniBar ad="Flash" oge={state.build.boyut.flash} />}
          {state.build.boyut?.ram && <MiniBar ad="RAM" oge={state.build.boyut.ram} />}

          {basit && (
            <button
              type="button"
              onClick={onOpenSettings}
              title={t('Basit mod açık; Ayarlar’dan Gelişmiş moda geçilebilir')}
              className="inline-flex items-center gap-1 rounded-[4px] px-1 py-0.5 transition-colors hover:bg-hover hover:text-ink"
            >
              <GraduationCap className="h-3 w-3" aria-hidden="true" />
              <span className="whitespace-nowrap">{t('Basit mod')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="hidden items-center gap-1 rounded-[4px] px-1 py-0.5 font-mono text-[11px] transition-colors hover:bg-hover hover:text-ink min-[640px]:inline-flex"
            title={t('Komut Paleti (Ctrl+K)')}
          >
            <Search className="h-3 w-3" aria-hidden="true" />
            <span>Ctrl+K</span>
          </button>

          <div className="relative">
            <AnimatePresence>
              {eggKalan > 0 && (
                <motion.div
                  role="status"
                  aria-live="polite"
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.96 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute bottom-full right-0 z-40 mb-2 flex items-center gap-2 whitespace-nowrap rounded-panel border border-strong bg-elevated px-2.5 py-1.5 text-[11.5px] font-medium text-ink shadow-popover"
                >
                  <Cloud className="h-3.5 w-3.5 shrink-0 text-accent-text" strokeWidth={1.9} aria-hidden="true" />
                  <span className="tabular-nums">{t('{n} kere daha tıklayın', { n: eggKalan })}</span>
                  <span className="flex items-center gap-1 pl-0.5" aria-hidden="true">
                    {Array.from({ length: EGG_TOPLAM_TIK }).map((_, i) => (
                      <span
                        key={i}
                        className={cn(
                          'h-1.5 w-1.5 rounded-full transition-colors duration-150',
                          i < eggTikSayisi ? 'bg-accent-text' : 'bg-hairline'
                        )}
                      />
                    ))}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={rozeteTiklandi}
              title={t('Sürüm bilgisi')}
              className="inline-flex items-center gap-1 rounded-[4px] px-1 py-0.5 font-mono text-[11px] tabular-nums transition-[background-color,color,transform] duration-100 hover:bg-hover hover:text-ink active:scale-95"
            >
              <span>v{appVersion}</span>
              <span className="hidden text-accent-text min-[520px]:inline">{surumAdiBul(appVersion).ad}</span>
            </button>
          </div>
        </div>
      </footer>
      <AnimatePresence>
        {yumurtaAcik && <SurumYumurtasi surum={appVersion} onKapat={() => setYumurtaAcik(false)} />}
      </AnimatePresence>
    </>
  )
}

export default StatusBar
