import type { ReactElement, RefObject } from 'react'
import { Check } from 'lucide-react'
import cloudIcon from '../../assets/icon.png'
import { useT } from '../../i18n'

export type AiYazimOverlayDurum = 'bosta' | 'yaziyor' | 'tamam'

interface AiYazimOverlayProps {
  durum: AiYazimOverlayDurum
  toplamDegisen: number
  hudGoster: boolean
  onAtla: () => void
  viewportRef: RefObject<HTMLDivElement>
  beamRef: RefObject<HTMLDivElement>
  caretRef: RefObject<HTMLDivElement>
  progressFillRef: RefObject<HTMLDivElement>
  sayacRef: RefObject<HTMLSpanElement>
}

/**
 * Editör üzerinde GPU hızlandırmalı optik tarama ışını, imleç ucu,
 * üst ilerleme şeridi ve canlı yazım HUD kapsülünü gösterir.
 */
function AiYazimOverlay({
  durum,
  toplamDegisen,
  hudGoster,
  onAtla,
  viewportRef,
  beamRef,
  caretRef,
  progressFillRef,
  sayacRef
}: AiYazimOverlayProps): ReactElement | null {
  const t = useT()
  if (durum === 'bosta') return null

  return (
    <>
      {durum === 'yaziyor' && (
        <>
          <div className="ai-stream-progress-track" aria-hidden="true">
            <div ref={progressFillRef} className="ai-stream-progress-fill" />
          </div>
          <div className="ai-stream-edge-sheen" aria-hidden="true" />
          <div
            ref={viewportRef}
            className="pointer-events-none absolute bottom-0 top-0 z-20 overflow-hidden"
            aria-hidden="true"
          >
            <div ref={beamRef} className="ai-scan-beam" />
            <div ref={caretRef} className="ai-scan-caret" />
          </div>
        </>
      )}

      {/* Yazım kartı, ardından gelen onay kartıyla aynı yerde ve aynı düzende: yalnızca içerik değişir */}
      {hudGoster && (
        <div
          data-durum={durum}
          role="status"
          aria-live="polite"
          className="ai-stream-hud absolute right-6 top-3 z-30 flex select-none items-center gap-3 rounded-panel px-3 py-1.5"
        >
          {durum === 'yaziyor' ? (
            <>
              <div className="flex items-center gap-2 border-r border-hairline pr-2.5">
                <span className="flex h-5 w-5 items-center justify-center p-0.5">
                  <img src={cloudIcon} alt="" className="h-full w-full object-contain" />
                </span>
                <div className="flex min-w-[96px] flex-col">
                  <span className="text-[11.5px] font-semibold">{t('Cloud AI yazıyor')}</span>
                  <span ref={sayacRef} className="ai-stream-hud-muted text-[11px] tabular-nums">
                    0 / {toplamDegisen} {t('satır')}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onAtla}
                title={t('Yazım animasyonunu atla (Esc)')}
                className="flex items-center gap-1.5 rounded-control border border-strong bg-surface px-2 py-1 text-[11.5px] font-medium text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
              >
                <span>{t('Atla')}</span>
                <kbd className="rounded-[3px] border border-hairline bg-inset px-1 font-mono text-[9px] text-ink-muted">Esc</kbd>
              </button>
            </>
          ) : (
            <>
              <span className="flex h-4 w-4 shrink-0 items-center justify-center text-status-ok">
                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
              <span className="text-[11.5px] font-medium">
                {toplamDegisen > 0 ? t('{n} satır güncellendi', { n: toplamDegisen }) : t('Kod güncellendi')}
              </span>
            </>
          )}
        </div>
      )}
    </>
  )
}

export default AiYazimOverlay
