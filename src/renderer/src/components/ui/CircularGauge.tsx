import type { ReactElement } from 'react'
import { cn } from '../../utils/cn'

interface CircularGaugeProps {
  value: number
  size?: number
  strokeWidth?: number
  className?: string
  warnThreshold?: number
  dangerThreshold?: number
}

/**
 * Magic UI `animated-circular-progress-bar` uyarlaması: ContextMeter ve bellek
 * doluluk halkaları için temiz SVG gösterge.
 */
export function CircularGauge({
  value,
  size = 16,
  strokeWidth = 2.4,
  className,
  warnThreshold = 70,
  dangerThreshold = 90
}: CircularGaugeProps): ReactElement {
  const clamped = Math.min(100, Math.max(0, value))
  const strokeClass =
    clamped >= dangerThreshold ? 'stroke-status-err' : clamped >= warnThreshold ? 'stroke-status-warn' : 'stroke-accent-text'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={cn('-rotate-90 shrink-0', className)}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" fill="none" strokeWidth={strokeWidth} className="stroke-strong" />
      <circle
        cx="12"
        cy="12"
        r="9"
        fill="none"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray={`${clamped > 0 ? Math.max(4, clamped) : 0} 100`}
        className={cn('transition-[stroke-dasharray,stroke] duration-300 ease-out motion-reduce:transition-none', strokeClass)}
      />
    </svg>
  )
}
