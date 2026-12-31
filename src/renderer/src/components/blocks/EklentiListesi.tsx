import { useState, type ReactElement } from 'react'
import { BadgeCheck, Check, ChevronRight, Cog, Gauge, Lightbulb, Loader2, Monitor, Plus, Puzzle, TriangleAlert, Volume2, type LucideIcon } from 'lucide-react'
import { dogrulanmisMi, HAZIR_EKLENTILER, type Eklenti, type EklentiSimgesi } from '@shared/eklenti'
import { cevir, useT } from '../../i18n'
import { cn } from '../../utils/cn'
import { eklentiSec, eklentiSil, useEklentiDeposu } from './eklentiDeposu'
import type { EklentiKurulumu } from './eklentiKurulumu'

const SIMGELER: Record<EklentiSimgesi, LucideIcon> = { motor: Cog, ekran: Monitor, sensor: Gauge, isik: Lightbulb, ses: Volume2 }

export function EklentiSimgeKutusu({ eklenti }: { eklenti: Eklenti }): ReactElement {
  const ad = eklenti.simge ?? HAZIR_EKLENTILER.find((h) => h.id === eklenti.id)?.simge
  const Ikon = ad ? SIMGELER[ad] : Puzzle
  return (
    <span
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1px_3px_rgba(0,0,0,0.3)]"
      style={{ backgroundColor: eklenti.renk }}
    >
      <Ikon className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden="true" />
    </span>
  )
}

/** Bloğun üstündeki yazı, girdilerin yerine varsayılan değerleri konmuş hâlde */
function blokYazisi(eklenti: Eklenti, komut: Eklenti['komutlar'][number]): string {
  return cevir(komut.blok)
    .replace('{nesne}', eklenti.nesneler.length > 1 ? eklenti.nesneler[0] : '')
    .replace(/\{([^{}]*)\}/g, (_tam, ad: string) => cevir(String(komut.girdiler.find((g) => g.ad === ad)?.varsayilan ?? '…')))
    .trim()
}

// Blok menüsündeki yapboz biçimleri: üstte girinti, altta ona oturan çıkıntı
const KOMUT_BICIMI =
  'polygon(0 3px, 3px 0, 9px 0, 13px 4px, 21px 4px, 25px 0, calc(100% - 3px) 0, 100% 3px, 100% calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 0 calc(100% - 3px))'
const ALTIGEN_BICIMI = 'polygon(9px 0, calc(100% - 9px) 0, 100% 50%, calc(100% - 9px) 100%, 9px 100%, 0 50%)'

/** Eklentinin getirdiği blokların küçük hâli */
function BlokOnizlemesi({ eklenti }: { eklenti: Eklenti }): ReactElement {
  const komutlar = eklenti.komutlar.filter((k) => !k.dondurur)
  const degerler = eklenti.komutlar.filter((k) => k.dondurur)
  const yazi = 'block max-w-full truncate text-[11px] font-semibold text-white'
  return (
    <>
      {komutlar.length > 0 && (
        <ul className="pb-1.5">
          {komutlar.map((k) => (
            <li key={k.ad} className="relative w-fit max-w-full">
              <span className={cn(yazi, 'px-2.5 pb-1.5 pt-2')} style={{ backgroundColor: eklenti.renk, clipPath: KOMUT_BICIMI }}>
                {blokYazisi(eklenti, k)}
              </span>
              <span
                aria-hidden="true"
                className="absolute left-[9px] top-full z-10 h-1 w-4"
                style={{ backgroundColor: eklenti.renk, clipPath: 'polygon(0 0, 100% 0, 75% 100%, 25% 100%)' }}
              />
            </li>
          ))}
        </ul>
      )}
      <ul className="flex flex-wrap items-center gap-1">
        {degerler.map((k) => (
          <li
            key={k.ad}
            className={cn(yazi, 'px-3 py-1', k.dondurur !== 'mantık' && 'rounded-full')}
            style={{ backgroundColor: eklenti.renk, clipPath: k.dondurur === 'mantık' ? ALTIGEN_BICIMI : undefined }}
          >
            {blokYazisi(eklenti, k)}
          </li>
        ))}
      </ul>
    </>
  )
}

function DogrulamaRozeti({ dogru }: { dogru: boolean }): ReactElement {
  const t = useT()
  const Ikon = dogru ? BadgeCheck : TriangleAlert
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border py-px pl-1.5 pr-2 text-[10.5px] font-semibold leading-4',
        dogru ? 'border-accent-border bg-accent-soft text-accent-text' : 'border-status-warn/40 bg-status-warn-soft text-status-warn'
      )}
    >
      <Ikon className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
      {dogru ? t('Doğrulanmış') : t('Doğrulanmamış')}
    </span>
  )
}

interface Props {
  eklentiler: readonly Eklenti[]
  /** Açık projenin içindeki tanımlar; bunlar kaldırılamaz */
  projedekiler: Eklenti[]
  kurulum: EklentiKurulumu
  /** Basit modda doğrulanmamış eklentiye kütüphane kurulmaz */
  basit: boolean
}

/** Eklenti kartları: ne eklediği blok önizlemesiyle görünür */
function EklentiListesi({ eklentiler, projedekiler, kurulum, basit }: Props): ReactElement {
  const t = useT()
  const { eklenenler, yuklenenler } = useEklentiDeposu()
  const { hazir, kurulan, kutuphaneAdi, eksikMi, kur } = kurulum
  // Blok önizlemesi yalnız istenen eklentide açılır; liste kısa kalır
  const [acik, setAcik] = useState<string | null>(null)

  const ekle = async (eklenti: Eklenti): Promise<void> => {
    const kutuphane = kutuphaneAdi(eklenti)
    if (eksikMi(eklenti) && !window.confirm(t('“{kutuphane}” kütüphanesi Kütüphane Yöneticisi’nden kurulacak. Devam edilsin mi?', { kutuphane }))) return
    if (await kur(eklenti)) eklentiSec(eklenti.id, true)
  }

  const dugme = (e: Eklenti): ReactElement => {
    const eksik = eksikMi(e)
    const projede = projedekiler.some((p) => p.id === e.id)
    const eklendi = projede || eklenenler.includes(e.id)
    const yuklenen = yuklenenler.some((y) => y.id === e.id)
    const kapali = basit && !dogrulanmisMi(e) && eksik
    const kurDugmesi = !eklendi || eksik
    let yazi = t('Ekle')
    let Ikon: LucideIcon | null = Plus
    let islem = (): void => void ekle(e)
    if (kurulan === e.id) [yazi, Ikon] = [t('Kuruluyor…'), Loader2]
    else if (kapali) [yazi, Ikon] = [t('Gelişmiş modda'), null]
    else if (eklendi && eksik) yazi = t('Kütüphaneyi kur')
    else if (projede) [yazi, Ikon] = [t('Eklendi'), Check]
    else if (yuklenen) [yazi, Ikon, islem] = [t('Sil'), null, () => eklentiSil(e)]
    else if (eklendi) [yazi, Ikon, islem] = [t('Kaldır'), null, () => eklentiSec(e.id, false)]
    return (
      <button
        type="button"
        disabled={!hazir || kurulan !== null || kapali || (projede && !eksik)}
        onClick={islem}
        className={cn(
          'flex shrink-0 items-center gap-1 rounded-control px-2.5 py-1 text-[12px] font-medium transition-colors duration-150 disabled:cursor-default',
          kurDugmesi && !kapali
            ? 'bg-accent text-white hover:bg-accent-hover disabled:opacity-60'
            : 'border border-hairline text-ink-secondary hover:bg-hover hover:text-ink disabled:text-ink-muted disabled:hover:bg-transparent'
        )}
      >
        {Ikon && <Ikon className={cn('h-3.5 w-3.5', kurulan === e.id && 'animate-spin')} strokeWidth={2} aria-hidden="true" />}
        {yazi}
      </button>
    )
  }

  return (
    <ul className="divide-y divide-[var(--border-hairline)]">
      {eklentiler.map((e) => (
        <li key={e.id} data-eklenti={e.id} className="px-1 py-3">
          <div className="flex items-start gap-2.5">
            <EklentiSimgeKutusu eklenti={e} />
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-[12.5px] font-semibold leading-tight text-ink" title={t(e.ad)}>
                {t(e.ad)}
              </h3>
              <p className="mt-1">
                <DogrulamaRozeti dogru={dogrulanmisMi(e)} />
              </p>
            </div>
          </div>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-secondary">{t(e.aciklama)}</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={acik === e.id}
              onClick={() => setAcik((a) => (a === e.id ? null : e.id))}
              className="-ml-1 flex items-center gap-0.5 rounded-control px-1 py-0.5 text-[11px] font-medium text-ink-muted hover:bg-hover hover:text-ink"
            >
              <ChevronRight
                className={cn('h-3.5 w-3.5 transition-transform duration-150', acik === e.id && 'rotate-90')}
                strokeWidth={1.9}
                aria-hidden="true"
              />
              {t('{sayi} blok', { sayi: e.komutlar.length })}
            </button>
            {dugme(e)}
          </div>
          {acik === e.id && (
            <div className="mt-2 rounded-control bg-inset p-2">
              <BlokOnizlemesi eklenti={e} />
              <p className="mt-2 truncate font-mono text-[10.5px] text-ink-muted" title={kutuphaneAdi(e)}>
                {t('Kütüphane: {kutuphane}', { kutuphane: kutuphaneAdi(e) })}
              </p>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

export default EklentiListesi
