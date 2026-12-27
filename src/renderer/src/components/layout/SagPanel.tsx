import { useEffect, useRef, useState, type ReactElement, type ReactNode, type MouseEvent as ReactMouseEvent } from 'react'
import { motion } from 'motion/react'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'

export type SagSekme = 'seri' | 'kart' | 'ai'

const GENISLIK_ANAHTARI = 'cloud_ide_seri_genislik'
const AI_GENISLIGI = 376
const MIN_GENISLIK = 310
const MAKS_GENISLIK = 900
const VARSAYILAN_GENISLIK = 420
const DIGERLERI_ICIN = 560

function kayitliGenislik(): number {
  try {
    const n = Number(localStorage.getItem(GENISLIK_ANAHTARI))
    return n >= MIN_GENISLIK && n <= MAKS_GENISLIK ? n : VARSAYILAN_GENISLIK
  } catch {
    return VARSAYILAN_GENISLIK
  }
}

interface Props {
  seri?: ReactNode | null
  kart?: ReactNode | null
  ai?: ReactNode | null
  aktif: SagSekme
  onSekme: (sekme: SagSekme) => void
}

/**
 * Editörün sağındaki alan. Seri monitör, kart simülasyonu ve Cloud AI aynı alanı paylaşır;
 * `motion` `layoutId` sekme çizgisi ve görünür hover/drag yeniden boyutlandırma kolu.
 */
function SagPanel({ seri, kart, ai, aktif, onSekme }: Props): ReactElement {
  const t = useT()
  const [genislik, setGenislik] = useState(kayitliGenislik)
  const [surukleniyor, setSurukleniyor] = useState(false)
  const surukleme = useRef<{ x: number; genislik: number } | null>(null)
  const ayarlanabilir = Boolean(seri || kart)
  const sekmeler: Array<{ id: SagSekme; etiket: string }> = []
  if (seri) sekmeler.push({ id: 'seri', etiket: t('Seri Monitör') })
  if (kart) sekmeler.push({ id: 'kart', etiket: t('Kart') })
  if (ai) sekmeler.push({ id: 'ai', etiket: 'Cloud AI' })

  useEffect(() => {
    const tasi = (e: MouseEvent): void => {
      const bas = surukleme.current
      if (!bas) return
      const ust = Math.max(MIN_GENISLIK, Math.min(MAKS_GENISLIK, window.innerWidth - DIGERLERI_ICIN))
      setGenislik(Math.min(ust, Math.max(MIN_GENISLIK, bas.genislik + bas.x - e.clientX)))
    }
    const birak = (): void => {
      if (!surukleme.current) return
      surukleme.current = null
      setSurukleniyor(false)
      document.body.style.cursor = ''
    }
    window.addEventListener('mousemove', tasi)
    window.addEventListener('mouseup', birak)
    return () => {
      window.removeEventListener('mousemove', tasi)
      window.removeEventListener('mouseup', birak)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(GENISLIK_ANAHTARI, String(genislik))
    } catch {
      // yalnızca bu oturumda geçerli olur
    }
  }, [genislik])

  const basla = (e: ReactMouseEvent): void => {
    e.preventDefault()
    surukleme.current = { x: e.clientX, genislik: e.currentTarget.parentElement?.offsetWidth ?? genislik }
    setSurukleniyor(true)
    document.body.style.cursor = 'col-resize'
  }

  return (
    <div
      className="relative flex shrink-0 flex-col border-l border-hairline bg-surface"
      style={
        ayarlanabilir
          ? { width: genislik, minWidth: MIN_GENISLIK, maxWidth: `max(${MIN_GENISLIK}px, calc(100vw - ${DIGERLERI_ICIN}px))` }
          : { width: `clamp(${MIN_GENISLIK}px, 34vw, ${AI_GENISLIGI}px)` }
      }
    >
      <div
        onMouseDown={basla}
        title={t('Genişliği sürükleyerek ayarlayın')}
        className={cn(
          'absolute bottom-0 -left-[3px] top-0 z-10 w-[5px] cursor-col-resize transition-colors duration-150 hover:bg-accent',
          !ayarlanabilir && 'hidden',
          surukleniyor && 'bg-accent'
        )}
      />
      {sekmeler.length > 1 && (
        <div role="tablist" aria-label={t('Sağ panel')} className="flex h-8 shrink-0 items-center border-b border-hairline bg-chrome px-1">
          {sekmeler.map((s) => {
            const secili = aktif === s.id
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={secili}
                onClick={() => onSekme(s.id)}
                className={cn(
                  'relative flex h-full items-center px-3 text-[11.5px] font-medium transition-colors duration-150',
                  secili ? 'text-ink' : 'text-ink-muted hover:text-ink-secondary'
                )}
              >
                {s.etiket}
                {secili && (
                  <motion.span
                    layoutId="right-panel-tab-indicator"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute bottom-0 left-1 right-1 h-[2px] rounded-full bg-accent"
                  />
                )}
              </button>
            )
          })}
        </div>
      )}
      {seri && <div className={cn('min-h-0 flex-1', aktif !== 'seri' && 'hidden')}>{seri}</div>}
      {kart && <div className={cn('min-h-0 flex-1', aktif !== 'kart' && 'hidden')}>{kart}</div>}
      {ai && <div className={cn('min-h-0 flex-1', aktif !== 'ai' && 'hidden')}>{ai}</div>}
    </div>
  )
}

export default SagPanel
