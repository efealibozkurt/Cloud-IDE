import { useEffect, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { PackagePlus, X } from 'lucide-react'
import type { SimulasyonModeli } from '@shared/simulasyonModelleri'
import { useT } from '../../i18n'
import { Tus } from '../common/Tus'

export type ModelKurulumKarari = 'ikisi' | 'yalniz' | 'iptal'

interface Props {
  kutuphaneAdi: string
  model: SimulasyonModeli
  onKarar: (karar: ModelKurulumKarari) => void
}

/**
 * Kütüphane kurulurken eşleşen simülasyon modeli henüz kurulu değilse sorulur.
 * "İkisini de kur" seçilirse kütüphane ve model birlikte indirilir.
 */
function ModelKurulumOnayi({ kutuphaneAdi, model, onKarar }: Props): ReactElement {
  const t = useT()

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onKarar('iptal')
      }
    }
    window.addEventListener('keydown', tus, true)
    return () => window.removeEventListener('keydown', tus, true)
  }, [onKarar])

  return (
    <div
      className="cloud-modal-scrim fixed inset-0 z-[90] flex items-center justify-center px-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onKarar('iptal')
      }}
    >
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-label={t('Simülatör modeli de indirilsin mi?')}
        initial={{ opacity: 0, scale: 0.96, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md overflow-hidden rounded-modal border border-strong bg-elevated shadow-modal"
      >
        <div className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <PackagePlus className="h-4 w-4 shrink-0 text-accent-text" strokeWidth={1.8} />
            <h3 className="text-[13.5px] font-semibold text-ink">{t('Simülatör modeli de indirilsin mi?')}</h3>
          </div>
          <button
            type="button"
            onClick={() => onKarar('iptal')}
            aria-label={t('Kapat')}
            className="flex h-7 w-7 items-center justify-center rounded-control text-ink-muted hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2 px-4 py-3 text-[12px] leading-relaxed text-ink-secondary">
          <p>
            <strong className="font-semibold text-ink">{kutuphaneAdi}</strong> {t('kütüphanesi kurulacak.')}
          </p>
          <p>
            {t('Bu kütüphane için bir simülatör modeli var:')}{' '}
            <strong className="font-semibold text-accent-text">{t(model.ad)}</strong>
          </p>
          <p className="rounded-control border border-hairline bg-inset px-2.5 py-2 text-[11.5px] text-ink-muted">
            {t(model.aciklama)}
          </p>
          <p className="text-[11.5px] text-ink-muted">
            {t('“İkisini de kur” dersen kütüphane ve model birlikte indirilir; model sağ panelde bileşen olarak kullanılabilir.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-hairline bg-chrome px-4 py-2.5">
          <Tus onClick={() => onKarar('iptal')}>{t('Vazgeç')}</Tus>
          <Tus onClick={() => onKarar('yalniz')}>{t('Yalnız kütüphane')}</Tus>
          <Tus tur="birincil" onClick={() => onKarar('ikisi')} autoFocus>
            {t('İkisini de kur')}
          </Tus>
        </div>
      </motion.div>
    </div>
  )
}

export default ModelKurulumOnayi
