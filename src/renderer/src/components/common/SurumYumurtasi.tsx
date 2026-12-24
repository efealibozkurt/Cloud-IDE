import { useEffect, useState, type ReactElement } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDown, ArrowUp, Cloud, X } from 'lucide-react'
import { SURUM_ADLARI, surumAdiBul, type SurumAdi } from '@shared/surumAdlari'
import { useAppState } from '../../state/AppStateContext'
import { acikTemaMi } from '../../utils/themeSync'
import { useT } from '../../i18n'
import cloudIcon from '../../assets/icon.png'
import { cn } from '../../utils/cn'

interface SurumYumurtasiProps {
  surum: string
  onKapat: () => void
}

const BULUT_KATMANLARI: Array<{ ust: number; boyut: number; sure: number; gecikme: number; saydamlik: number; derinlik: number }> = [
  { ust: 10, boyut: 290, sure: 74, gecikme: -14, saydamlik: 0.08, derinlik: 0.6 },
  { ust: 24, boyut: 210, sure: 58, gecikme: -38, saydamlik: 0.06, derinlik: 0.9 },
  { ust: 40, boyut: 380, sure: 92, gecikme: -56, saydamlik: 0.1, derinlik: 1.3 },
  { ust: 60, boyut: 250, sure: 64, gecikme: -22, saydamlik: 0.07, derinlik: 0.8 },
  { ust: 75, boyut: 340, sure: 84, gecikme: -46, saydamlik: 0.11, derinlik: 1.4 },
  { ust: 88, boyut: 230, sure: 62, gecikme: -8, saydamlik: 0.08, derinlik: 1.0 }
]

const KOYU_GOKYUZU: string[] = [
  'linear-gradient(180deg, #0b1018 0%, #101c2c 55%, #162942 100%)',
  'linear-gradient(180deg, #0a1220 0%, #11243b 55%, #1a3758 100%)',
  'linear-gradient(180deg, #091526 0%, #0f2946 52%, #19416a 100%)',
  'linear-gradient(180deg, #081220 0%, #0e2239 50%, #183656 100%)',
  'linear-gradient(180deg, #060d18 0%, #0d223c 48%, #1a4776 100%)'
]

const ACIK_GOKYUZU: string[] = [
  'linear-gradient(180deg, #e7f1fa 0%, #f3f8fc 56%, #fcfcfd 100%)',
  'linear-gradient(180deg, #d8ecfa 0%, #eef6fc 55%, #fcfcfd 100%)',
  'linear-gradient(180deg, #c9e4f8 0%, #e7f2fb 54%, #fcfcfd 100%)',
  'linear-gradient(180deg, #c2dcf0 0%, #e1edf6 52%, #f7f9fb 100%)',
  'linear-gradient(180deg, #b0d4f0 0%, #d9ebf8 50%, #f4f8fc 100%)'
]

function BulutSekli({ boyut, saydamlik, renk }: { boyut: number; saydamlik: number; renk: string }): ReactElement {
  return (
    <svg
      width={boyut}
      height={boyut * 0.42}
      viewBox="0 0 220 92"
      fill={renk}
      style={{ opacity: saydamlik }}
      aria-hidden="true"
    >
      <path d="M48 82h138a14 14 0 0 0 0-28h-2a28 28 0 0 0-46-21 36 36 0 0 0-66 13 28 28 0 0 0-24 36Z" />
    </svg>
  )
}

/**
 * Sürüm adına 6 kez tıklanınca açılan bulut katmanı sürpriz ekranı.
 * Ok tuşlarıyla veya listeden tıklanarak Stratus → Cumulonimbus katmanları gezilebilir;
 * gökyüzü gradyanı ve paralaks bulut tabakaları seçili rakıma göre yumuşakça değişir.
 */
function SurumYumurtasi({ surum, onKapat }: SurumYumurtasiProps): ReactElement {
  const t = useT()
  const { state } = useAppState()
  const acik = acikTemaMi(state.settings?.editorTheme)
  const simdiki = surumAdiBul(surum)
  const [bakilan, setBakilan] = useState<SurumAdi>(simdiki)
  const [paralaks, setParalaks] = useState({ x: 0, y: 0 })

  const bakilanIndeks = Math.max(0, SURUM_ADLARI.indexOf(bakilan))
  const simdikiIndeks = Math.max(0, SURUM_ADLARI.indexOf(simdiki))
  const sira = [...SURUM_ADLARI].reverse()
  const bulutRengi = acik ? '#0e7fc4' : '#7cc4f0'

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        onKapat()
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setBakilan((prev) => SURUM_ADLARI[Math.min(SURUM_ADLARI.length - 1, SURUM_ADLARI.indexOf(prev) + 1)])
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setBakilan((prev) => SURUM_ADLARI[Math.max(0, SURUM_ADLARI.indexOf(prev) - 1)])
      }
    }

    const hareket = (e: MouseEvent): void => {
      if (reduced) return
      const nx = (e.clientX / window.innerWidth - 0.5) * 2
      const ny = (e.clientY / window.innerHeight - 0.5) * 2
      setParalaks({ x: nx, y: ny })
    }

    window.addEventListener('keydown', tus)
    window.addEventListener('mousemove', hareket)
    return () => {
      window.removeEventListener('keydown', tus)
      window.removeEventListener('mousemove', hareket)
    }
  }, [onKapat])

  const rakimYuzde = Math.round(((bakilanIndeks + 1) / SURUM_ADLARI.length) * 100)

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${t('Sürüm kod adı')}: ${simdiki.ad}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      onClick={onKapat}
      className="fixed inset-0 z-[90] overflow-hidden select-none"
      style={{ background: acik ? ACIK_GOKYUZU[bakilanIndeks] : KOYU_GOKYUZU[bakilanIndeks] }}
    >
      {/* Paralaks bulut katmanları */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden transition-transform duration-300 ease-out motion-reduce:transform-none"
        aria-hidden="true"
      >
        {BULUT_KATMANLARI.map((b, i) => (
          <div
            key={i}
            className="absolute inset-x-0"
            style={{
              top: `${b.ust}%`,
              transform: `translate3d(${paralaks.x * 16 * b.derinlik}px, ${paralaks.y * 10 * b.derinlik}px, 0)`
            }}
          >
            <div
              className="bulut-suru"
              style={{ animationDuration: `${b.sure}s`, animationDelay: `${b.gecikme}s` }}
            >
              <BulutSekli boyut={b.boyut} saydamlik={acik ? b.saydamlik * 1.15 : b.saydamlik} renk={bulutRengi} />
            </div>
          </div>
        ))}
      </div>

      {/* Üst kapatma düğmesi */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onKapat()
        }}
        title={t('Kapat (Esc)')}
        aria-label={t('Kapat')}
        className="absolute right-6 top-6 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-strong bg-elevated text-ink-secondary shadow-popover transition-[background-color,color] duration-150 hover:bg-hover hover:text-ink"
      >
        <X className="h-4 w-4" strokeWidth={1.85} />
      </button>

      {/* Merkez içerik */}
      <div
        className="relative z-10 flex h-full flex-col items-center justify-center px-6 py-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 inline-flex items-center gap-2 font-mono text-[11px] tabular-nums tracking-[0.2em] text-accent-text">
          <Cloud className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
          <span>
            v{surum} · {t('kod adı')} · {bakilan.yukseklik}
          </span>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={bakilan.ad}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center text-center"
          >
            <h1 className="font-display text-[clamp(3rem,7.2vw,5.25rem)] font-semibold leading-none tracking-[-0.035em] text-ink">
              {bakilan.ad}
            </h1>
            <p className="mt-4 max-w-md text-[14px] leading-relaxed text-ink-secondary">{bakilan.bulut}</p>
            <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-ink-muted">{bakilan.donem}</p>
          </motion.div>
        </AnimatePresence>

        {/* İnteraktif Bulut Katmanı / Rakım Çizelgesi */}
        <div
          className="mt-9 w-full max-w-[440px] rounded-modal border border-hairline p-3 shadow-modal backdrop-blur-md"
          style={{ backgroundColor: 'color-mix(in srgb, var(--bg-surface) 86%, transparent)' }}
        >
          <div className="mb-2 flex items-center justify-between px-2 text-[11px] text-ink-muted">
            <span>{t('Bulut basamakları')}</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <ArrowUp className="h-3 w-3" aria-hidden="true" />
              <ArrowDown className="h-3 w-3" aria-hidden="true" />
              <span>%{rakimYuzde}</span>
            </span>
          </div>

          <ol className="space-y-0.5" aria-label={t('Bulut basamakları')}>
            {sira.map((a) => {
              const idx = SURUM_ADLARI.indexOf(a)
              const buradasin = a.ad === simdiki.ad
              const gelecek = idx > simdikiIndeks
              const secili = a.ad === bakilan.ad
              const yukseklik = ((idx + 1) / SURUM_ADLARI.length) * 100
              return (
                <li key={a.ad}>
                  <button
                    type="button"
                    onClick={() => setBakilan(a)}
                    className={cn(
                      'relative flex w-full items-center gap-3 rounded-panel px-2.5 py-2 text-left transition-colors duration-150 hover:bg-hover',
                      secili && 'text-ink'
                    )}
                  >
                    {secili && (
                      <motion.span
                        layoutId="easter-egg-cloud-tier"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-panel border border-accent-border bg-accent-soft"
                      />
                    )}
                    <span className="relative z-10 w-12 shrink-0 font-mono text-[10.5px] tabular-nums text-ink-muted">
                      v{a.baslangic[0]}.{a.baslangic[1]}
                      {a.ad === 'Cumulonimbus' ? '+' : ''}
                    </span>
                    <span className="relative z-10 h-1.5 flex-1 overflow-hidden rounded-full bg-hairline">
                      <span
                        className={cn('absolute inset-y-0 left-0 rounded-full transition-[width] duration-300', gelecek ? 'bg-strong' : 'bg-accent')}
                        style={{ width: `${yukseklik}%` }}
                      />
                    </span>
                    <span
                      className={cn(
                        'relative z-10 flex w-32 shrink-0 items-center justify-end gap-1.5 text-[12.5px]',
                        buradasin ? 'font-semibold text-ink' : gelecek ? 'text-ink-muted' : 'text-ink-secondary'
                      )}
                    >
                      <span>{a.ad}</span>
                      {buradasin && (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-status-ok"
                          title={t('Buradasın')}
                        />
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>

        {/* Alt imza */}
        <div className="mt-7 flex items-center gap-2 text-[11px] text-ink-muted">
          <img src={cloudIcon} alt="" className="h-3.5 w-3.5 object-contain opacity-80" draggable={false} />
          <span>{t('Her sürümde bulut biraz daha yükselir · kapatmak için tıklayın ya da Esc')}</span>
        </div>
      </div>
    </motion.div>
  )
}

export default SurumYumurtasi
