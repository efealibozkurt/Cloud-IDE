import { useT } from '../../i18n'
import type { ButtonHTMLAttributes, ReactElement, ReactNode } from 'react'
import { cn } from '../../utils/cn'

type TusTuru = 'birincil' | 'ikincil' | 'tehlike' | 'hayalet'

interface TusProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  tur?: TusTuru
  className?: string
  children: ReactNode
}

const STILLER: Record<TusTuru, string> = {
  // Taktil donanım tuşu (Precision Keycap): Cloud mavisi + ince üst kenar ışığı
  birincil:
    'bg-accent text-white shadow-keycap border border-white/10 hover:enabled:bg-accent-hover active:enabled:scale-[0.98]',
  ikincil:
    'border border-strong bg-surface text-ink hover:enabled:bg-hover active:enabled:scale-[0.98]',
  hayalet:
    'border border-transparent bg-transparent text-ink-secondary hover:enabled:bg-hover hover:enabled:text-ink active:enabled:scale-[0.98]',
  tehlike:
    'border border-transparent text-ink-muted hover:enabled:bg-status-err-soft hover:enabled:text-status-err active:enabled:scale-[0.98]'
}

/** Tüm panellerde ve yönetici ekranlarında kullanılan ortak taktil düğme. */
export function Tus({ tur = 'ikincil', className, children, type = 'button', ...diger }: TusProps): ReactElement {
  return (
    <button
      type={type}
      {...diger}
      className={cn(
        'inline-flex h-7 items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-2.5 text-[11.5px] font-medium transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] disabled:cursor-not-allowed disabled:opacity-45',
        STILLER[tur],
        className
      )}
    >
      {children}
    </button>
  )
}

/** Kurulu durumunu gösteren küçük durum noktası + sürüm yazısı. */
export function Led({ metin, baslik }: { metin: string; baslik?: string }): ReactElement {
  return (
    <span title={baslik ?? 'Kurulu'} className="flex shrink-0 items-center gap-1.5 font-mono text-[10.5px] tabular-nums text-ink-muted">
      <span className="h-1.5 w-1.5 rounded-full bg-status-ok" aria-hidden="true" />
      {metin}
    </span>
  )
}

/** arduino-cli işlemi sürerken gösterilen kısa günlük alanı. */
export function KurulumGunlugu({ baslik, gunluk }: { baslik: string; gunluk: string }): ReactElement {
  const t = useT()
  return (
    <div className="mt-2.5 rounded-control border border-hairline bg-inset p-2.5">
      <div className="mb-1.5 flex items-center gap-2 text-[11px] font-medium text-ink">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent-text" />
        {baslik}
      </div>
      <pre className="max-h-24 overflow-y-auto whitespace-pre-wrap font-mono text-[10.5px] leading-relaxed text-ink-muted">
        {gunluk || t('arduino-cli işleminin bitmesi bekleniyor…')}
      </pre>
    </div>
  )
}

/** Eylem satırı: sürüm seçici esner, düğmeler sabit genişlikte kalır. */
export function EylemSatiri({ children }: { children: ReactNode }): ReactElement {
  return <div className="mt-2.5 flex items-center gap-1.5 [&>select]:min-w-0 [&>select]:flex-1">{children}</div>
}

export const SECICI_SINIFI =
  'h-7 rounded-control border border-hairline bg-inset px-2 text-[11.5px] text-ink outline-none transition-[border-color,background-color] duration-150 focus:border-accent-text disabled:cursor-not-allowed disabled:opacity-45'

export const GIRDI_SINIFI =
  'h-7 rounded-control border border-hairline bg-inset px-2.5 text-[12px] text-ink outline-none placeholder:text-ink-muted transition-[border-color,background-color] duration-150 focus:border-accent-text disabled:cursor-not-allowed disabled:opacity-45'

export function Kbd({ children, className }: { children: ReactNode; className?: string }): ReactElement {
  return (
    <kbd
      className={cn(
        'inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] border border-hairline bg-inset px-1 font-mono text-[10px] font-medium leading-none text-ink-muted',
        className
      )}
    >
      {children}
    </kbd>
  )
}
