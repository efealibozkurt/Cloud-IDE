import { useId, type ReactElement } from 'react'
import { cn } from '../../utils/cn'

interface DotPatternProps {
  spacing?: number
  radius?: number
  className?: string
  /** Başlık/içerik arkasında temiz okunabilirlik maskesi */
  masked?: boolean
}

/**
 * Magic UI `dot-pattern` uyarlaması: yalnızca SVG <pattern> ile tek düğümde çizilir,
 * yüksek performanslıdır ve açık alanlarda %25–%45 görünürlük + radyal maske sağlar.
 */
export function DotPattern({ spacing = 22, radius = 1, className, masked = true }: DotPatternProps): ReactElement {
  const id = useId()
  return (
    <svg
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 h-full w-full text-ink-muted', className)}
      style={
        masked
          ? {
              maskImage: 'radial-gradient(ellipse 68% 62% at 50% 48%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.35) 55%, transparent 92%)',
              WebkitMaskImage: 'radial-gradient(ellipse 68% 62% at 50% 48%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.35) 55%, transparent 92%)'
            }
          : undefined
      }
    >
      <defs>
        <pattern id={id} width={spacing} height={spacing} patternUnits="userSpaceOnUse">
          <circle cx={spacing / 2} cy={spacing / 2} r={radius} fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}
