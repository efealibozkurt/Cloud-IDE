import { useEffect, type ReactElement, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { X } from 'lucide-react'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'

/** Araçların ortak penceresi: karartılmış arka plan, başlık, Esc ile kapanma */
function AracPenceresi({
  baslik,
  onClose,
  genislik = 'max-w-lg',
  children
}: {
  baslik: string
  onClose: () => void
  genislik?: string
  children: ReactNode
}): ReactElement {
  const t = useT()

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [onClose])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.14 }}
      className="cloud-modal-scrim fixed inset-0 z-[70] flex items-center justify-center p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={baslik}
        className={cn('flex max-h-[82vh] w-full flex-col overflow-hidden rounded-modal border border-strong bg-surface shadow-modal', genislik)}
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-hairline bg-chrome px-4">
          <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{baslik}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Kapat')}
            className="flex h-6 w-6 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto p-4 text-[12px] text-ink-secondary">{children}</div>
      </div>
    </motion.div>
  )
}

export default AracPenceresi
