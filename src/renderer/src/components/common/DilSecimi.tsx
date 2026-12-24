import type { ReactElement } from 'react'
import { DotPattern } from '../ui/DotPattern'
import cloudIcon from '../../assets/icon.png'
import { DILLER, useI18n } from '../../i18n'

function DilSecimi({ onSecildi }: { onSecildi: () => void }): ReactElement {
  const { setDil } = useI18n()
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Language / Dil"
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-canvas px-6"
    >
      <DotPattern spacing={24} radius={1} className="opacity-[0.34]" />
      <div className="relative z-10 w-full max-w-sm rounded-modal border border-strong bg-elevated p-7 text-center shadow-modal">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-modal border border-hairline bg-surface shadow-popover">
          <img src={cloudIcon} alt="" className="h-7 w-7 object-contain" draggable={false} />
        </div>
        <h1 className="mt-4 font-display text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink">
          Cloud <span className="font-normal text-accent-text">IDE</span>
        </h1>
        <p className="mt-2 text-[12px] text-ink-muted">Dilinizi seçin · Choose your language</p>
        <div className="mt-6 flex flex-col gap-2">
          {DILLER.map((d) => (
            <button
              key={d.id}
              type="button"
              autoFocus={d.id === 'tr'}
              onClick={() => {
                setDil(d.id)
                onSecildi()
              }}
              className="rounded-control border border-strong bg-surface px-4 py-2.5 text-[13px] font-medium text-ink transition-[border-color,background-color] duration-150 hover:border-accent hover:bg-accent-soft"
            >
              {d.ad}
            </button>
          ))}
        </div>
        <p className="mt-5 text-[11px] text-ink-muted">Ayarlar › Genel · Settings › General</p>
      </div>
    </div>
  )
}

export default DilSecimi
