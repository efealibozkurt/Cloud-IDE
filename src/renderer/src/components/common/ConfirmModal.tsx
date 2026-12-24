import { useEffect, type ReactElement, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Tus } from './Tus'
import { useT } from '../../i18n'

interface ConfirmModalProps {
  baslik: string
  children: ReactNode
  onayMetni: string
  tehlikeli?: boolean
  onOnay: () => void
  onVazgec: () => void
}

/** Native window.confirm yerine uygulamanın temasına uyan onay penceresi. */
function ConfirmModal({ baslik, children, onayMetni, tehlikeli, onOnay, onVazgec }: ConfirmModalProps): ReactElement {
  const t = useT()
  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onVazgec()
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [onVazgec])

  return (
    <div
      className="cloud-modal-scrim fixed inset-0 z-[70] flex items-center justify-center px-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onVazgec()
      }}
    >
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-label={baslik}
        initial={{ opacity: 0, scale: 0.96, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-modal border border-strong bg-elevated p-5 shadow-modal"
      >
        <h3 className="text-[14px] font-semibold tracking-[-0.015em] text-ink [overflow-wrap:anywhere]">{baslik}</h3>
        <div className="mt-2 text-[12.5px] leading-relaxed text-ink-secondary [overflow-wrap:anywhere]">{children}</div>
        <div className="mt-5 flex justify-end gap-2">
          <Tus onClick={onVazgec}>{t('Vazgeç')}</Tus>
          <Tus
            tur={tehlikeli ? 'tehlike' : 'birincil'}
            className={tehlikeli ? 'border border-status-err bg-status-err-soft text-status-err hover:enabled:brightness-110' : undefined}
            onClick={onOnay}
            autoFocus
          >
            {onayMetni}
          </Tus>
        </div>
      </motion.div>
    </div>
  )
}

export default ConfirmModal
