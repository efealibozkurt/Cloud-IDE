import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Download, Search } from 'lucide-react'
import type { BoardOption } from '@shared/types'
import { KART_ONERILERI, cekirdekKurulu } from '@shared/ilkKurulum'
import { useAppState } from '../../state/AppStateContext'
import { useYardim } from '../../state/HelpContext'
import { kartGorseli, kartRengi } from '../../utils/boardImages'
import BoardThumb from '../common/BoardThumb'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'

interface BoardPickerProps {
  boards: BoardOption[]
  value: string | null
  disabled?: boolean
  onChange: (fqbn: string | null) => void
}

const MAKS_SATIR = 80

function oncelik(kart: BoardOption, secili: BoardOption | null): number {
  const ayniPlatform = secili && kart.platformId === secili.platformId ? 2 : 0
  const tamFotograf = kartGorseli(kart, true) ? 1 : 0
  return ayniPlatform + tamFotograf
}

/**
 * Birleşik Donanım Hedef Kapsülü içindeki kart seçici: arama kutulu liste,
 * kart fotoğrafı ve klavye navigasyonu.
 */
function BoardPicker({ boards, value, disabled, onChange }: BoardPickerProps): ReactElement {
  const t = useT()
  const [acik, setAcik] = useState(false)
  const [arama, setArama] = useState('')
  const [aktifIndeks, setAktifIndeks] = useState(0)
  const kapRef = useRef<HTMLDivElement>(null)
  const listeRef = useRef<HTMLUListElement>(null)

  const secili = boards.find((b) => b.fqbn === value) ?? null
  const { state } = useAppState()
  const { kurulumAc } = useYardim()

  // Paketi kurulu olmayan sık kullanılan kartlar: liste boş kalıp çıkmaza girmesin
  const kurulabilir = KART_ONERILERI.filter(
    (o) => !cekirdekKurulu(state.arduinoCli.platforms, o.cekirdek) && o.ad.toLowerCase().includes(arama.trim().toLowerCase())
  )

  const sonuc = useMemo(() => {
    const q = arama.trim().toLowerCase()
    const eslesen = q
      ? boards.filter((b) => `${b.name} ${b.platformName} ${b.fqbn}`.toLowerCase().includes(q))
      : [...boards].sort((a, b) => oncelik(b, secili) - oncelik(a, secili))
    return { gorunen: eslesen.slice(0, MAKS_SATIR), toplam: eslesen.length }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boards, arama])

  useEffect(() => {
    if (!acik) return
    const disTik = (e: MouseEvent): void => {
      if (kapRef.current && !kapRef.current.contains(e.target as Node)) setAcik(false)
    }
    document.addEventListener('mousedown', disTik)
    return () => document.removeEventListener('mousedown', disTik)
  }, [acik])

  useEffect(() => {
    setAktifIndeks(0)
  }, [arama, acik])

  useEffect(() => {
    listeRef.current?.querySelector<HTMLElement>('[data-aktif="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [aktifIndeks])

  const sec = (fqbn: string | null): void => {
    onChange(fqbn)
    setAcik(false)
    setArama('')
  }

  const tus = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Escape') {
      setAcik(false)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setAktifIndeks((i) => Math.min(sonuc.gorunen.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setAktifIndeks((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const hedef = sonuc.gorunen[aktifIndeks]
      if (hedef) sec(hedef.fqbn)
    }
  }

  return (
    <div ref={kapRef} className="relative min-w-0 flex-1">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setAcik((a) => !a)}
        aria-haspopup="listbox"
        aria-expanded={acik}
        title={secili ? `${secili.name} (${secili.fqbn})` : t('Kart seçici')}
        className="flex h-[28px] w-full max-w-[200px] items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-[5px] pl-1 pr-2 text-[12px] font-medium text-ink transition-colors duration-150 hover:enabled:bg-hover disabled:cursor-not-allowed disabled:text-ink-muted"
      >
        <BoardThumb src={kartGorseli(secili)} renk={kartRengi(secili)} genislik={30} />
        <span className="truncate">{secili ? secili.name : t('Kart seçilmedi')}</span>
        <ChevronDown className={cn('ml-auto h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform duration-150', acik && 'rotate-180')} aria-hidden="true" />
      </button>

      <AnimatePresence>
        {acik && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 top-full z-50 mt-2 flex max-h-[440px] w-[390px] max-w-[calc(100vw-2rem)] origin-top-left flex-col overflow-hidden rounded-[10px] border border-strong bg-elevated shadow-popover"
          >
            <div className="relative border-b border-hairline p-2">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <input
                autoFocus
                value={arama}
                onChange={(e) => setArama(e.target.value)}
                onKeyDown={tus}
                placeholder={t('Kart ara: uno, esp32, pico…')}
                aria-label={t('Kart ara')}
                className="h-8 w-full rounded-control border border-hairline bg-inset pl-8 pr-2.5 text-[12px] text-ink outline-none placeholder:text-ink-muted focus:border-accent-text"
              />
            </div>

            <ul ref={listeRef} role="listbox" className="min-h-0 flex-1 overflow-y-auto p-1">
              {!arama && (
                <li>
                  <button
                    type="button"
                    onClick={() => sec(null)}
                    className="flex w-full items-center gap-3 rounded-control px-2.5 py-1.5 text-left text-[12px] text-ink-muted transition-colors hover:bg-hover hover:text-ink"
                  >
                    <BoardThumb src={null} genislik={42} />
                    {t('Kart seçilmedi')}
                  </button>
                </li>
              )}
              {sonuc.gorunen.length === 0 && kurulabilir.length === 0 && (
                <li className="px-3 py-8 text-center text-[12px] text-ink-muted">{t('Eşleşen kart yok.')}</li>
              )}
              {sonuc.gorunen.map((b, i) => {
                const aktif = i === aktifIndeks
                const secilmis = b.fqbn === value
                return (
                  <li key={b.fqbn} role="option" aria-selected={secilmis} data-aktif={aktif}>
                    <button
                      type="button"
                      onClick={() => sec(b.fqbn)}
                      onMouseMove={() => setAktifIndeks(i)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-control px-2.5 py-1.5 text-left transition-colors',
                        aktif ? 'bg-accent-soft' : 'hover:bg-hover'
                      )}
                    >
                      <BoardThumb src={kartGorseli(b)} renk={kartRengi(b)} genislik={42} alt={b.name} />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block truncate text-[12px]', secilmis ? 'font-semibold text-ink' : 'font-medium text-ink-secondary')}>
                          {b.name}
                        </span>
                        <span className="block truncate text-[11px] text-ink-muted">{b.platformName}</span>
                      </span>
                      {secilmis && <Check className="h-3.5 w-3.5 shrink-0 text-accent-text" aria-label={t('Seçili')} />}
                    </button>
                  </li>
                )
              })}
              {sonuc.toplam > sonuc.gorunen.length && (
                <li className="px-3 py-2 text-[11px] text-ink-muted">
                  {t('{n} kart daha var. Aramayı daraltın.', { n: sonuc.toplam - sonuc.gorunen.length })}
                </li>
              )}
              {kurulabilir.length > 0 && (
                <li className="px-2.5 pb-1 pt-2 text-[11px] font-medium text-ink-muted">{t('Kurulu değil: seçince paketi indirilir')}</li>
              )}
              {kurulabilir.map((o) => (
                <li key={o.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setAcik(false)
                      setArama('')
                      kurulumAc(false, o.id)
                    }}
                    className="flex w-full items-center gap-3 rounded-control px-2.5 py-1.5 text-left transition-colors hover:bg-hover"
                  >
                    <BoardThumb src={kartGorseli({ fqbn: o.fqbn, name: o.ad }, true)} renk={kartRengi({ fqbn: o.fqbn, name: o.ad })} genislik={42} alt="" />
                    <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink-secondary">{o.ad}</span>
                    <Download className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>

            <p className="border-t border-hairline px-3 py-1.5 text-[11px] text-ink-muted">
              {t('Görseller: Cloud IDE özgün çizimleri (CC0) ve resmi Deneyap deposu.')}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default BoardPicker
