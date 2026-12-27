import { useEffect, useRef, useState, type ReactElement } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, PenLine, ShieldCheck, Zap } from 'lucide-react'
import type { AgentPermissionMode } from '@shared/types'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'

const IZIN_SECENEKLERI: Array<{ id: AgentPermissionMode; ad: string; aciklama: string; Ikon: typeof Zap }> = [
  { id: 'ask', ad: 'Onaylı', aciklama: 'Dosya yazmadan önce farkı gösterir ve onayınızı bekler', Ikon: ShieldCheck },
  { id: 'auto-edit', ad: 'Yarı otomatik', aciklama: 'Dosya yazar; silme, yeniden adlandırma ve kütüphane kurulumunu sorar', Ikon: PenLine },
  { id: 'full-auto', ad: 'Tam otomatik', aciklama: 'Dosya değişikliklerinde sormaz; karta yükleme ve OTA yine onayınızı ister', Ikon: Zap }
]

/** Asistanın dosyalara ne kadar sormadan dokunacağı; her seçenek ne yaptığını açıklar */
function IzinSecici({ deger, onDegistir }: { deger: AgentPermissionMode; onDegistir: (mod: AgentPermissionMode) => void }): ReactElement {
  const t = useT()
  const [acik, setAcik] = useState(false)
  const kapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!acik) return
    const disTik = (e: MouseEvent): void => {
      if (!kapRef.current?.contains(e.target as Node)) setAcik(false)
    }
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setAcik(false)
    }
    document.addEventListener('mousedown', disTik)
    document.addEventListener('keydown', tus)
    return () => {
      document.removeEventListener('mousedown', disTik)
      document.removeEventListener('keydown', tus)
    }
  }, [acik])

  const secili = IZIN_SECENEKLERI.find((x) => x.id === deger) ?? IZIN_SECENEKLERI[0]

  return (
    <div ref={kapRef} className="flex shrink-0">
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        aria-expanded={acik}
        aria-label={t('Değişiklik izni')}
        title={t(secili.aciklama)}
        className={cn(
          'flex h-7 items-center gap-1.5 rounded-control px-1.5 text-[11px] font-medium transition-colors hover:bg-hover',
          deger === 'full-auto' ? 'text-status-warn' : 'text-ink-secondary'
        )}
      >
        <secili.Ikon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
        {t(secili.ad)}
        <ChevronDown className="h-3 w-3 text-ink-muted" />
      </button>

      <AnimatePresence>
        {acik && (
          <motion.ul
            role="listbox"
            aria-label={t('Değişiklik izni')}
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 bottom-full z-40 mb-2 rounded-panel border border-strong bg-elevated p-1 shadow-popover"
          >
            {IZIN_SECENEKLERI.map((x) => (
              <li key={x.id} role="option" aria-selected={x.id === deger}>
                <button
                  type="button"
                  onClick={() => {
                    onDegistir(x.id)
                    setAcik(false)
                  }}
                  className={cn(
                    'flex w-full items-start gap-2.5 rounded-control px-2.5 py-2 text-left transition-colors',
                    x.id === deger ? 'bg-accent-soft' : 'hover:bg-hover'
                  )}
                >
                  <x.Ikon
                    className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', x.id === 'full-auto' ? 'text-status-warn' : 'text-ink-secondary')}
                    strokeWidth={1.8}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-medium text-ink">{t(x.ad)}</span>
                    <span className="block text-[11px] leading-relaxed text-ink-muted">{t(x.aciklama)}</span>
                  </span>
                  {x.id === deger && <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-text" strokeWidth={2.2} />}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

export default IzinSecici
