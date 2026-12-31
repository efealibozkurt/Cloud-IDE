import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, X } from 'lucide-react'
import { asciiAd, SERI_UYELERI, turkceKoduCevir, TURKCE_SOZLUK } from '@shared/turkceKod'
import { blokDosyasiOku, blokSatiriniAyir } from '@shared/bloktanKod'
import { gecerliEklentiler } from '@shared/eklenti'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'
import RenkliKod from '../blocks/RenkliKod'
import { eklentiAdRenkleri, kodParcalari } from '../blocks/kodRenkleri'
import TurkBayragi from '../common/TurkBayragi'
import { BrandLogo } from '../common/BrandLogo'

interface Sozcuk {
  turkce: string
  cpp: string
  /** Geçtiği satırlar (0'dan) */
  satirlar: number[]
}

/** Bu programda çevrilen kelimeler, ilk geçtikleri sırayla; yorum ve metinlerdekiler sayılmaz */
function cevrilenKelimeler(satirlar: string[]): Sozcuk[] {
  const bulunan = new Map<string, Sozcuk>()
  satirlar.forEach((satir, i) => {
    const parcalar = kodParcalari(satir)
    parcalar.forEach((p, j) => {
      if (p.grup === 'yorum' || p.grup === 'yazi') return
      const uye = parcalar[j - 1]?.metin === '.'
      const sozluk = uye ? SERI_UYELERI : TURKCE_SOZLUK
      const cpp = Object.hasOwn(sozluk, p.metin) ? sozluk[p.metin] : undefined
      if (!cpp || cpp === p.metin || cpp === asciiAd(p.metin)) return
      const sozcuk = bulunan.get(p.metin) ?? { turkce: p.metin, cpp, satirlar: [] }
      sozcuk.satirlar.push(i)
      bulunan.set(p.metin, sozcuk)
    })
  })
  return [...bulunan.values()]
}

/** Türkçe kodu, derleyiciye giden C++ karşılığını ve kelime kelime sözlüğünü yan yana gösterir */
function CppKarsiligiModal({ kaynak, onClose }: { kaynak: string; onClose: () => void }): ReactElement {
  const t = useT()
  const [vurgulu, setVurgulu] = useState<string | null>(null)
  const { satirlar, sozcukler, adRenkleri } = useMemo(() => {
    // Blok projesinin dosyasındaki blok kaydı kod değildir
    const govde = (blokSatiriniAyir(kaynak)?.govde ?? kaynak).trimEnd()
    const turkce = govde.split('\n')
    const cpp = turkceKoduCevir(govde).kod.split('\n')
    return {
      satirlar: turkce.map((satir, i) => ({ turkce: satir, cpp: cpp[i] ?? '' })),
      sozcukler: cevrilenKelimeler(turkce),
      adRenkleri: eklentiAdRenkleri(gecerliEklentiler(blokDosyasiOku(kaynak)?.durum.eklentiler))
    }
  }, [kaynak])
  const vurguluSatirlar = new Set(sozcukler.find((s) => s.turkce === vurgulu)?.satirlar)

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [onClose])

  const sutunBasligi = 'sticky top-0 z-10 border-b border-hairline bg-surface px-3 py-2 text-left font-sans text-[12px] font-semibold text-ink'

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('C++ karşılığı')}
        onMouseDown={(e) => e.stopPropagation()}
        className="flex h-full max-h-[680px] w-full max-w-6xl flex-col overflow-hidden rounded-[10px] border border-strong bg-elevated shadow-popover"
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-hairline px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-ink">{t('Kodun C++ karşılığı')}</h2>
            <p className="mt-0.5 text-[12px] text-ink-secondary">
              {t('Karta yüklemeden önce her satır Arduino C++ diline çevrilir. Aynı numaralı satırlar aynı işi yapar.')}
            </p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label={t('Kapat')}
            title={t('Kapat')}
            className="flex h-7 w-7 items-center justify-center rounded-control text-ink-muted hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="min-h-0 min-w-0 flex-1 overflow-auto bg-inset">
            <table className="w-full table-fixed border-separate border-spacing-0 font-mono text-[12px] leading-6 text-ink">
              <thead>
                <tr>
                  <th className="sticky top-0 z-10 w-10 border-b border-hairline bg-surface" aria-label={t('Satır')} />
                  <th className={cn(sutunBasligi, 'border-r')}>
                    <span className="flex items-center gap-2">
                      <TurkBayragi />
                      {t('Senin kodun (Türkçe)')}
                    </span>
                  </th>
                  <th className={sutunBasligi}>
                    <span className="flex items-center gap-2">
                      <BrandLogo id="arduino" size={18} className="text-[#00979d]" />
                      {t('Derleyiciye giden (Arduino C++)')}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {satirlar.map((s, i) => (
                  <tr key={i} className={cn('hover:bg-hover', vurguluSatirlar.has(i) && 'bg-accent-soft')}>
                    <td className="select-none pr-2 text-right align-top text-[11px] text-ink-muted">{i + 1}</td>
                    <td className="whitespace-pre-wrap break-words border-r border-hairline px-3 align-top">
                      <RenkliKod satir={s.turkce} adRenkleri={adRenkleri} />
                    </td>
                    <td className="whitespace-pre-wrap break-words px-3 align-top">
                      <RenkliKod satir={s.cpp} adRenkleri={adRenkleri} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <aside className="flex w-60 shrink-0 flex-col border-l border-hairline bg-surface">
            <div className="shrink-0 border-b border-hairline px-3 py-2">
              <h3 className="text-[12px] font-semibold text-ink">{t('Bu programdaki kelimeler')}</h3>
              <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">{t('Üstüne gel, geçtiği satırlar işaretlensin.')}</p>
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
              {sozcukler.map((s) => (
                <li key={s.turkce}>
                  <button
                    type="button"
                    onMouseEnter={() => setVurgulu(s.turkce)}
                    onMouseLeave={() => setVurgulu(null)}
                    onFocus={() => setVurgulu(s.turkce)}
                    onBlur={() => setVurgulu(null)}
                    className="flex w-full items-center gap-1.5 rounded-control px-2 py-1 text-left font-mono text-[11.5px] hover:bg-hover"
                  >
                    <span className="min-w-0 flex-1 truncate">
                      <RenkliKod satir={s.turkce} />
                    </span>
                    <ArrowRight className="h-3 w-3 shrink-0 text-ink-muted" strokeWidth={2} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">
                      <RenkliKod satir={s.cpp} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default CppKarsiligiModal
