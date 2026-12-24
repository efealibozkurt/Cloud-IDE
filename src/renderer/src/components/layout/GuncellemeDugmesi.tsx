import { useEffect, useRef, useState, type ReactElement } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Download, RotateCw, ArrowUpCircle } from 'lucide-react'
import { useGuncelleme } from '../../hooks/useGuncelleme'
import { Tus } from '../common/Tus'
import { useT } from '../../i18n'

/** Üst çubukta yeni sürüm varsa beliren güncelleme düğmesi ve onay popover'ı. */
function GuncellemeDugmesi(): ReactElement | null {
  const t = useT()
  const g = useGuncelleme()
  const [acik, setAcik] = useState(false)
  const kapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!acik) return
    const disari = (e: MouseEvent): void => {
      if (kapRef.current && !kapRef.current.contains(e.target as Node)) setAcik(false)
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

  if (g.durum !== 'var' && g.durum !== 'indiriliyor' && g.durum !== 'hazir') return null

  const etiket =
    g.durum === 'hazir'
      ? t('Kurmaya hazır')
      : g.durum === 'indiriliyor'
        ? t('İndiriliyor %{n}', { n: g.yuzde ?? 0 })
        : `${t('Yeni sürüm')} ${g.surum ?? ''}`.trim()

  return (
    <div ref={kapRef} className="relative shrink-0 whitespace-nowrap">
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        aria-expanded={acik}
        title={t('Uygulama güncellemesi')}
        className="inline-flex h-[30px] items-center gap-1.5 rounded-[7px] border border-accent-border bg-accent-soft px-2.5 text-[11.5px] font-medium text-accent-text transition-colors duration-150 hover:brightness-110"
      >
        {g.durum === 'indiriliyor' ? (
          <RotateCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : g.durum === 'hazir' ? (
          <ArrowUpCircle className="h-3.5 w-3.5 text-status-ok" aria-hidden="true" />
        ) : (
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span className="tabular-nums">{etiket}</span>
      </button>

      <AnimatePresence>
        {acik && (
          <motion.div
            role="dialog"
            aria-label={t('Güncelleme')}
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-1rem)] origin-top-right rounded-[10px] border border-strong bg-elevated p-4 shadow-popover"
          >
            <p className="text-[11px] font-medium text-ink-muted">{t('Uygulama güncellemesi')}</p>
            <h3 className="mt-0.5 text-[14px] font-semibold text-ink">Cloud IDE {g.surum}</h3>

            {g.notlar && (
              <p className="mt-2.5 max-h-44 overflow-y-auto whitespace-pre-wrap text-[12px] leading-relaxed text-ink-secondary [overflow-wrap:anywhere]">
                {g.notlar}
              </p>
            )}

            {g.durum === 'indiriliyor' && (
              <div className="mt-3">
                <div className="h-1.5 overflow-hidden rounded-full bg-hover">
                  <div className="h-full bg-accent transition-[width] duration-200" style={{ width: `${g.yuzde ?? 0}%` }} />
                </div>
                <p className="mt-1.5 text-[11px] text-ink-muted">{t('İndiriliyor… uygulamayı kullanmaya devam edebilirsiniz.')}</p>
              </div>
            )}

            {g.durum === 'hazir' && (
              <p className="mt-2 text-[11.5px] leading-relaxed text-ink-muted">
                {t('Kaydedilmemiş çalışmanız varsa önce kaydedin. Uygulamayı kapattığınızda da kurulur.')}
              </p>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <Tus tur="hayalet" onClick={() => setAcik(false)}>
                {t('Sonra')}
              </Tus>
              {g.durum === 'var' && (
                <Tus tur="birincil" onClick={() => void (g.elleIndir ? window.api.updater.openReleases() : window.api.updater.download())}>
                  {g.elleIndir ? t('Sürümler sayfasını aç') : t('İndir')}
                </Tus>
              )}
              {g.durum === 'hazir' && (
                <Tus tur="birincil" onClick={() => void window.api.updater.install()}>
                  {t('Yeniden başlat ve kur')}
                </Tus>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default GuncellemeDugmesi
