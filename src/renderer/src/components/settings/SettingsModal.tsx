import TurkBayragi from '../common/TurkBayragi'
import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Bot, Check, Download, HelpCircle, History, Info, Settings2, X, type LucideIcon } from 'lucide-react'
import {
  ADJUSTABLE_CONTEXT_PRESETS,
  AI_PROVIDERS,
  EDITOR_TEMALARI,
  getModelContextLimit,
  isContextAdjustable,
  isCustomProvider,
  isLocalProvider,
  MAX_CUSTOM_PROVIDERS,
  providerList,
  type AIProviderId,
  type BuiltinAIProviderId,
  type LocalToolMode
} from '@shared/types'
import { surumAdiBul } from '@shared/surumAdlari'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { useYardim } from '../../state/HelpContext'
import { useI18n, DILLER, type Dil } from '../../i18n'
import { useGuncelleme } from '../../hooks/useGuncelleme'
import { BrandLogo } from '../common/BrandLogo'
import OzelSaglayiciFormu from './OzelSaglayiciFormu'
import EgitimVerisiBolumu from './EgitimVerisiBolumu'
import { AyarBolumu, AyarSatiri, Anahtar, BIRINCIL_DUGME, GIRIS, KUCUK_DUGME, SECICI } from './AyarBilesenleri'
import { cn } from '../../utils/cn'

interface SettingsModalProps {
  onClose: () => void
}

type Sekme = 'genel' | 'ai' | 'gecmis' | 'guncelleme' | 'hakkinda'

const SEKMELER: Array<{ id: Sekme; ad: string; ozet: string; Ikon: LucideIcon }> = [
  { id: 'genel', ad: 'Genel', ozet: 'Editör görünümü', Ikon: Settings2 },
  { id: 'ai', ad: 'Yapay zekâ', ozet: 'Sağlayıcı, model, anahtar', Ikon: Bot },
  { id: 'gecmis', ad: 'Sürüm geçmişi', ozet: 'Otomatik kayıtlar', Ikon: History },
  { id: 'guncelleme', ad: 'Güncelleme', ozet: 'Yeni sürüm denetimi', Ikon: Download },
  { id: 'hakkinda', ad: 'Hakkında', ozet: 'Sürüm, yardım, bağlantılar', Ikon: Info }
]

const SEKME_ANAHTARI = 'cloud_ide_ayar_sekmesi'

const SAGLAYICI_BILGILERI: Record<BuiltinAIProviderId, { placeholder: string; aciklama?: string }> = {
  gemini: { placeholder: 'Google AI Studio API anahtarı (AIzaSy...)', aciklama: 'Google Gemini modelleri için API anahtarı.' },
  kimi: { placeholder: 'Kimi / Moonshot API anahtarı (sk-...)', aciklama: 'Kimi AI (Moonshot) modelleri için API anahtarı (platform.moonshot.ai / cn).' },
  lmstudio: { placeholder: "Yerel sunucu anahtarı veya 'lm-studio'", aciklama: 'LM Studio yerel model sunucusunu kullanır.' },
  deepseek: { placeholder: 'DeepSeek API anahtarı (sk-...)', aciklama: 'DeepSeek akıl yürütme ve kod modelleri için API anahtarı.' },
  openai: { placeholder: 'OpenAI API anahtarı (sk-...)', aciklama: 'OpenAI modelleri için API anahtarı.' },
  anthropic: { placeholder: 'Anthropic API anahtarı (sk-ant-...)', aciklama: 'Anthropic Claude modelleri için API anahtarı.' },
  nvidia: { placeholder: 'NVIDIA API anahtarı (nvapi-...)', aciklama: 'NVIDIA Build (NIM) bulut modelleri için API anahtarı ve otomatik model listeleme.' },
  ollama: { placeholder: 'Anahtar gerekmez (isteğe bağlı)', aciklama: 'Yerel Ollama sunucusunu kullanır.' },
  evren: {
    placeholder: 'EVREN API anahtarı (evren_llm_...)',
    aciklama:
      'Savunma Sanayii Başkanlığı EVREN platformu; veri yurt içinde işlenir. Anahtarı evren.ssyz.org.tr/api-keys adresinden e-Devlet ile giriş yaparak alın. İlk kullanımdan önce anahtarı evren.ssyz.org.tr/playground (Test Alanı) sayfasına girip API kullanım şartlarını kabul edin. Hafta içi 09:00–18:00 fiyatlar iki katıdır.'
  }
}

const VARSAYILAN_ADRES: Partial<Record<AIProviderId, string>> = {
  ollama: 'http://localhost:11434',
  lmstudio: 'http://localhost:1234/v1'
}

const ARAC_MODU_ADLARI: Record<LocalToolMode, string> = {
  auto: 'Otomatik (önerilen)',
  native: 'Yerel araç çağırma',
  text: 'Metin protokolü'
}

const TEMA_ONIZLEME: Record<string, string> = {
  'vs-dark': 'bg-[#111316] border-white/15',
  vs: 'bg-[#fcfcfd] border-slate-300',
  'hc-black': 'bg-black border-white/70',
  'hc-light': 'bg-white border-black/70'
}

function Secenekler<T extends string>({
  etiket,
  deger,
  secenekler,
  onSec
}: {
  etiket: string
  deger: T
  secenekler: readonly (readonly [T, ReactNode])[]
  onSec: (deger: T) => void
}): ReactElement {
  return (
    <div role="radiogroup" aria-label={etiket} className="inline-flex gap-1 rounded-[9px] border border-hairline bg-inset p-1">
      {secenekler.map(([id, ad]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={deger === id}
          onClick={() => deger !== id && onSec(id)}
          className={cn(
            'rounded-[6px] border px-3 py-1 text-[12px] font-medium transition-colors',
            deger === id ? 'secili-dugme' : 'border-transparent text-ink-muted hover:text-ink'
          )}
        >
          {ad}
        </button>
      ))}
    </div>
  )
}

function ilkSekme(): Sekme {
  try {
    const s = localStorage.getItem(SEKME_ANAHTARI)
    if (s && SEKMELER.some((x) => x.id === s)) return s as Sekme
  } catch {
    // depolama kullanılamıyorsa ilk sekme açılır
  }
  return 'genel'
}

function SettingsModal({ onClose }: SettingsModalProps): ReactElement {
  const { t, dil, setDil } = useI18n()
  const {
    state,
    setEditorFontSize,
    setEditorTheme,
    setArayuzModu,
    setKodDili,
    setYeniProjeTuru,
    setSelectedAiProvider,
    setSelectedAiModel,
    setCustomContextLimit,
    saveApiKey,
    clearApiKey,
    removeCustomProvider
  } = useAppState()
  const { toastGoster } = useToast()
  const { yardimAc, turuBaslat, sorunBildirAc } = useYardim()
  const ayarlar = state.settings
  const guncelleme = useGuncelleme()

  const [sekme, setSekme] = useState<Sekme>(ilkSekme)
  const [surum, setSurum] = useState('')
  const [gecmisOtomatik, setGecmisOtomatik] = useState(ayarlar?.historyAutoSnapshot ?? true)
  const [gecmisLimit, setGecmisLimit] = useState(ayarlar?.historyMaxAuto ?? 50)
  const [guncellemeDenetimi, setGuncellemeDenetimi] = useState(ayarlar?.autoUpdateCheck ?? true)
  const [otoDerleme, setOtoDerleme] = useState(ayarlar?.agentAutoCompile ?? true)
  const [gizliKoruma, setGizliKoruma] = useState(ayarlar?.gizliBilgiKorumasi ?? true)
  const [aracModu, setAracModu] = useState<LocalToolMode>(ayarlar?.localToolMode ?? 'auto')
  const [adresler, setAdresler] = useState<Partial<Record<AIProviderId, string>>>(ayarlar?.aiBaseUrls ?? {})

  const [secilenSaglayici, setSecilenSaglayici] = useState<AIProviderId>(ayarlar?.selectedAiProvider ?? AI_PROVIDERS[0].id)
  const [anahtarGirdisi, setAnahtarGirdisi] = useState('')
  const [kaydediliyor, setKaydediliyor] = useState(false)
  const [modeller, setModeller] = useState<string[]>([])
  const [modellerYukleniyor, setModellerYukleniyor] = useState(false)
  const [form, setForm] = useState<'yeni' | 'duzenle' | null>(null)
  const [silOnayi, setSilOnayi] = useState(false)

  const aktifModel = ayarlar?.selectedModelPerProvider?.[secilenSaglayici] ?? modeller[0] ?? ''

  useEffect(() => {
    window.api.app.getVersion().then(setSurum).catch(() => undefined)
  }, [])

  const sekmeSec = (s: Sekme): void => {
    setSekme(s)
    try {
      localStorage.setItem(SEKME_ANAHTARI, s)
    } catch {
      // oturum içi
    }
  }

  const modelleriYukle = async (provider: AIProviderId): Promise<void> => {
    setModellerYukleniyor(true)
    try {
      const liste = await window.api.chat.getProviderModels(provider)
      setModeller(liste)
      const mevcutModel = ayarlar?.selectedModelPerProvider?.[provider]
      if (liste.length > 0 && (!mevcutModel || (!isCustomProvider(provider) && !liste.includes(mevcutModel)))) {
        void setSelectedAiModel(provider, liste[0])
      }
    } catch (err) {
      console.error('Modeller getirilemedi:', err)
    } finally {
      setModellerYukleniyor(false)
    }
  }

  useEffect(() => {
    void modelleriYukle(secilenSaglayici)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secilenSaglayici])

  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  if (!ayarlar) return <></>

  const saglayiciAyarliMi = state.configuredAiProviders.includes(secilenSaglayici)
  const ozel = ayarlar.customAiProviders?.find((s) => s.id === secilenSaglayici)
  const ozelListe = ayarlar.customAiProviders ?? []
  const bilgi = isCustomProvider(secilenSaglayici) ? undefined : SAGLAYICI_BILGILERI[secilenSaglayici]
  const modelSecenekleri = aktifModel && !modeller.includes(aktifModel) ? [aktifModel, ...modeller] : modeller
  const yerel = isLocalProvider(secilenSaglayici)
  const baglamOzellestirilebilir = isContextAdjustable(secilenSaglayici)

  const saglayiciDegisti = (id: AIProviderId): void => {
    setSecilenSaglayici(id)
    setSelectedAiProvider(id)
    setAnahtarGirdisi('')
    setForm(null)
    setSilOnayi(false)
  }

  const ozelSil = async (): Promise<void> => {
    if (!silOnayi) return setSilOnayi(true)
    await removeCustomProvider(secilenSaglayici)
    setSilOnayi(false)
    setSecilenSaglayici(AI_PROVIDERS[0].id)
  }

  const anahtarKaydet = async (): Promise<void> => {
    if (!anahtarGirdisi.trim()) return
    setKaydediliyor(true)
    try {
      await saveApiKey(secilenSaglayici, anahtarGirdisi)
      setAnahtarGirdisi('')
      await modelleriYukle(secilenSaglayici)
    } finally {
      setKaydediliyor(false)
    }
  }

  const adresKaydet = async (): Promise<void> => {
    const deger = (adresler[secilenSaglayici] ?? '').trim()
    try {
      const guncel = (await window.api.settings.get()).aiBaseUrls ?? {}
      const yeni = { ...guncel }
      if (deger) yeni[secilenSaglayici] = deger
      else delete yeni[secilenSaglayici]
      await window.api.settings.set('aiBaseUrls', yeni)
      toastGoster(t('Sunucu adresi kaydedildi'), 'basari')
      await modelleriYukle(secilenSaglayici)
    } catch {
      toastGoster(t('Geçersiz adres: http:// ya da https:// ile başlamalı'), 'hata')
    }
  }

  const ayarYaz = <K extends 'historyAutoSnapshot' | 'historyMaxAuto' | 'autoUpdateCheck' | 'agentAutoCompile' | 'gizliBilgiKorumasi' | 'localToolMode'>(
    anahtar: K,
    deger: NonNullable<typeof ayarlar[K]>
  ): void => {
    void window.api.settings.set(anahtar, deger).catch(() => toastGoster(t('Ayar kaydedilemedi'), 'hata'))
  }

  const guncellemeMetni =
    guncelleme.durum === 'denetleniyor'
      ? t('Denetleniyor…')
      : guncelleme.durum === 'guncel'
        ? t('Cloud IDE güncel.')
        : guncelleme.durum === 'var'
          ? t('Yeni sürüm var: {surum} (üst çubuktan kurabilirsiniz)', { surum: guncelleme.surum ?? '' })
          : guncelleme.durum === 'indiriliyor'
            ? t('İndiriliyor %{yuzde}', { yuzde: guncelleme.yuzde ?? 0 })
            : guncelleme.durum === 'hazir'
              ? t('Güncelleme kurulmaya hazır.')
              : guncelleme.mesaj ?? ''

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.14 }}
        className="cloud-modal-scrim pointer-events-none fixed inset-0"
      />
      <motion.div
        initial={{ opacity: 1, scale: 0.98, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label={t('Uygulama ayarları')}
        className="relative isolate flex h-[min(640px,90vh)] w-full max-w-[860px] overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        <nav role="tablist" aria-label={t('Ayar konuları')} aria-orientation="vertical" className="flex w-48 shrink-0 flex-col border-r border-hairline bg-chrome">
          <div className="px-4 pb-3 pt-4 text-[14px] font-semibold tracking-[-0.015em] text-ink">{t('Ayarlar')}</div>
          <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
            {SEKMELER.map((s) => {
              const secili = s.id === sekme
              const { Ikon } = s
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={secili}
                  onClick={() => sekmeSec(s.id)}
                  className={cn(
                    'relative flex w-full items-start gap-2.5 rounded-control px-2.5 py-2 text-left transition-colors',
                    secili ? 'secili-satir' : 'text-ink-secondary hover:bg-hover hover:text-ink'
                  )}
                >
                  {secili && (
                    <motion.span
                      layoutId="settings-active-tab"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded-full bg-accent"
                    />
                  )}
                  <Ikon className={cn('mt-0.5 h-4 w-4 shrink-0', secili ? 'text-accent-text' : 'text-ink-muted')} strokeWidth={1.75} />
                  <span className="min-w-0">
                    <span className={cn('block text-[12.5px]', secili ? 'font-semibold text-ink' : 'font-medium')}>{t(s.ad)}</span>
                    <span className="mt-0.5 block truncate text-[11px] leading-snug text-ink-muted">{t(s.ozet)}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-hairline px-5">
            <h2 className="text-[14.5px] font-semibold tracking-[-0.015em] text-ink">
              {t(SEKMELER.find((s) => s.id === sekme)?.ad ?? '')}
            </h2>
            <button
              type="button"
              onClick={onClose}
              title={t('Kapat (Esc)')}
              aria-label={t('Kapat')}
              className="flex h-7 w-7 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink"
            >
              <X className="h-4 w-4" strokeWidth={1.85} />
            </button>
          </div>

          <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            {sekme === 'genel' && (
              <AyarBolumu baslik={t('Kullanım')} aciklama={t('Değişiklikler hemen uygulanır.')}>
                <AyarSatiri
                  baslik={t('Mod')}
                  aciklama={t('Basit mod yeni başlayanlar içindir: Türkçe kod, blok kodlama, açıklamalı hatalar ve daha az seçenek.')}
                >
                  <Secenekler
                    etiket={t('Mod')}
                    deger={ayarlar.arayuzModu ?? 'gelismis'}
                    secenekler={[
                      ['basit', t('Basit')],
                      ['gelismis', t('Gelişmiş')]
                    ]}
                    onSec={(mod) => setArayuzModu(mod, mod === 'basit' && dil === 'tr' ? 'turkce' : 'cpp')}
                  />
                </AyarSatiri>
                {ayarlar.arayuzModu !== 'basit' && (
                  <AyarSatiri
                    baslik={t('Kod dili')}
                    aciklama={t('Yeni sketch’lerin dili. İkisi de aynı derleyiciyle, aynı hızda çalışır.')}
                  >
                    <Secenekler
                      etiket={t('Kod dili')}
                      deger={ayarlar.kodDili ?? 'cpp'}
                      secenekler={[
                        ['cpp', 'Arduino C++'],
                        [
                          'turkce',
                          <span key="tr" className="flex items-center gap-1.5">
                            <TurkBayragi />
                            {t('Türkçe')}
                          </span>
                        ]
                      ]}
                      onSec={setKodDili}
                    />
                  </AyarSatiri>
                )}
                {ayarlar.arayuzModu !== 'basit' && (
                  <AyarSatiri baslik={t('Yeni proje')} aciklama={t('Yeni proje açarken her seferinde sorulsun mu, yoksa hep aynı tür mü açılsın?')}>
                    <Secenekler
                      etiket={t('Yeni proje')}
                      deger={ayarlar.yeniProjeTuru ?? 'sor'}
                      secenekler={[
                        ['sor', t('Her seferinde sor')],
                        ['blok', t('Bloklarla')],
                        ['yazi', t('Yazarak')]
                      ]}
                      onSec={setYeniProjeTuru}
                    />
                  </AyarSatiri>
                )}
              </AyarBolumu>
            )}

            {sekme === 'genel' && (
              <AyarBolumu baslik={t('Editör')} aciklama={t('Değişiklikler hemen uygulanır.')}>
                <AyarSatiri baslik={t('Yazı boyutu')} aciklama={t('Kod editöründeki yazı boyutu.')}>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={10}
                      max={24}
                      step={1}
                      value={ayarlar.editorFontSize}
                      onChange={(e) => setEditorFontSize(Number(e.target.value))}
                      aria-label={t('Yazı boyutu')}
                      className="w-36 accent-accent"
                    />
                    <span className="w-10 text-right font-mono text-[12px] tabular-nums text-ink">{ayarlar.editorFontSize}px</span>
                  </div>
                </AyarSatiri>
                <AyarSatiri
                  baslik={t('Tema')}
                  aciklama={t('Editör ve arayüzün renk düzeni birlikte değişir.')}
                  alt={
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {EDITOR_TEMALARI.map((tm) => {
                        const secili = ayarlar.editorTheme === tm.id
                        return (
                          <button
                            key={tm.id}
                            type="button"
                            onClick={() => setEditorTheme(tm.id)}
                            className={cn(
                              'flex flex-col items-start gap-2 rounded-control border p-2.5 text-left transition-[border-color,background-color]',
                              secili ? 'secili-kart' : 'border-hairline bg-elevated text-ink-secondary hover:border-strong hover:text-ink'
                            )}
                          >
                            <span className={cn('h-5 w-full rounded-[4px] border', TEMA_ONIZLEME[tm.id] ?? 'bg-canvas border-hairline')} />
                            <span className="truncate text-[11px] font-medium">{t(tm.label)}</span>
                          </button>
                        )
                      })}
                    </div>
                  }
                />
                <AyarSatiri baslik={t('Dil')} aciklama={t('Arayüz dili. Henüz çevrilmemiş metinler Türkçe kalır.')}>
                  <select value={dil} onChange={(e) => setDil(e.target.value as Dil)} aria-label={t('Arayüz dili')} className={cn(SECICI, 'w-44')}>
                    {DILLER.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.ad}
                      </option>
                    ))}
                  </select>
                </AyarSatiri>
              </AyarBolumu>
            )}

            {sekme === 'ai' && (
              <>
                <AyarBolumu baslik={t('Sağlayıcı ve model')} aciklama={t('Cloud AI’ın kullanacağı yapay zekâ servisi.')}>
                  <AyarSatiri
                    baslik={t('Sağlayıcı')}
                    alt={
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {providerList(ayarlar.customAiProviders).map((p) => {
                          const secili = secilenSaglayici === p.id
                          const hazir = isLocalProvider(p.id) || state.configuredAiProviders.includes(p.id)
                          const parantez = p.name.match(/^(.*?)\s*\(([^)]+)\)$/)
                          const anaAd = parantez ? parantez[1] : p.name
                          const altAd = parantez ? parantez[2] : null
                          return (
                            <button
                              key={p.id}
                              type="button"
                              title={p.name}
                              onClick={() => saglayiciDegisti(p.id)}
                              className={cn(
                                'flex items-center gap-2 rounded-control border px-2.5 py-2 text-left text-[12px] transition-[border-color,background-color]',
                                secili ? 'secili-kart font-medium' : 'border-hairline bg-elevated text-ink-secondary hover:border-strong hover:text-ink'
                              )}
                            >
                              <BrandLogo id={p.id} size={16} label={p.name} className="shrink-0 text-ink" />
                              <span className="min-w-0 flex-1 leading-tight">
                                <span className="block truncate">{anaAd}</span>
                                {altAd && (
                                  <span className="mt-0.5 block truncate text-[11px] font-normal text-ink-muted">{altAd}</span>
                                )}
                              </span>
                              {hazir && !isLocalProvider(p.id) && (
                                <Check className="h-3.5 w-3.5 shrink-0 text-status-ok" strokeWidth={2.4} />
                              )}
                            </button>
                          )
                        })}
                      </div>
                    }
                  />
                  {form ? (
                    <OzelSaglayiciFormu
                      key={form}
                      mevcut={form === 'duzenle' ? ozel : undefined}
                      onKaydedildi={(s) => {
                        setSecilenSaglayici(s.id)
                        setAnahtarGirdisi('')
                      }}
                      onKapat={() => {
                        setForm(null)
                        void modelleriYukle(secilenSaglayici)
                      }}
                    />
                  ) : (
                    <div className="flex flex-wrap items-center justify-end gap-2 px-3.5 py-2.5">
                      {ozel && (
                        <>
                          <span className="mr-auto min-w-0 truncate font-mono text-[11px] text-ink-muted" title={ozel.baseUrl}>
                            {ozel.baseUrl}
                          </span>
                          <button type="button" onClick={() => setForm('duzenle')} className={KUCUK_DUGME}>
                            {t('Düzenle')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void ozelSil()}
                            onBlur={() => setSilOnayi(false)}
                            className={cn(KUCUK_DUGME, 'text-status-err hover:enabled:bg-status-err-soft')}
                          >
                            {silOnayi ? t('Silmek için yeniden tıklayın') : t('Sil')}
                          </button>
                        </>
                      )}
                      <button type="button" onClick={() => setForm('yeni')} disabled={ozelListe.length >= MAX_CUSTOM_PROVIDERS} className={KUCUK_DUGME}>
                        {t('+ Sağlayıcı ekle')}
                      </button>
                    </div>
                  )}
                  <AyarSatiri
                    baslik={t('Model')}
                    aciklama={
                      modellerYukleniyor
                        ? t('Modeller listeleniyor…')
                        : modeller.length === 0
                          ? t('Model listesi alınamadı. Anahtarı ya da sunucu adresini kontrol edin.')
                          : undefined
                    }
                  >
                    <select
                      disabled={modellerYukleniyor || modelSecenekleri.length === 0}
                      value={aktifModel}
                      onChange={(e) => void setSelectedAiModel(secilenSaglayici, e.target.value)}
                      aria-label={t('Model')}
                      className={cn(SECICI, 'w-56 font-mono')}
                    >
                      {modelSecenekleri.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </AyarSatiri>
                  <AyarSatiri
                    baslik={t('Bağlam sınırı')}
                    aciklama={
                      baglamOzellestirilebilir
                        ? t('Modelin aynı anda hatırlayabildiği miktar. Sunucudaki ayarla uyumlu seçin.')
                        : t('Seçili model için bilinen değer.')
                    }
                  >
                    {baglamOzellestirilebilir ? (
                      <select
                        value={getModelContextLimit(secilenSaglayici, aktifModel, ayarlar.customContextLimits)}
                        onChange={(e) => void setCustomContextLimit(secilenSaglayici, Number(e.target.value))}
                        aria-label={t('Bağlam sınırı')}
                        className={cn(SECICI, 'w-56 font-mono')}
                      >
                        {ADJUSTABLE_CONTEXT_PRESETS.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label} ({p.value.toLocaleString(dil === 'en' ? 'en-US' : 'tr-TR')})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="font-mono text-[12px] tabular-nums text-ink">
                        {getModelContextLimit(secilenSaglayici, aktifModel, ayarlar.customContextLimits).toLocaleString(dil === 'en' ? 'en-US' : 'tr-TR')} token
                      </span>
                    )}
                  </AyarSatiri>
                </AyarBolumu>

                {!form && (
                  <AyarBolumu
                    baslik={t('API anahtarı')}
                    aciklama={t('Anahtar yalnızca bu bilgisayarda, işletim sistemi düzeyinde şifrelenerek saklanır; hiçbir harici sunucuya gönderilmez.')}
                  >
                    <AyarSatiri
                      baslik={saglayiciAyarliMi ? t('Anahtar kayıtlı') : t('Anahtar girilmedi')}
                      aciklama={bilgi?.aciklama ? t(bilgi.aciklama) : undefined}
                      alt={
                        <div className="flex gap-2">
                          <input
                            type="password"
                            value={anahtarGirdisi}
                            onChange={(e) => setAnahtarGirdisi(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void anahtarKaydet()
                            }}
                            placeholder={saglayiciAyarliMi ? t('Yeni anahtar girerseniz üzerine yazılır') : bilgi?.placeholder ? t(bilgi.placeholder) : undefined}
                            autoComplete="off"
                            aria-label={t('API anahtarı')}
                            className={cn(GIRIS, 'min-w-0 flex-1 font-mono')}
                          />
                          <button type="button" onClick={() => void anahtarKaydet()} disabled={!anahtarGirdisi.trim() || kaydediliyor} className={BIRINCIL_DUGME}>
                            {t('Kaydet')}
                          </button>
                          {saglayiciAyarliMi && (
                            <button
                              type="button"
                              onClick={() => void clearApiKey(secilenSaglayici)}
                              className={cn(KUCUK_DUGME, 'text-status-err hover:enabled:bg-status-err-soft')}
                            >
                              {t('Kaldır')}
                            </button>
                          )}
                        </div>
                      }
                    >
                      {saglayiciAyarliMi && (
                        <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-status-ok">
                          <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                          {t('kayıtlı')}
                        </span>
                      )}
                    </AyarSatiri>
                  </AyarBolumu>
                )}

                {yerel && (
                  <AyarBolumu baslik={t('Yerel sunucu')} aciklama={t('Ollama ya da LM Studio başka bir bilgisayarda ya da farklı portta çalışıyorsa adresi girin.')}>
                    <AyarSatiri
                      baslik={t('Sunucu adresi')}
                      aciklama={t('Boş bırakırsanız {adres} kullanılır.', { adres: VARSAYILAN_ADRES[secilenSaglayici] ?? '' })}
                      alt={
                        <div className="flex gap-2">
                          <input
                            value={adresler[secilenSaglayici] ?? ''}
                            onChange={(e) => setAdresler((a) => ({ ...a, [secilenSaglayici]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void adresKaydet()
                            }}
                            placeholder={VARSAYILAN_ADRES[secilenSaglayici]}
                            aria-label={t('Sunucu adresi')}
                            className={cn(GIRIS, 'min-w-0 flex-1 font-mono')}
                          />
                          <button type="button" onClick={() => void adresKaydet()} className={BIRINCIL_DUGME}>
                            {t('Kaydet')}
                          </button>
                        </div>
                      }
                    />
                    <AyarSatiri
                      baslik={t('Araç çağırma biçimi')}
                      aciklama={t('Yerel modellerin dosya okuma/yazma gibi araçları nasıl kullanacağı. Emin değilseniz Otomatik’te bırakın.')}
                    >
                      <select
                        value={aracModu}
                        onChange={(e) => {
                          const m = e.target.value as LocalToolMode
                          setAracModu(m)
                          ayarYaz('localToolMode', m)
                        }}
                        aria-label={t('Araç çağırma biçimi')}
                        className={cn(SECICI, 'w-48')}
                      >
                        {(Object.keys(ARAC_MODU_ADLARI) as LocalToolMode[]).map((m) => (
                          <option key={m} value={m}>
                            {t(ARAC_MODU_ADLARI[m])}
                          </option>
                        ))}
                      </select>
                    </AyarSatiri>
                  </AyarBolumu>
                )}

                <AyarBolumu baslik={t('Davranış')}>
                  <AyarSatiri baslik={t('Değişiklikten sonra otomatik derle')} aciklama={t('Cloud AI dosya değiştirince derler, hata çıkarsa kendisi düzeltmeyi dener.')}>
                    <Anahtar
                      acik={otoDerleme}
                      etiket={t('Otomatik derle')}
                      onDegis={(v) => {
                        setOtoDerleme(v)
                        ayarYaz('agentAutoCompile', v)
                      }}
                    />
                  </AyarSatiri>
                  <AyarSatiri baslik={t('Şifreleri AI sağlayıcısından gizle')} aciklama={t('Koddaki Wi-Fi şifresi ve API anahtarları bulut modele yer tutucu olarak gider; dosyanızda gerçek değer kalır.')}>
                    <Anahtar
                      acik={gizliKoruma}
                      etiket={t('Şifreleri gizle')}
                      onDegis={(v) => {
                        setGizliKoruma(v)
                        ayarYaz('gizliBilgiKorumasi', v)
                      }}
                    />
                  </AyarSatiri>
                </AyarBolumu>

                <EgitimVerisiBolumu />
              </>
            )}

            {sekme === 'gecmis' && (
              <AyarBolumu
                baslik={t('Otomatik anlık görüntüler')}
                aciklama={t('Projenin eski hallerine dönebilmek için kendiliğinden alınan kayıtlar. Elle kaydettikleriniz ve etiketledikleriniz hiçbir zaman silinmez.')}
              >
                <AyarSatiri
                  baslik={t('Otomatik anlık görüntü al')}
                  aciklama={t('Kaydetmeden önce ve yapay zekâ dosyalara dokunmadan önce projenin mevcut hali saklanır.')}
                >
                  <Anahtar
                    acik={gecmisOtomatik}
                    etiket={t('Otomatik anlık görüntü')}
                    onDegis={(v) => {
                      setGecmisOtomatik(v)
                      ayarYaz('historyAutoSnapshot', v)
                    }}
                  />
                </AyarSatiri>
                <AyarSatiri baslik={t('Saklanacak otomatik kayıt sayısı')} aciklama={t('Sınır aşılınca en eski otomatik kayıtlar silinir.')}>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={10}
                      max={200}
                      step={10}
                      value={gecmisLimit}
                      onChange={(e) => setGecmisLimit(Number(e.target.value))}
                      onMouseUp={() => ayarYaz('historyMaxAuto', gecmisLimit)}
                      onKeyUp={() => ayarYaz('historyMaxAuto', gecmisLimit)}
                      aria-label={t('Saklanacak otomatik kayıt sayısı')}
                      className="w-36 accent-accent"
                    />
                    <span className="w-8 text-right font-mono text-[12px] tabular-nums text-ink">{gecmisLimit}</span>
                  </div>
                </AyarSatiri>
              </AyarBolumu>
            )}

            {sekme === 'guncelleme' && (
              <AyarBolumu
                baslik={t('Uygulama güncellemesi')}
                aciklama={t('Yalnızca GitHub’daki sürümler sayfasına bakılır; hiçbir kullanım verisi gönderilmez. Güncelleme, siz onaylamadan indirilmez ya da kurulmaz.')}
              >
                <AyarSatiri baslik={t('Yeni sürümü arka planda denetle')} aciklama={t('Açılışta ve sonra altı saatte bir.')}>
                  <Anahtar
                    acik={guncellemeDenetimi}
                    etiket={t('Güncelleme denetimi')}
                    onDegis={(v) => {
                      setGuncellemeDenetimi(v)
                      ayarYaz('autoUpdateCheck', v)
                    }}
                  />
                </AyarSatiri>
                <AyarSatiri baslik={t('Şimdi denetle')} aciklama={guncellemeMetni || undefined}>
                  <button
                    type="button"
                    onClick={() => void window.api.updater.check()}
                    disabled={guncelleme.durum === 'denetleniyor' || guncelleme.durum === 'indiriliyor' || guncelleme.durum === 'desteklenmiyor'}
                    className={KUCUK_DUGME}
                  >
                    {t('Denetle')}
                  </button>
                </AyarSatiri>
              </AyarBolumu>
            )}

            {sekme === 'hakkinda' && (
              <>
                <AyarBolumu baslik="Cloud IDE">
                  <AyarSatiri baslik={t('Sürüm')} aciklama={surum ? t('Kod adı: {ad} · beta', { ad: surumAdiBul(surum).ad }) : undefined}>
                    <span className="font-mono text-[12px] tabular-nums text-ink">{surum ? `v${surum}` : '…'}</span>
                  </AyarSatiri>
                  <AyarSatiri baslik={t('Lisans')} aciklama={t('Açık kaynak; kaynak koduna GitHub’dan ulaşabilirsiniz.')}>
                    <span className="font-mono text-[12px] text-ink">GPL-3.0</span>
                  </AyarSatiri>
                  <AyarSatiri baslik={t('Geliştirici')} aciklama="Efe Ali Bozkurt" />
                  {/* GPL-3.0 "Appropriate Legal Notices": değiştirilmiş sürümlerde de korunmalı (README, ek şartlar) */}
                  <AyarSatiri
                    baslik="Copyright © 2026 Efe Ali Bozkurt"
                    aciklama={t('Bu program hiçbir garanti vermez. GPL-3.0 koşulları altında yeniden dağıtabilirsiniz.')}
                  >
                    <button
                      type="button"
                      onClick={() => window.open('https://github.com/efealibozkurt/Cloud-IDE/blob/main/LICENSE', '_blank')}
                      className={KUCUK_DUGME}
                    >
                      {t('Lisansı görüntüle')}
                    </button>
                  </AyarSatiri>
                </AyarBolumu>
                <AyarBolumu baslik={t('Yardım')}>
                  <AyarSatiri baslik={t('Yardım ve rehber')} aciklama={t('Kullanım kılavuzu, kısayollar ve sorun giderme (F1).')}>
                    <button type="button" onClick={() => yardimAc()} className={KUCUK_DUGME}>
                      <HelpCircle className="mr-1.5 inline h-3.5 w-3.5 text-ink-muted" />
                      {t('Aç')}
                    </button>
                  </AyarSatiri>
                  <AyarSatiri
                    baslik={t('Sorun bildir')}
                    aciklama={t('Sistem ve derleme bilgisinden, kişisel bilgiler temizlenmiş bir rapor hazırlar. Göndermeden önce siz gözden geçirirsiniz.')}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onClose()
                        sorunBildirAc()
                      }}
                      className={KUCUK_DUGME}
                    >
                      {t('Rapor hazırla')}
                    </button>
                  </AyarSatiri>
                  <AyarSatiri baslik={t('Başlangıç turu')} aciklama={t('Önemli yerleri adım adım gösteren kısa tur.')}>
                    <button
                      type="button"
                      onClick={() => {
                        onClose()
                        turuBaslat()
                      }}
                      className={KUCUK_DUGME}
                    >
                      {t('Turu izle')}
                    </button>
                  </AyarSatiri>
                </AyarBolumu>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  )
}

export default SettingsModal
