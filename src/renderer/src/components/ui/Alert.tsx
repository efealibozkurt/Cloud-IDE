import type { ReactElement, ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { cn } from '../../utils/cn'

export type AlertTur = 'info' | 'warn' | 'error' | 'success'

interface AlertProps {
  tur?: AlertTur
  baslik?: string
  /** Kutunun sağında duran düğme */
  eylem?: ReactNode
  children: ReactNode
  className?: string
  role?: 'alert' | 'status'
}

const ALERT_STIL: Record<AlertTur, { kutu: string; ikon: string }> = {
  info: {
    kutu: 'border-accent-border bg-accent-soft',
    ikon: 'text-accent-text'
  },
  warn: {
    kutu: 'border-status-warn-border bg-status-warn-soft',
    ikon: 'text-status-warn'
  },
  error: {
    kutu: 'border-status-err-border bg-status-err-soft',
    ikon: 'text-status-err'
  },
  success: {
    kutu: 'border-status-ok bg-status-ok-soft',
    ikon: 'text-status-ok'
  }
}

/**
 * ReUI standardında tek tip uyarı ve bilgi kutusu:
 * çepeçevre 1px yumuşak çerçeve, düşük doygunluklu semantik zemin, tek ikon ve nötr gövde metni.
 */
export function Alert({ tur = 'info', baslik, eylem, children, className, role }: AlertProps): ReactElement {
  const stil = ALERT_STIL[tur]
  const Ikon =
    tur === 'warn' ? AlertTriangle : tur === 'error' ? XCircle : tur === 'success' ? CheckCircle2 : Info

  return (
    <div
      role={role ?? (tur === 'warn' || tur === 'error' ? 'alert' : 'status')}
      className={cn(
        'flex items-start gap-2.5 rounded-panel border px-3 py-2 text-[11.5px] leading-relaxed',
        stil.kutu,
        className
      )}
    >
      <Ikon className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', stil.ikon)} strokeWidth={1.85} aria-hidden="true" />
      <div className="min-w-0 flex-1 text-ink-secondary">
        {baslik && <p className="mb-0.5 font-semibold text-ink">{baslik}</p>}
        <div>{children}</div>
      </div>
      {eylem && <div className="shrink-0">{eylem}</div>}
    </div>
  )
}
