import type { ReactElement, ReactNode } from 'react'
import { cn } from '../../utils/cn'

/** Ayarlar penceresindeki bölüm: başlık, açıklama ve kutusuz hairline satırlar. */
export function AyarBolumu({ baslik, aciklama, children }: { baslik: string; aciklama?: string; children: ReactNode }): ReactElement {
  return (
    <section className="mb-7 last:mb-0">
      <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{baslik}</h3>
      {aciklama && <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-muted">{aciklama}</p>}
      <div className="mt-2.5 divide-y divide-hairline overflow-hidden rounded-panel border border-hairline bg-elevated">
        {children}
      </div>
    </section>
  )
}

export function AyarSatiri({
  baslik,
  aciklama,
  children,
  alt
}: {
  baslik: string
  aciklama?: string
  children?: ReactNode
  alt?: ReactNode
}): ReactElement {
  return (
    <div className="px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[12.5px] font-medium text-ink">{baslik}</div>
          {aciklama && <div className="mt-0.5 text-[11.5px] leading-relaxed text-ink-muted">{aciklama}</div>}
        </div>
        {children && <div className="shrink-0">{children}</div>}
      </div>
      {alt && <div className="mt-3">{alt}</div>}
    </div>
  )
}

export function Anahtar({ acik, onDegis, etiket }: { acik: boolean; onDegis: (yeni: boolean) => void; etiket: string }): ReactElement {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={acik}
      aria-label={etiket}
      onClick={() => onDegis(!acik)}
      className={cn(
        'relative h-5 w-9 shrink-0 rounded-full border transition-[background-color,border-color] duration-150',
        acik ? 'border-accent bg-accent' : 'border-strong bg-inset'
      )}
    >
      <span
        className={cn(
          'absolute left-0.5 top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]',
          acik && 'translate-x-4'
        )}
      />
    </button>
  )
}

export const SECICI =
  'h-7 rounded-control border border-hairline bg-inset px-2 text-[12px] text-ink outline-none transition-[border-color] focus:border-accent-text disabled:opacity-45'
export const GIRIS =
  'h-7 rounded-control border border-hairline bg-inset px-2.5 text-[12px] text-ink outline-none placeholder:text-ink-muted transition-[border-color] focus:border-accent-text'
export const KUCUK_DUGME =
  'inline-flex h-7 items-center justify-center rounded-control border border-strong bg-surface px-3 text-[11.5px] font-medium text-ink transition-[background-color,border-color,color] duration-150 hover:enabled:bg-hover disabled:cursor-not-allowed disabled:opacity-45'
export const BIRINCIL_DUGME =
  'inline-flex h-7 items-center justify-center rounded-control border border-white/10 bg-accent px-3 text-[11.5px] font-medium text-white shadow-keycap transition-[background-color,transform] duration-150 hover:enabled:bg-accent-hover active:enabled:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none'
