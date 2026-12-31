import { useEffect, useRef, useState, type ReactElement } from 'react'
import {
  ChevronDown, CircleDot, Cog, Cpu, Lightbulb, Monitor, PackagePlus, Palette, Plus, Radar, Search,
  SlidersHorizontal, Sun, Volume2, Zap, type LucideIcon
} from 'lucide-react'
import { cokPinliMi, type BilesenTuru } from '@shared/kartSimulasyonu'
import type { SimulasyonModeli } from '@shared/simulasyonModelleri'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'
import { GIRDI_SINIFI, Tus } from '../common/Tus'

type Grup = 'Çıkış' | 'Giriş' | 'Ekran' | 'İndirilen sensörler'

const HAZIR: Partial<Record<BilesenTuru, [Grup, LucideIcon]>> = {
  led: ['Çıkış', Lightbulb],
  'rgb-led': ['Çıkış', Palette],
  buzzer: ['Çıkış', Volume2],
  servo: ['Çıkış', Cog],
  role: ['Çıkış', Zap],
  buton: ['Giriş', CircleDot],
  potansiyometre: ['Giriş', SlidersHorizontal],
  ldr: ['Giriş', Sun],
  'hc-sr04': ['Giriş', Radar],
  lcd16x2: ['Ekran', Monitor]
}

interface Oge {
  id: string
  ad: string
  grup: Grup
  Ikon: LucideIcon
  /** Seçili pine bağlanır; pin seçilmeden eklenemez */
  pinGerekli: boolean
  ekle: () => void
}

interface Props {
  turler: readonly BilesenTuru[]
  adlar: Readonly<Partial<Record<BilesenTuru, string>>>
  modeller: readonly SimulasyonModeli[]
  seciliPin: string | null
  sayi: number
  enFazla: number
  onEkle: (tur: BilesenTuru) => void
  onModelEkle: (model: SimulasyonModeli) => void
  /** Verilirse menünün altında sensör indirme girişi durur */
  onModelIndir?: () => void
}

/** Karta bileşen eklemenin tek girişi: aranabilir, gruplu liste; sayı arttıkça kayar */
function BilesenMenusu(props: Props): ReactElement {
  const { turler, adlar, modeller, seciliPin, sayi, enFazla, onEkle, onModelEkle, onModelIndir } = props
  const t = useT()
  const [acik, setAcik] = useState(false)
  const [arama, setArama] = useState('')
  const kokRef = useRef<HTMLDivElement>(null)
  const dolu = sayi >= enFazla

  useEffect(() => {
    if (!acik) return
    const disari = (e: MouseEvent): void => {
      if (!kokRef.current?.contains(e.target as Node)) setAcik(false)
    }
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setAcik(false)
    }
    window.addEventListener('mousedown', disari)
    window.addEventListener('keydown', tus)
    return () => {
      window.removeEventListener('mousedown', disari)
      window.removeEventListener('keydown', tus)
    }
  }, [acik])

  const ogeler: Oge[] = [
    ...turler.flatMap((tur) => {
      const bilgi = HAZIR[tur]
      if (!bilgi) return []
      return [{ id: tur, ad: t(adlar[tur] ?? tur), grup: bilgi[0], Ikon: bilgi[1], pinGerekli: !cokPinliMi(tur), ekle: () => onEkle(tur) }]
    }),
    ...modeller.map((m) => ({
      id: m.id,
      ad: t(m.ad),
      grup: 'İndirilen sensörler' as const,
      Ikon: Cpu,
      pinGerekli: m.bilesenTuru === 'analog-sensor' || m.bilesenTuru === 'dijital-sensor',
      ekle: () => onModelEkle(m)
    }))
  ]
  const aranan = arama.trim().toLocaleLowerCase('tr-TR')
  const gosterilen = ogeler.filter((o) => o.ad.toLocaleLowerCase('tr-TR').includes(aranan))
  const gruplar = (['Çıkış', 'Giriş', 'Ekran', 'İndirilen sensörler'] as const)
    .map((grup) => ({ grup, ogeler: gosterilen.filter((o) => o.grup === grup) }))
    .filter((g) => g.ogeler.length > 0)
  const eklenebilir = (o: Oge): boolean => !dolu && (!o.pinGerekli || seciliPin !== null)
  const sec = (o: Oge): void => {
    setAcik(false)
    o.ekle()
  }

  return (
    <div ref={kokRef} className="relative flex shrink-0 items-center gap-2.5 border-b border-hairline px-3 py-2">
      <Tus
        aria-haspopup="dialog"
        aria-expanded={acik}
        onClick={() => {
          setArama('')
          setAcik((a) => !a)
        }}
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
        {t('Bileşen ekle')}
        <ChevronDown className="h-3 w-3 text-ink-muted" strokeWidth={2} aria-hidden="true" />
      </Tus>
      <span className="min-w-0 truncate text-[11px] text-ink-muted">
        {t('Pin')}:{' '}
        <span className={cn('font-mono font-semibold', seciliPin ? 'text-accent-text' : 'text-ink-muted')}>
          {seciliPin ?? t('seçilmedi')}
        </span>
      </span>
      {sayi > 0 && (
        <span className="ml-auto text-[10.5px] tabular-nums text-ink-muted" title={t('En fazla {n} bileşen eklenebilir', { n: enFazla })}>
          {sayi}/{enFazla}
        </span>
      )}

      {acik && (
        <div
          role="dialog"
          aria-label={t('Bileşen ekle')}
          className="absolute inset-x-2 top-full z-30 mt-1 flex max-h-[min(420px,60vh)] flex-col overflow-hidden rounded-panel border border-strong bg-elevated shadow-popover"
        >
          <div className="shrink-0 border-b border-hairline p-2">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              <input
                autoFocus
                value={arama}
                onChange={(e) => setArama(e.target.value)}
                onKeyDown={(e) => {
                  const ilk = gosterilen.find(eklenebilir)
                  if (e.key === 'Enter' && ilk) sec(ilk)
                }}
                placeholder={t('Bileşen ara…')}
                aria-label={t('Bileşen ara')}
                className={cn(GIRDI_SINIFI, 'w-full pl-8')}
              />
            </div>
            <p className="px-1 pt-1.5 text-[11px] leading-snug text-ink-muted">
              {dolu
                ? t('En fazla {n} bileşen eklenebilir', { n: enFazla })
                : seciliPin
                  ? t('Seçtiklerin {pin} pinine bağlanır.', { pin: seciliPin })
                  : t('Pinli bileşenler için önce karttan bir pine tıkla.')}
            </p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-1">
            {gruplar.map(({ grup, ogeler: satirlar }) => (
              <section key={grup} aria-label={t(grup)}>
                <h3 className="px-2 pb-0.5 pt-2 text-[11px] font-semibold text-ink-muted">{t(grup)}</h3>
                {satirlar.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    disabled={!eklenebilir(o)}
                    onClick={() => sec(o)}
                    className="flex w-full items-center gap-2.5 rounded-control px-2 py-1.5 text-left text-[12px] text-ink hover:enabled:bg-hover disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <o.Ikon className="h-4 w-4 shrink-0 text-ink-secondary" strokeWidth={1.75} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{o.ad}</span>
                    <span className="shrink-0 font-mono text-[10.5px] text-ink-muted">
                      {!o.pinGerekli ? t('pin otomatik') : (seciliPin ?? t('pin seç'))}
                    </span>
                  </button>
                ))}
              </section>
            ))}
            {gruplar.length === 0 && (
              <p className="px-2 py-3 text-[11.5px] text-ink-muted">{t('“{arama}” ile eşleşen bileşen yok.', { arama: arama.trim() })}</p>
            )}
          </div>
          {onModelIndir && (
            <button
              type="button"
              onClick={() => {
                setAcik(false)
                onModelIndir()
              }}
              className="flex shrink-0 items-center gap-2.5 border-t border-hairline px-3 py-2 text-left text-[12px] font-medium text-accent-text hover:bg-hover"
            >
              <PackagePlus className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {t('Daha fazla sensör indir')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default BilesenMenusu
