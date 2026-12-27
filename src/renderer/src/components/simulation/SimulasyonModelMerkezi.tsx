import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { CheckCircle2, Cpu, Download, PackagePlus, X } from 'lucide-react'
import { SIMULASYON_MODEL_KATALOGU, type SimulasyonModeli } from '@shared/simulasyonModelleri'
import { useT } from '../../i18n'
import { useToast } from '../../state/ToastContext'
import { useSimulasyonModelleri } from '../../state/SimulasyonModelContext'
import { Led, Tus } from '../common/Tus'
import { cn } from '../../utils/cn'

interface Props {
  onKapat: () => void
}

/**
 * Simülatör Model Merkezi: uygulamayla gelen model kataloğunu listeler; tek tıkla
 * model (ve gerekiyorsa kütüphanesi) indirilir. Kurulan modeller sağ panelde
 * bileşen düğmesi olarak belirir.
 */
function SimulasyonModelMerkezi({ onKapat }: Props): ReactElement {
  const t = useT()
  const { toastGoster } = useToast()
  const { durumlar, kuruluIdler, modelKur, modelKaldir, yenile } = useSimulasyonModelleri()
  const [kuruluKutuphaneler, setKuruluKutuphaneler] = useState<Set<string> | null>(null)
  const [mesgul, setMesgul] = useState<string | null>(null)

  useEffect(() => {
    let iptal = false
    window.api.arduinoCli
      .listLibraries()
      .then((liste) => {
        if (!iptal) setKuruluKutuphaneler(new Set(liste.map((k) => k.name.trim().toLowerCase())))
      })
      .catch(() => {
        if (!iptal) setKuruluKutuphaneler(new Set())
      })
    void yenile()
    return () => {
      iptal = true
    }
  }, [yenile])

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !mesgul) {
        e.preventDefault()
        e.stopPropagation()
        onKapat()
      }
    }
    window.addEventListener('keydown', tus, true)
    return () => window.removeEventListener('keydown', tus, true)
  }, [onKapat, mesgul])

  const katalog = useMemo(() => {
    if (durumlar.length > 0) return durumlar.map((d) => d.model)
    return SIMULASYON_MODEL_KATALOGU
  }, [durumlar])

  const kutuphaneKuruluMu = (ad: string): boolean =>
    kuruluKutuphaneler === null ? false : kuruluKutuphaneler.has(ad.trim().toLowerCase())

  const indir = async (model: SimulasyonModeli): Promise<void> => {
    setMesgul(model.id)
    try {
      const sonuc = await modelKur(model.id)
      if (sonuc.kutuphaneKuruldu && sonuc.kutuphaneAdi) {
        toastGoster(t('{model} ve {lib} indirildi', { model: model.ad, lib: sonuc.kutuphaneAdi }), 'basari')
      } else {
        toastGoster(t('{model} indirildi; sağ panelde kullanabilirsin', { model: model.ad }), 'basari')
      }
      const liste = await window.api.arduinoCli.listLibraries().catch(() => [])
      setKuruluKutuphaneler(new Set(liste.map((k) => k.name.trim().toLowerCase())))
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('{model} indirilemedi', { model: model.ad }), 'hata')
    } finally {
      setMesgul(null)
    }
  }

  const kaldir = async (model: SimulasyonModeli): Promise<void> => {
    if (!window.confirm(t('“{model}” simülatör modeli kaldırılsın mı?', { model: model.ad }))) return
    setMesgul(model.id)
    try {
      await modelKaldir(model.id)
      toastGoster(t('{model} modeli kaldırıldı', { model: model.ad }), 'basari')
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('{model} modeli kaldırılamadı', { model: model.ad }), 'hata')
    } finally {
      setMesgul(null)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="cloud-modal-scrim fixed inset-0 z-[80] flex items-center justify-center p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !mesgul) onKapat()
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label={t('Simülatör Model Merkezi')}
        className="flex max-h-[84vh] w-full max-w-3xl flex-col overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-hairline bg-chrome px-4">
          <div className="flex min-w-0 items-center gap-2">
            <PackagePlus className="h-4 w-4 shrink-0 text-accent-text" strokeWidth={1.8} />
            <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{t('Simülatör Model Merkezi')}</h2>
            <span className="truncate text-[11px] text-ink-muted">{t('Tek tıkla model indir, sağ panelde kullan')}</span>
          </div>
          <button
            type="button"
            onClick={onKapat}
            disabled={Boolean(mesgul)}
            aria-label={t('Kapat')}
            className="flex h-7 w-7 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink disabled:opacity-40"
          >
            <X className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <p className="mb-3 px-1 text-[11.5px] leading-relaxed text-ink-muted">
            {t('Bir model indirdiğinde sağ panelde bileşen düğmesi olarak görünür. Kütüphane gereken modellerde kütüphane de otomatik indirilir.')}
          </p>
          <ul className="space-y-2">
            {katalog.map((model) => {
              const kurulu = kuruluIdler.has(model.id)
              const kutuphane = model.kutuphaneler?.[0]
              const kutuphaneVar = kutuphane ? kutuphaneKuruluMu(kutuphane) : true
              const buMesgul = mesgul === model.id
              return (
                <li
                  key={model.id}
                  className="rounded-control border border-hairline bg-elevated px-3 py-2.5 transition-colors hover:border-strong"
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-hairline bg-inset"
                      style={{ color: model.renk ?? 'var(--accent-text)' }}
                    >
                      {kurulu ? <CheckCircle2 className="h-4 w-4" /> : <Cpu className="h-4 w-4" strokeWidth={1.8} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[12.5px] font-semibold text-ink">{model.ad}</span>
                        <span className="rounded-full border border-hairline bg-inset px-1.5 py-0.5 text-[9.5px] text-ink-muted">
                          {t('Sensör')}
                        </span>
                        {kutuphane && (
                          <span
                            className={cn(
                              'rounded-full border px-1.5 py-0.5 text-[9.5px]',
                              kutuphaneVar
                                ? 'border-status-ok/40 bg-status-ok-soft text-status-ok'
                                : 'border-status-warn/40 bg-status-warn-soft text-status-warn'
                            )}
                          >
                            {t('Kütüphane')}: {kutuphane} · {kutuphaneVar ? t('kurulu') : t('birlikte indirilir')}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-ink-secondary">{model.aciklama}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {kurulu ? (
                          <>
                            <Led metin={t('Kurulu')} baslik={t('Bu model simülatörde kullanılabilir')} />
                            <Tus
                              tur="tehlike"
                              onClick={() => void kaldir(model)}
                              disabled={mesgul !== null}
                              className="h-6 px-2 text-[11px]"
                            >
                              {t('Kaldır')}
                            </Tus>
                          </>
                        ) : (
                          <Tus
                            tur="birincil"
                            onClick={() => void indir(model)}
                            disabled={mesgul !== null}
                            className="h-6 px-2 text-[11px]"
                          >
                            <Download className="h-3 w-3" />
                            {buMesgul
                              ? t('İndiriliyor…')
                              : kutuphane && !kutuphaneVar
                                ? t('Kütüphane + modeli indir')
                                : t('Modeli indir')}
                          </Tus>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default SimulasyonModelMerkezi
