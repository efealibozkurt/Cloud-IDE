import type { ReactElement } from 'react'
import { cn } from '../../utils/cn'

/** Türkçe derleyicinin işareti: ay yıldızlı bayrak (resmî 2:3 ölçüleriyle) */
function TurkBayragi({ className }: { className?: string }): ReactElement {
  return (
    <svg
      viewBox="0 0 1200 800"
      aria-hidden="true"
      focusable="false"
      className={cn('h-3 w-[18px] shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgba(255,255,255,0.22)]', className)}
    >
      <rect width="1200" height="800" fill="#e30a17" />
      <circle cx="425" cy="400" r="200" fill="#fff" />
      <circle cx="475" cy="400" r="160" fill="#e30a17" />
      <path fill="#fff" d="M583.334 400l180.901 58.779-111.804-153.885v190.212l111.804-153.885z" />
    </svg>
  )
}

export default TurkBayragi
