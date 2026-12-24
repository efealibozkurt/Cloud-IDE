import { useEffect, useRef, useState, type ReactElement } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown } from 'lucide-react'
import { isLocalProvider, providerList, type AIProviderId, type CustomAIProvider, type ReasoningEffort } from '@shared/types'
import { useT } from '../../i18n'
import { BrandLogo } from '../common/BrandLogo'
import { SECICI_SINIFI } from '../common/Tus'
import { cn } from '../../utils/cn'

const MUHAKEME_SECENEKLERI: Array<{ id: ReasoningEffort; ad: string; aciklama: string }> = [
  { id: 'low', ad: 'Hızlı', aciklama: 'Düşük Muhakeme: Hızlı ve doğrudan kod odaklı yanıt.' },
  { id: 'medium', ad: 'Dengeli', aciklama: 'Orta Muhakeme: Dengeli mimari ve donanım açıklaması.' },
  { id: 'high', ad: 'Derin', aciklama: 'Yüksek Muhakeme: Derin donanım, register ve bellek analizi.' }
]

interface Props {
  saglayici: AIProviderId
  ozelSaglayicilar?: CustomAIProvider[]
  model: string
  modeller: string[]
  yukleniyor: boolean
  anahtarVar: boolean
  anahtarliSaglayicilar: AIProviderId[]
  muhakeme: ReasoningEffort
  disabled: boolean
  onSaglayici: (id: AIProviderId) => void
  onModel: (model: string) => void
  onMuhakeme: (duzey: ReasoningEffort) => void
}

/**
 * Sağlayıcı + model + düşünme düzeyi seçicisi.
 * Tetikleyicide ve sağlayıcı listesinde doğrulanmış resmi marka SVG'leri (`BrandLogo`) gösterilir.
 */
function ModelSecici(p: Props): ReactElement {
  const t = useT()
  const [acik, setAcik] = useState(false)
  const kapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!acik) return
    const disTik = (e: MouseEvent): void => {
      if (!kapRef.current?.contains(e.target as Node)) setAcik(false)
    }
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setAcik(false)
    }
    document.addEventListener('mousedown', disTik)
    document.addEventListener('keydown', tus)
    return () => {
      document.removeEventListener('mousedown', disTik)
      document.removeEventListener('keydown', tus)
    }
  }, [acik])

  const saglayicilar = providerList(p.ozelSaglayicilar)
  const aktifSaglayici = saglayicilar.find((s) => s.id === p.saglayici)
  const saglayiciAdi = aktifSaglayici?.name ?? p.saglayici
  const modelSecenekleri = p.model && !p.modeller.includes(p.model) ? [p.model, ...p.modeller] : p.modeller
  const duzey = MUHAKEME_SECENEKLERI.find((x) => x.id === p.muhakeme) ?? MUHAKEME_SECENEKLERI[1]
  const kisaModel = p.model ? p.model.slice(p.model.lastIndexOf('/') + 1) : t('Model seçin')

  return (
    <div ref={kapRef} className="mr-auto flex min-w-0">
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        aria-expanded={acik}
        aria-label={t('Model ve düşünme düzeyi')}
        title={`${saglayiciAdi} · ${p.model || t('Model seçin')}`}
        className="flex h-6 min-w-0 max-w-[220px] items-center gap-1.5 rounded-control px-1.5 text-[11.5px] transition-colors hover:bg-hover"
      >
        <BrandLogo id={p.saglayici} size={13} label={saglayiciAdi} className="text-ink-secondary" />
        <span className="truncate font-medium text-ink">{kisaModel}</span>
        {p.anahtarVar ? (
          <span className="shrink-0 text-[10.5px] text-ink-muted">{t(duzey.ad)}</span>
        ) : (
          <span className="shrink-0 text-[10.5px] font-medium text-status-warn">{t('anahtar yok')}</span>
        )}
        <ChevronDown className="h-3 w-3 shrink-0 text-ink-muted" />
      </button>

      <AnimatePresence>
        {acik && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 bottom-full z-40 mb-2 rounded-panel border border-strong bg-elevated p-3 text-[12px] text-ink-secondary shadow-popover"
          >
            <div className="mb-1.5 text-[11px] font-medium text-ink-muted">{t('Sağlayıcı')}</div>
            <div className="grid max-h-40 grid-cols-1 gap-0.5 overflow-y-auto rounded-control border border-hairline bg-inset p-1">
              {saglayicilar.map((s) => {
                const secili = s.id === p.saglayici
                const hazir = isLocalProvider(s.id) || p.anahtarliSaglayicilar.includes(s.id)
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={p.disabled}
                    onClick={() => p.onSaglayici(s.id)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[12px] transition-colors disabled:opacity-45',
                      secili ? 'bg-accent-soft font-medium text-ink' : 'text-ink-secondary hover:bg-hover hover:text-ink'
                    )}
                  >
                    <BrandLogo id={s.id} size={15} label={s.name} className="text-ink" />
                    <span className="min-w-0 flex-1 truncate">{s.name}</span>
                    {!hazir && <span className="shrink-0 text-[10px] text-status-warn">{t('anahtar yok')}</span>}
                    {secili && <Check className="h-3.5 w-3.5 shrink-0 text-accent-text" strokeWidth={2.2} />}
                  </button>
                )
              })}
            </div>

            <label className="mt-3 block">
              <span className="text-[11px] font-medium text-ink-muted">{t('Model')}</span>
              <select
                value={p.model}
                onChange={(e) => p.onModel(e.target.value)}
                disabled={p.disabled || p.yukleniyor || modelSecenekleri.length === 0}
                aria-label={t('Model')}
                className={cn(SECICI_SINIFI, 'mt-1 w-full font-mono text-[11.5px]')}
              >
                {modelSecenekleri.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            {p.yukleniyor && <p className="mt-1 text-[11px] text-ink-muted">{t('Modeller listeleniyor…')}</p>}
            {!p.anahtarVar && (
              <p className="mt-2 text-[11px] leading-relaxed text-status-warn">
                {t('API anahtarı yok. Ayarlar › Yapay zekâ bölümünden ekleyin.')}
              </p>
            )}

            <p className="mt-3 text-[11px] font-medium text-ink-muted">{t('Düşünme düzeyi')}</p>
            <div
              role="radiogroup"
              aria-label={t('Düşünme düzeyi')}
              className="mt-1 grid grid-cols-3 gap-0.5 rounded-control border border-hairline bg-inset p-0.5"
            >
              {MUHAKEME_SECENEKLERI.map((x) => {
                const aktif = p.muhakeme === x.id
                return (
                  <button
                    key={x.id}
                    type="button"
                    role="radio"
                    aria-checked={aktif}
                    onClick={() => p.onMuhakeme(x.id)}
                    disabled={p.disabled}
                    title={t(x.aciklama)}
                    className={cn(
                      'rounded-[4px] py-1 text-[11.5px] font-medium transition-colors disabled:opacity-50',
                      aktif ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink-secondary'
                    )}
                  >
                    {t(x.ad)}
                  </button>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default ModelSecici
