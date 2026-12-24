import { useId, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../utils/cn'

interface Secenek<T extends string> {
  id: T
  ad: string
  sayi?: number
}

interface SegmentKontrolProps<T extends string> {
  secenekler: Secenek<T>[]
  deger: T
  onDegis: (id: T) => void
  className?: string
}

/** `motion` `layoutId` yay göstergeli modern segmented kontrol (Kart & Kütüphane yöneticileri). */
function SegmentKontrol<T extends string>({ secenekler, deger, onDegis, className }: SegmentKontrolProps<T>): ReactElement {
  const groupId = useId()
  return (
    <div
      role="tablist"
      className={cn('relative flex shrink-0 gap-0.5 rounded-[7px] border border-hairline bg-inset p-0.5', className)}
    >
      {secenekler.map((s) => {
        const secili = s.id === deger
        return (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={secili}
            onClick={() => onDegis(s.id)}
            className={cn(
              'relative z-10 flex h-[26px] flex-1 items-center justify-center gap-1.5 rounded-[5px] px-2 text-[11.5px] font-medium transition-colors duration-150',
              secili ? 'text-ink' : 'text-ink-muted hover:text-ink-secondary'
            )}
          >
            {secili && (
              <motion.span
                layoutId={`segment-pill-${groupId}`}
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 -z-10 rounded-[5px] border border-hairline bg-surface shadow-sm"
              />
            )}
            <span>{s.ad}</span>
            {s.sayi !== undefined && (
              <span className={cn('font-mono text-[11px] tabular-nums', secili ? 'text-accent-text' : 'text-ink-muted')}>
                {s.sayi}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export default SegmentKontrol
