import { useMemo, useState, type ReactElement } from 'react'
import { projedeAra, type AramaSonucu, type AranacakDosya } from '@shared/kodAraclari'
import { useAppState } from '../../state/AppStateContext'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'
import AracPenceresi from './AracPenceresi'

/** Açık sketchlerin tüm dosyalarında metin arar; sonuca tıklayınca o satıra gider */
function ProjeAramaModal({ dosyalar, onClose }: { dosyalar: AranacakDosya[]; onClose: () => void }): ReactElement {
  const t = useT()
  const { requestReveal } = useAppState()
  const [aranan, setAranan] = useState('')
  const [secili, setSecili] = useState(0)
  const sonuclar = useMemo(() => projedeAra(dosyalar, aranan), [dosyalar, aranan])

  const git = (s: AramaSonucu | undefined): void => {
    if (!s) return
    onClose()
    void requestReveal(s.path, s.satir)
  }

  return (
    <AracPenceresi baslik={t('Projede ara')} onClose={onClose} genislik="max-w-2xl">
      <input
        autoFocus
        value={aranan}
        onChange={(e) => {
          setAranan(e.target.value)
          setSecili(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') git(sonuclar[secili])
          else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setSecili((s) => Math.max(0, Math.min(sonuclar.length - 1, s + (e.key === 'ArrowDown' ? 1 : -1))))
          }
        }}
        placeholder={t('Tüm dosyalarda ara…')}
        className="mb-2 h-8 w-full rounded-control border border-hairline bg-inset px-2.5 font-mono text-[12px] text-ink outline-none focus:border-accent-border"
      />
      {aranan.trim() && sonuclar.length === 0 && <p className="text-ink-muted">{t('Eşleşme yok.')}</p>}
      <ul className="max-h-[52vh] overflow-y-auto">
        {sonuclar.map((s, i) => (
          <li key={`${s.path}:${s.satir}`} ref={i === secili ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}>
            <button
              type="button"
              onClick={() => git(s)}
              title={s.path}
              className={cn(
                'flex w-full gap-3 rounded-control px-2 py-1 text-left font-mono text-[11.5px] hover:bg-hover',
                i === secili && 'bg-accent-soft'
              )}
            >
              <span className="shrink-0 text-ink-muted">
                {s.name}:{s.satir}
              </span>
              <span className="min-w-0 flex-1 truncate text-ink">{s.metin}</span>
            </button>
          </li>
        ))}
      </ul>
    </AracPenceresi>
  )
}

export default ProjeAramaModal
