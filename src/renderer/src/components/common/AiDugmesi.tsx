import type { ButtonHTMLAttributes, ReactElement } from 'react'
import cloudIcon from '../../assets/icon.png'
import { cn } from '../../utils/cn'

/**
 * Cloud AI'a iş yaptıran düğmelerin ortak görünümü: sakin yüzey, ince sınır ve Cloud logosu.
 * Gökkuşağı veya aşırı neon kullanılmaz.
 */
export function AiDugmesi({ children, className = '', ...ozellikler }: ButtonHTMLAttributes<HTMLButtonElement>): ReactElement {
  return (
    <button
      type="button"
      {...ozellikler}
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-control border border-strong bg-surface px-2 text-[11px] font-medium text-ink transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:enabled:border-accent-text/50 hover:enabled:bg-accent-soft active:enabled:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40',
        className
      )}
    >
      <img src={cloudIcon} alt="" aria-hidden="true" className="h-3.5 w-3.5 object-contain" />
      {children}
    </button>
  )
}
