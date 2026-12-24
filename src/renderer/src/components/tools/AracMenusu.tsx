import { useEffect, useRef, useState, type ReactElement } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Wrench } from 'lucide-react'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'
import { ARACLAR, araciCalistir } from './araclar'

/** Arduino IDE'deki "Araçlar" menüsünün karşılığı */
function AracMenusu(): ReactElement {
  const t = useT()
  const [acik, setAcik] = useState(false)
  const kapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!acik) return
    const disari = (e: MouseEvent): void => {
      if (kapRef.current && !kapRef.current.contains(e.target as Node)) setAcik(false)
    }
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setAcik(false)
    }
    window.addEventListener('mousedown', disari)
    window.addEventListener('keydown', tus)
    return () => {
      window.removeEventListener('mousedown', disari)
      window.removeEventListener('keydown', tus)
    }
  }, [acik])

  return (
    <div ref={kapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        aria-expanded={acik}
        aria-haspopup="menu"
        title={t('Araçlar')}
        aria-label={t('Araçlar')}
        className={cn(
          'inline-flex h-[30px] min-w-[30px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[7px] px-2 text-[12px] font-medium transition-colors duration-150',
          acik ? 'bg-accent-soft text-accent-text' : 'text-ink-secondary hover:bg-hover hover:text-ink'
        )}
      >
        <Wrench className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        <span className="hidden min-[1320px]:inline">{t('Araçlar')}</span>
      </button>
      <AnimatePresence>
        {acik && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute left-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-[10px] border border-strong bg-elevated p-1 shadow-popover"
          >
            {ARACLAR.map((a) => (
              <button
                key={a.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setAcik(false)
                  araciCalistir(a.id)
                }}
                className="flex w-full items-center gap-2 rounded-control px-2.5 py-2 text-left text-[12px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
              >
                <a.ikon className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                <span className="flex-1">{t(a.ad)}</span>
                {a.kisayol && <span className="font-mono text-[10.5px] text-ink-muted">{a.kisayol}</span>}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default AracMenusu
