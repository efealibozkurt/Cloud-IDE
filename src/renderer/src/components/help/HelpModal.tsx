import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { Search, X } from 'lucide-react'
import { surumAdiBul } from '@shared/surumAdlari'
import { useYardim } from '../../state/HelpContext'
import { YARDIM_KONULARI, type YardimKonuId } from './yardimKonulari'
import { YARDIM_KONULARI_EN } from './yardimKonulariEn'
import { GIRDI_SINIFI, Kbd, Tus } from '../common/Tus'
import { useI18n } from '../../i18n'
import { cn } from '../../utils/cn'

interface HelpModalProps {
  baslangicKonusu?: YardimKonuId
  surum: string
  onClose: () => void
}

function sadelestir(m: string): string {
  return m.toLocaleLowerCase('tr-TR').replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c] ?? c)
}

function HelpModal({ baslangicKonusu, surum, onClose }: HelpModalProps): ReactElement {
  const [secili, setSecili] = useState<YardimKonuId>(baslangicKonusu ?? 'baslangic')
  const [arama, setArama] = useState('')
  const icerikRef = useRef<HTMLDivElement>(null)
  const { turuBaslat, sorunBildirAc, kurulumAc } = useYardim()
  const { t, dil } = useI18n()
  const tumKonular = dil === 'en' ? YARDIM_KONULARI_EN : YARDIM_KONULARI

  const konular = useMemo(() => {
    const q = sadelestir(arama.trim())
    if (!q) return tumKonular
    return tumKonular.filter((k) => sadelestir(`${k.baslik} ${k.ozet} ${k.anahtarlar}`).includes(q))
  }, [arama, tumKonular])

  const konu = tumKonular.find((k) => k.id === secili) ?? tumKonular[0]

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [onClose])

  useEffect(() => {
    icerikRef.current?.scrollTo({ top: 0 })
  }, [secili])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="cloud-modal-scrim fixed inset-0 z-[65] flex items-center justify-center p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label={t('Yardım ve rehber')}
        className="flex h-full max-h-[650px] w-full max-w-3xl overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        <nav aria-label={t('Yardım konuları')} className="flex w-60 shrink-0 flex-col border-r border-hairline bg-chrome">
          <div className="border-b border-hairline p-2.5">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted" />
              <input
                value={arama}
                onChange={(e) => setArama(e.target.value)}
                placeholder={t('Yardımda ara…')}
                aria-label={t('Yardımda ara')}
                autoFocus
                className={cn(GIRDI_SINIFI, 'w-full pl-8')}
              />
            </div>
          </div>
          <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-1.5">
            {konular.length === 0 && (
              <li className="px-3 py-4 text-[12px] text-ink-muted">
                {t('Sonuç yok. Başka bir kelime deneyin (ör. “port”, “geri al”, “kütüphane”).')}
              </li>
            )}
            {konular.map((k) => {
              const aktif = k.id === secili
              return (
                <li key={k.id}>
                  <button
                    type="button"
                    onClick={() => setSecili(k.id)}
                    aria-current={aktif}
                    className={cn(
                      'relative block w-full rounded-control px-3 py-2 text-left transition-colors',
                      aktif ? 'bg-accent-soft text-ink' : 'text-ink-secondary hover:bg-hover hover:text-ink'
                    )}
                  >
                    {aktif && <span className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded-full bg-accent" />}
                    <span className={cn('block text-[12.5px]', aktif ? 'font-semibold text-ink' : 'font-medium')}>{k.baslik}</span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-ink-muted">{k.ozet}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="space-y-1.5 border-t border-hairline p-2.5">
            <Tus onClick={turuBaslat} className="w-full justify-start">
              {t('Başlangıç turunu yeniden izle')}
            </Tus>
            <Tus onClick={() => kurulumAc(false)} className="w-full justify-start">
              {t('Kurulum sihirbazını aç')}
            </Tus>
            <Tus onClick={sorunBildirAc} className="w-full justify-start">
              {t('Sorun bildir')}
            </Tus>
          </div>
          <div className="px-3 pb-2.5 text-[10.5px] leading-relaxed text-ink-muted">
            <span className="font-mono">Cloud IDE v{surum} {surumAdiBul(surum).ad}</span> · GPL-3.0
            <div className="mt-1 flex items-center gap-1">
              <span>{t('Yardımı açmak/kapatmak için')}</span>
              <Kbd>F1</Kbd>
            </div>
          </div>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col bg-surface">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-hairline px-5">
            <h2 className="truncate text-[14.5px] font-semibold tracking-[-0.015em] text-ink">{konu.baslik}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('Kapat')}
              className="flex h-7 w-7 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink"
            >
              <X className="h-4 w-4" strokeWidth={1.85} />
            </button>
          </div>
          <div ref={icerikRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-ink-secondary">
            {konu.icerik()}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default HelpModal
