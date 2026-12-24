import { useEffect, useRef, useState, type ReactElement } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { isLocalProvider, providerList, type AIProviderId, type CustomAIProvider, type ReasoningEffort } from '@shared/types'
import { modelMarkasi } from '@shared/modelMarkasi'
import { useT } from '../../i18n'
import { BrandLogo } from '../common/BrandLogo'
import { cn } from '../../utils/cn'

const MUHAKEME_SECENEKLERI: Array<{ id: ReasoningEffort; ad: string; aciklama: string }> = [
  { id: 'low', ad: 'Hızlı', aciklama: 'Düşük Muhakeme: Hızlı ve doğrudan kod odaklı yanıt.' },
  { id: 'medium', ad: 'Dengeli', aciklama: 'Orta Muhakeme: Dengeli mimari ve donanım açıklaması.' },
  { id: 'high', ad: 'Derin', aciklama: 'Yüksek Muhakeme: Derin donanım, register ve bellek analizi.' }
]

/** Bu sayıdan uzun model listelerinde arama kutusu çıkar */
const ARAMA_ESIGI = 6

interface Props {
  saglayici: AIProviderId
  ozelSaglayicilar?: CustomAIProvider[]
  model: string
  /** Seçili sağlayıcının modelleri; diğerleri açıldıkça yüklenir */
  modeller: string[]
  yukleniyor: boolean
  anahtarVar: boolean
  anahtarliSaglayicilar: AIProviderId[]
  muhakeme: ReasoningEffort
  disabled: boolean
  onSec: (saglayici: AIProviderId, model: string) => void
  onMuhakeme: (duzey: ReasoningEffort) => void
}

/** "meta/llama-3.3" → ["llama-3.3", "meta"] */
function modelAdi(model: string): [string, string | null] {
  const i = model.lastIndexOf('/')
  return i < 0 ? [model, null] : [model.slice(i + 1), model.slice(0, i)]
}

/**
 * Yazı kutusunda seçili modelin logosu ve düşünme düzeyi durur; tıklanınca sağlayıcılar ve altlarındaki
 * modeller logolarıyla listelenir, altta düşünme düzeyi seçilir.
 */
function ModelSecici(p: Props): ReactElement {
  const t = useT()
  const [acik, setAcik] = useState(false)
  const [acikSaglayici, setAcikSaglayici] = useState<AIProviderId | null>(p.saglayici)
  const [listeler, setListeler] = useState<Partial<Record<AIProviderId, string[]>>>({})
  const [arama, setArama] = useState('')
  const kapRef = useRef<HTMLDivElement>(null)
  const listeRef = useRef<HTMLUListElement>(null)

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

  const hazirMi = (id: AIProviderId): boolean =>
    (id === p.saglayici && p.anahtarVar) || isLocalProvider(id) || p.anahtarliSaglayicilar.includes(id)
  // Seçili sağlayıcı en üstte, ardından kullanıma hazır olanlar
  const sira = (id: AIProviderId): number => (id === p.saglayici ? 2 : hazirMi(id) ? 1 : 0)
  const saglayicilar = [...providerList(p.ozelSaglayicilar)].sort((a, b) => sira(b.id) - sira(a.id))

  // Açılan sağlayıcıyı listenin başına kaydır ki modelleri görünsün
  useEffect(() => {
    if (!acik) return
    listeRef.current?.querySelector('[data-genis="true"]')?.scrollIntoView({ block: 'start' })
  }, [acik, acikSaglayici, listeler])
  const saglayiciAdi = saglayicilar.find((s) => s.id === p.saglayici)?.name ?? p.saglayici
  const marka = modelMarkasi(p.model, p.saglayici)
  const duzey = MUHAKEME_SECENEKLERI.find((x) => x.id === p.muhakeme) ?? MUHAKEME_SECENEKLERI[1]

  const saglayiciAc = (id: AIProviderId): void => {
    setArama('')
    setAcikSaglayici((onceki) => (onceki === id ? null : id))
    if (id === p.saglayici || listeler[id]) return
    void window.api.chat
      .getProviderModels(id)
      .then((liste) => setListeler((l) => ({ ...l, [id]: liste })))
      .catch(() => setListeler((l) => ({ ...l, [id]: [] })))
  }

  const ac = (): void => {
    setAcik((a) => !a)
    setAcikSaglayici(p.saglayici)
    setArama('')
  }

  return (
    <div ref={kapRef} className="mr-auto flex">
      <button
        type="button"
        onClick={ac}
        aria-expanded={acik}
        aria-label={t('Model ve düşünme düzeyi')}
        title={`${p.model || t('Model seçin')} · ${saglayiciAdi} · ${t(duzey.ad)}${p.anahtarVar ? '' : ` · ${t('anahtar yok')}`}`}
        className={cn(
          'relative flex h-7 items-center gap-1.5 rounded-control border pl-1.5 pr-1 transition-colors hover:bg-hover',
          acik ? 'border-accent-border bg-accent-soft' : 'border-hairline bg-elevated'
        )}
      >
        <BrandLogo id={marka.id} size={16} label={marka.ad} className="text-ink" />
        <span className="text-[11px] font-medium text-ink-secondary">{t(duzey.ad)}</span>
        <ChevronDown className="h-3 w-3 text-ink-muted" />
        {!p.anahtarVar && (
          <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-status-warn" aria-hidden="true" />
        )}
      </button>

      <AnimatePresence>
        {acik && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 bottom-full z-40 mb-2 flex max-h-[min(480px,calc(100vh-210px))] flex-col overflow-hidden rounded-panel border border-strong bg-elevated text-[12px] text-ink-secondary shadow-popover"
          >
            {/* Seçili model */}
            <div className="flex shrink-0 items-center gap-2.5 border-b border-hairline px-3 py-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-hairline bg-inset">
                <BrandLogo id={marka.id} size={20} label={marka.ad} className="text-ink" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-semibold text-ink [overflow-wrap:anywhere]">
                  {p.model || t('Model seçin')}
                </span>
                <span className="block truncate text-[11px] text-ink-muted">{saglayiciAdi}</span>
              </span>
            </div>

            <ul ref={listeRef} className="min-h-0 flex-1 overflow-y-auto px-1 py-1">
              {saglayicilar.map((s) => {
                const genis = acikSaglayici === s.id
                const hazir = hazirMi(s.id)
                const liste = s.id === p.saglayici ? p.modeller : listeler[s.id]
                const tumu = s.id === p.saglayici && p.model && !p.modeller.includes(p.model) ? [p.model, ...p.modeller] : liste
                const q = arama.trim().toLowerCase()
                const gorunen = tumu?.filter((m) => m.toLowerCase().includes(q))
                return (
                  <li key={s.id} data-genis={genis}>
                    <button
                      type="button"
                      onClick={() => saglayiciAc(s.id)}
                      aria-expanded={genis}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-control px-2 py-1.5 text-left transition-colors hover:bg-hover',
                        genis && 'text-ink'
                      )}
                    >
                      <BrandLogo id={s.id} size={17} label={s.name} className="text-ink" />
                      <span className={cn('min-w-0 flex-1 truncate', genis && 'font-semibold')}>{s.name}</span>
                      {!hazir && <span className="shrink-0 text-[11px] text-status-warn">{t('anahtar yok')}</span>}
                      {s.id === p.saglayici && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent-text" aria-hidden="true" />}
                      <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform', !genis && '-rotate-90')} />
                    </button>

                    {genis && (
                      <div className="mb-1 ml-[18px] border-l border-hairline pl-1.5">
                        {!hazir && (
                          <p className="px-2 py-1 text-[11px] leading-relaxed text-status-warn">
                            {t('API anahtarı yok. Ayarlar › Yapay zekâ bölümünden ekleyin.')}
                          </p>
                        )}
                        {tumu && tumu.length > ARAMA_ESIGI && (
                          <label className="relative mb-1 block">
                            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-ink-muted" />
                            <input
                              value={arama}
                              onChange={(e) => setArama(e.target.value)}
                              placeholder={t('Model ara…')}
                              aria-label={t('Model ara…')}
                              className="h-7 w-full rounded-control border border-hairline bg-inset pl-7 pr-2 text-[11.5px] text-ink outline-none placeholder:text-ink-muted focus:border-accent-text"
                            />
                          </label>
                        )}
                        {!tumu || (s.id === p.saglayici && p.yukleniyor) ? (
                          <p className="px-2 py-1.5 text-[11px] text-ink-muted">{t('Modeller listeleniyor…')}</p>
                        ) : gorunen && gorunen.length === 0 ? (
                          <p className="px-2 py-1.5 text-[11px] text-ink-muted">
                            {tumu.length === 0 ? t('Model bulunamadı.') : t('Eşleşen model yok.')}
                          </p>
                        ) : (
                          <ul role="listbox" aria-label={s.name}>
                            {gorunen?.map((m) => {
                              const secili = s.id === p.saglayici && m === p.model
                              const aile = modelMarkasi(m, s.id)
                              const [ad, kaynak] = modelAdi(m)
                              return (
                                <li key={m} role="option" aria-selected={secili}>
                                  <button
                                    type="button"
                                    disabled={p.disabled}
                                    title={m}
                                    onClick={() => {
                                      p.onSec(s.id, m)
                                      setAcik(false)
                                    }}
                                    className={cn(
                                      'flex w-full items-center gap-2.5 rounded-control px-2 py-1.5 text-left transition-colors disabled:opacity-45',
                                      secili ? 'bg-accent-soft font-medium text-ink' : 'hover:bg-hover hover:text-ink'
                                    )}
                                  >
                                    <BrandLogo id={aile.id} size={15} label={aile.ad} className="text-ink" />
                                    <span className="min-w-0 flex-1 truncate">{ad}</span>
                                    {kaynak && <span className="shrink-0 text-[11px] text-ink-muted">{kaynak}</span>}
                                    {secili && <Check className="h-3.5 w-3.5 shrink-0 text-accent-text" strokeWidth={2.2} />}
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>

            <div className="shrink-0 border-t border-hairline p-2">
              <p className="mb-1 px-1 text-[11px] font-medium text-ink-muted">{t('Düşünme düzeyi')}</p>
              <div
                role="radiogroup"
                aria-label={t('Düşünme düzeyi')}
                className="grid grid-cols-3 gap-0.5 rounded-control border border-hairline bg-inset p-0.5"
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
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default ModelSecici
