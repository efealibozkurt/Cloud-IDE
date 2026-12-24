import type { CSSProperties, ReactElement } from 'react'
import { cn } from '../../utils/cn'

interface BorderBeamProps {
  /** Işının tam tur süresi (saniye) */
  duration?: number
  /** Kenar çizgisi kalınlığı (px) */
  borderWidth?: number
  colorFrom?: string
  colorTo?: string
  className?: string
  active?: boolean
}

/**
 * Magic UI `border-beam` uyarlaması (Tailwind v3 + saf CSS GPU conic döngüsü).
 * Mor/gökkuşağı kullanmaz; varsayılan olarak Cloud mavisi (#0E7FC4 → #7CC4F0) çalışır.
 * `prefers-reduced-motion` etkinse otomatik durur.
 */
export function BorderBeam({
  duration = 3.2,
  borderWidth = 1.5,
  colorFrom = '#0e7fc4',
  colorTo = '#7cc4f0',
  className,
  active = true
}: BorderBeamProps): ReactElement | null {
  if (!active) return null
  return (
    <span
      aria-hidden="true"
      className={cn('cloud-border-beam pointer-events-none absolute inset-0 rounded-[inherit]', className)}
      style={
        {
          '--beam-width': `${borderWidth}px`,
          '--beam-duration': `${duration}s`,
          '--beam-from': colorFrom,
          '--beam-to': colorTo
        } as CSSProperties
      }
    />
  )
}
