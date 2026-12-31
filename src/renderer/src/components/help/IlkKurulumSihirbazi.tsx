import { useEffect, useRef, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { Check, ChevronRight, Circle, Loader2, X } from 'lucide-react'
import { AI_PROVIDERS, isCustomProvider, isLocalProvider, type AIProviderId, type ProviderTestResult } from '@shared/types'
import { ANAHTAR_SAYFALARI, KART_ONERILERI, cekirdekKurulu, kartiBul, type KartOnerisi } from '@shared/ilkKurulum'
import { useAppState } from '../../state/AppStateContext'
import { kartGorseli, kartRengi } from '../../utils/boardImages'
import BoardThumb from '../common/BoardThumb'
import { BrandLogo } from '../common/BrandLogo'
import { GIRDI_SINIFI, Kbd, SECICI_SINIFI, Tus } from '../common/Tus'
import { Alert } from '../ui/Alert'
import { useI18n } from '../../i18n'
import { cn } from '../../utils/cn'

export const KURULUM_TAMAM_ANAHTARI = 'cloud_ide_kurulum_tamam'

type YapayZekaModu = 'bulut' | 'yerel' | 'atla'
const ADIMLAR = ['Kullanım', 'Kartınız', 'Yapay zekâ', 'Hazır'] as const

const MODLAR = [
  {
    id: 'basit',
    ad: 'Basit',
    aciklama: 'Yeni başlıyorum',
    maddeler: ['Türkçe kod ve blok kodlama', 'Hataların altında Türkçe açıklama', 'Daha az düğme ve seçenek']
  },
  {
    id: 'gelismis',
    ad: 'Gelişmiş',
    aciklama: 'Arduino biliyorum',
    maddeler: ['Arduino C++ (istenirse Türkçe kod)', 'OTA ve tüm araçlar', 'Hazır şablonlar']
  }
] as const

const BULUT_SAGLAYICILAR = AI_PROVIDERS.filter((p) => !isLocalProvider(p.id))
const YEREL_SAGLAYICILAR = AI_PROVIDERS.filter((p) => isLocalProvider(p.id))

interface Props {
  onBitti: () => void
  ilkAcilis: boolean
  /** Kart seçiciden gelindiyse kurulumu hemen başlatılacak öneri */
  ilkKart?: string
}

function IlkKurulumSihirbazi({ onBitti, ilkAcilis, ilkKart }: Props): ReactElement {
  const { t, dil } = useI18n()
  const { state, setArayuzModu, selectFqbn, refreshPlatforms, setSelectedAiProvider, setSelectedAiModel, saveApiKey } = useAppState()
  // Kart seçiciden gelindiyse kullanım adımı atlanır
  const [adim, setAdim] = useState(ilkKart ? 1 : 0)
  const [kullanim, setKullanim] = useState<'basit' | 'gelismis' | null>(ilkAcilis ? null : (state.settings?.arayuzModu ?? 'gelismis'))
  const canli = useRef(true)

  const [kuruluyor, setKuruluyor] = useState<string | null>(null)
  const [kurulumSatiri, setKurulumSatiri] = useState('')
  const [kartHatasi, setKartHatasi] = useState('')
  const [secilenKartAdi, setSecilenKartAdi] = useState<string | null>(null)
  const operasyonRef = useRef<string | null>(null)
  const [gecenSure, setGecenSure] = useState(0)
  const iptalRef = useRef(false)

  const baslangicSaglayici = state.settings?.selectedAiProvider
  const [mod, setMod] = useState<YapayZekaModu>(
    baslangicSaglayici ? (isLocalProvider(baslangicSaglayici) ? 'yerel' : 'bulut') : 'bulut'
  )
  const [bulutSaglayici, setBulutSaglayici] = useState<AIProviderId>(
    baslangicSaglayici && !isLocalProvider(baslangicSaglayici) && !isCustomProvider(baslangicSaglayici) ? baslangicSaglayici : 'gemini'
  )
  const [yerelSaglayici, setYerelSaglayici] = useState<AIProviderId>(
    baslangicSaglayici && isLocalProvider(baslangicSaglayici) ? baslangicSaglayici : 'ollama'
  )
  const [anahtar, setAnahtar] = useState('')
  const [deniyor, setDeniyor] = useState(false)
  const [sonuc, setSonuc] = useState<ProviderTestResult | null>(null)
  const [baglananSaglayici, setBaglananSaglayici] = useState<AIProviderId | null>(null)

  useEffect(() => {
    canli.current = true
    return () => {
      canli.current = false
    }
  }, [])

  useEffect(() => {
    return window.api.arduinoCli.onOperationEvent((olay) => {
      if (olay.kind !== 'installCore' || olay.operationId !== operasyonRef.current || olay.phase !== 'log' || !olay.message) return
      setKurulumSatiri(olay.message.trim().slice(0, 120))
    })
  }, [])

  useEffect(() => {
    if (!kuruluyor) return
    const bas = Date.now()
    setGecenSure(0)
    const sayac = setInterval(() => setGecenSure(Math.floor((Date.now() - bas) / 1000)), 1000)
    return () => clearInterval(sayac)
  }, [kuruluyor])

  const kurulumuIptalEt = (): void => {
    if (!operasyonRef.current) return
    iptalRef.current = true
    void window.api.arduinoCli.cancelOperation(operasyonRef.current)
  }

  const kapat = (): void => {
    try {
      localStorage.setItem(KURULUM_TAMAM_ANAHTARI, '1')
    } catch {
      // oturum içi
    }
    onBitti()
  }

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !kuruluyor && !deniyor) kapat()
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kuruluyor, deniyor])

  const kartiSec = async (oneri: KartOnerisi): Promise<void> => {
    setKartHatasi('')
    let platformlar = state.arduinoCli.platforms
    if (!cekirdekKurulu(platformlar, oneri.cekirdek)) {
      const operationId = crypto.randomUUID()
      operasyonRef.current = operationId
      setKuruluyor(oneri.id)
      setKurulumSatiri('')
      iptalRef.current = false
      try {
        await window.api.arduinoCli.installCore(oneri.cekirdek, operationId)
        platformlar = await window.api.arduinoCli.listCores()
        await refreshPlatforms()
      } catch (hata) {
        if (canli.current) {
          setKartHatasi(
            iptalRef.current
              ? t('Kurulum iptal edildi.')
              : hata instanceof Error
                ? hata.message
                : t('Kart paketi kurulamadı. İnternet bağlantınızı kontrol edin.')
          )
        }
        return
      } finally {
        if (canli.current) setKuruluyor(null)
      }
    }
    const kart = kartiBul(oneri, platformlar)
    if (!kart) {
      if (canli.current) setKartHatasi(t('Kart paketi kuruldu ama bu kart listede bulunamadı. Kart yöneticisinden seçebilirsiniz.'))
      return
    }
    selectFqbn(kart.fqbn)
    if (canli.current) setSecilenKartAdi(kart.name)
  }

  const ilkKartBaslatildi = useRef(false)
  useEffect(() => {
    const oneri = KART_ONERILERI.find((o) => o.id === ilkKart)
    if (!oneri || ilkKartBaslatildi.current) return
    ilkKartBaslatildi.current = true
    void kartiSec(oneri)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ilkKart])

  const yapayZekayiBagla = async (): Promise<void> => {
    const saglayici = mod === 'bulut' ? bulutSaglayici : yerelSaglayici
    setDeniyor(true)
    setSonuc(null)
    try {
      if (mod === 'bulut') {
        if (!anahtar.trim() && !state.configuredAiProviders.includes(saglayici)) {
          setSonuc({ ok: false, message: t('Önce API anahtarını yapıştırın.'), details: [] })
          return
        }
        if (anahtar.trim()) await saveApiKey(saglayici, anahtar.trim())
      }
      let denenecekModel: string | undefined
      if (saglayici === 'gemini') {
        const liste = await window.api.chat.getProviderModels(saglayici).catch(() => [] as string[])
        const mevcut = state.settings?.selectedModelPerProvider?.[saglayici]
        denenecekModel = mevcut && liste.includes(mevcut) ? mevcut : liste[0]
      }
      const test = await window.api.agent.testProvider(saglayici, denenecekModel)
      if (!canli.current) return
      setSonuc(test)
      if (test.ok) {
        setSelectedAiProvider(saglayici)
        setAnahtar('')
        setBaglananSaglayici(saglayici)
        try {
          const modeller = await window.api.chat.getProviderModels(saglayici)
          const mevcut = state.settings?.selectedModelPerProvider?.[saglayici]
          if (modeller.length > 0 && (!mevcut || !modeller.includes(mevcut))) await setSelectedAiModel(saglayici, modeller[0])
        } catch {
          // Ayarlar'dan seçilebilir
        }
      }
    } catch (hata) {
      if (canli.current) setSonuc({ ok: false, message: hata instanceof Error ? hata.message : t('Bağlantı denenemedi'), details: [] })
    } finally {
      if (canli.current) setDeniyor(false)
    }
  }

  const secili = state.arduinoCli.selectedFqbn
  const secilenKart = secilenKartAdi ?? (secili ? state.arduinoCli.platforms.flatMap((p) => p.boards).find((b) => b.fqbn === secili)?.name ?? secili : null)
  const mesgul = Boolean(kuruluyor) || deniyor
  const sonAdim = adim === ADIMLAR.length - 1
  const aiAdi = baglananSaglayici ? AI_PROVIDERS.find((p) => p.id === baglananSaglayici)?.name : null

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="cloud-modal-scrim fixed inset-0 z-[80] flex items-center justify-center p-5"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label={t('İlk kurulum')}
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-hairline bg-chrome px-5 py-3.5">
          <div>
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-ink">{t('Cloud IDE’ye hoş geldiniz')}</h2>
            <p className="mt-0.5 text-[11.5px] text-ink-muted">{t('Birkaç kısa ayar. İstediğiniz adımı atlayabilirsiniz.')}</p>
          </div>
          <button
            type="button"
            onClick={() => !mesgul && kapat()}
            disabled={mesgul}
            aria-label={t('Sihirbazı kapat')}
            className="flex h-7 w-7 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink disabled:opacity-40"
          >
            <X className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </div>

        <ol className="flex shrink-0 items-center gap-2 border-b border-hairline bg-surface px-5 py-2.5 text-[11.5px]" aria-label={t('Adımlar')}>
          {ADIMLAR.map((ad, i) => (
            <li
              key={ad}
              aria-current={i === adim ? 'step' : undefined}
              className={cn('flex items-center gap-1.5', i === adim ? 'font-semibold text-ink' : i < adim ? 'text-ink-secondary' : 'text-ink-muted')}
            >
              <span
                className={cn(
                  'flex h-4 w-4 items-center justify-center rounded-full font-mono text-[11px] font-semibold',
                  i === adim ? 'bg-accent text-white' : i < adim ? 'bg-status-ok-soft text-status-ok' : 'bg-hover text-ink-muted'
                )}
              >
                {i < adim ? <Check className="h-2.5 w-2.5" strokeWidth={2.8} /> : i + 1}
              </span>
              {t(ad)}
              {i < ADIMLAR.length - 1 && <ChevronRight className="mx-1 h-3 w-3 text-ink-muted opacity-50" />}
            </li>
          ))}
        </ol>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-[12px] [overflow-wrap:anywhere]">
          {adim === 0 && (
            <div>
              <p className="text-[13.5px] font-semibold text-ink">{t('Nasıl kullanmak istersiniz?')}</p>
              <p className="mt-1 leading-relaxed text-ink-secondary">
                {t('Yapay zekâ asistanı iki modda da açıktır. Seçiminizi sonra Ayarlar › Genel’den değiştirebilirsiniz.')}
              </p>
              <div role="radiogroup" aria-label={t('Mod')} className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {MODLAR.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={kullanim === m.id}
                    onClick={() => {
                      setKullanim(m.id)
                      setArayuzModu(m.id, m.id === 'basit' && dil === 'tr' ? 'turkce' : 'cpp')
                    }}
                    className={cn(
                      'rounded-panel border p-3.5 text-left transition-[border-color,background-color]',
                      kullanim === m.id ? 'secili-kart' : 'border-hairline bg-elevated hover:border-strong hover:bg-hover'
                    )}
                  >
                    <span className="block text-[14px] font-semibold text-ink">{t(m.ad)}</span>
                    <span className="block text-[11.5px] text-ink-muted">{t(m.aciklama)}</span>
                    <ul className="mt-2.5 space-y-1.5 text-[11.5px] text-ink-secondary">
                      {m.maddeler.map((madde) => (
                        <li key={madde} className="flex items-start gap-1.5">
                          <Check className="mt-0.5 h-3 w-3 shrink-0 text-ink-muted" strokeWidth={2.4} />
                          {t(madde)}
                        </li>
                      ))}
                    </ul>
                  </button>
                ))}
              </div>
            </div>
          )}

          {adim === 1 && (
            <div>
              <p className="text-[13.5px] font-semibold text-ink">{t('Hangi kartla çalışıyorsunuz?')}</p>
              <p className="mt-1 leading-relaxed text-ink-secondary">
                {t('Seçtiğiniz kart, derleme ve pin denetimi için kullanılır. Kart paketi kurulu değilse indirilir (birkaç dakika sürebilir).')}
              </p>
              <Alert tur="warn" className="mt-2.5">
                {t('İlk kurulumda Arduino Uno önerilir: paketi küçüktür, hızlı kurulur (Nano ve Mega da aynı paketi kullanır). ESP32, Deneyap gibi kartların paketleri büyüktür; internet hızınıza göre kurulum uzun sürebilir.')}
              </Alert>
              {kuruluyor && (
                <div className="sticky top-0 z-10 mt-3 rounded-panel border border-accent-border bg-elevated px-3 py-2.5 shadow-popover" role="status">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent-text" />
                    <span className="min-w-0 flex-1 font-medium text-ink">
                      {t('{kart} için paket indiriliyor ve kuruluyor…', { kart: KART_ONERILERI.find((o) => o.id === kuruluyor)?.ad ?? '' })}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
                      {String(Math.floor(gecenSure / 60)).padStart(2, '0')}:{String(gecenSure % 60).padStart(2, '0')}
                    </span>
                    <Tus onClick={kurulumuIptalEt}>{t('İptal')}</Tus>
                  </div>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-hairline" aria-hidden="true">
                    <div className="h-full w-1/3 animate-[kurulum-kayan_1.4s_ease-in-out_infinite] rounded-full bg-accent" />
                  </div>
                  <p className="mt-1.5 truncate font-mono text-[11px] text-ink-muted">{kurulumSatiri || t('Paket listesi hazırlanıyor…')}</p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">{t('Bitene kadar bu pencere açık kalsın.')}</p>
                </div>
              )}
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {KART_ONERILERI.map((o) => {
                  const kurulu = cekirdekKurulu(state.arduinoCli.platforms, o.cekirdek)
                  const buKart = kartiBul(o, state.arduinoCli.platforms)
                  const aktif = Boolean(buKart && buKart.fqbn === secili)
                  const bu = kuruluyor === o.id
                  const gorsel = kartGorseli({ fqbn: o.fqbn, name: o.ad }, true)
                  return (
                    <li key={o.id}>
                      <button
                        type="button"
                        onClick={() => void kartiSec(o)}
                        disabled={mesgul}
                        aria-pressed={aktif}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-panel border px-2.5 py-2 text-left transition-[border-color,background-color] disabled:cursor-not-allowed',
                          aktif ? 'secili-kart' : 'border-hairline bg-elevated hover:border-strong hover:bg-hover',
                          mesgul && !bu && 'opacity-50'
                        )}
                      >
                        <BoardThumb src={gorsel} genislik={52} renk={kartRengi({ fqbn: o.fqbn, name: o.ad })} alt="" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium text-ink">
                            {o.ad}
                            {o.id === 'uno' && (
                              <span className="ml-1.5 rounded-[4px] border border-accent-border bg-accent-soft px-1 text-[11px] font-medium text-accent-text">
                                {t('Önerilen')}
                              </span>
                            )}
                          </span>
                          <span className="block text-[11px] text-ink-muted">
                            {bu ? t('Kuruluyor…') : aktif ? t('Seçili') : kurulu ? t(o.aciklama) : `${t(o.aciklama)} · ${t('indirme gerekir')}`}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              {kartHatasi && (
                <p className="mt-3 rounded-control border border-status-err bg-status-err-soft px-3 py-2 text-status-err" role="alert">
                  {kartHatasi}
                </p>
              )}
              {secilenKart && !kuruluyor && (
                <p className="mt-3 text-ink-secondary">
                  {t('Seçili kart')}: <span className="font-semibold text-ink">{secilenKart}</span>
                </p>
              )}
              <p className="mt-3 text-[11px] text-ink-muted">
                {t('Listede yoksa üst çubuktaki kart seçiciden ya da Kart Yöneticisi’nden başka bir kart seçebilirsiniz.')}
              </p>
            </div>
          )}

          {adim === 2 && (
            <div>
              <p className="text-[13.5px] font-semibold text-ink">{t('Yapay zekâ asistanını nasıl kullanmak istersiniz?')}</p>
              <p className="mt-1 leading-relaxed text-ink-secondary">
                {t('Cloud AI kod yazar, derler ve hataları düzeltmeyi dener. Değişiklikleri sizin onayınızla uygular.')}
              </p>

              <div role="radiogroup" aria-label={t('Yapay zekâ türü')} className="mt-3 grid grid-cols-3 gap-2">
                {(
                  [
                    ['bulut', 'Bulut', 'API anahtarıyla'],
                    ['yerel', 'Bu bilgisayar', 'Ollama / LM Studio'],
                    ['atla', 'Şimdilik değil', "Sonra Ayarlar'dan"]
                  ] as const
                ).map(([id, baslik, alt]) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={mod === id}
                    onClick={() => {
                      setMod(id)
                      setSonuc(null)
                    }}
                    disabled={deniyor}
                    className={cn(
                      'rounded-panel border px-3 py-2 text-left transition-[border-color,background-color]',
                      mod === id ? 'secili-kart' : 'border-hairline bg-elevated hover:border-strong hover:bg-hover'
                    )}
                  >
                    <span className="block text-[12.5px] font-medium text-ink">{t(baslik)}</span>
                    <span className="block text-[11px] text-ink-muted">{t(alt)}</span>
                  </button>
                ))}
              </div>

              {mod === 'bulut' && (
                <div className="mt-3.5 space-y-3">
                  <div>
                    <span className="mb-1.5 block font-medium text-ink">{t('Sağlayıcı')}</span>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {BULUT_SAGLAYICILAR.map((p) => {
                        const aktif = bulutSaglayici === p.id
                        return (
                          <button
                            key={p.id}
                            type="button"
                            disabled={deniyor}
                            onClick={() => {
                              setBulutSaglayici(p.id)
                              setSonuc(null)
                              setAnahtar('')
                            }}
                            className={cn(
                              'flex items-center gap-2 rounded-control border px-2.5 py-1.5 text-left text-[12px] transition-colors',
                              aktif ? 'secili-kart font-medium' : 'border-hairline bg-elevated text-ink-secondary hover:border-strong'
                            )}
                          >
                            <BrandLogo id={p.id} size={15} label={p.name} className="text-ink" />
                            <span className="min-w-0 flex-1 truncate">{p.name}</span>
                            {state.configuredAiProviders.includes(p.id) && <Check className="h-3 w-3 shrink-0 text-status-ok" />}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <label className="block font-medium text-ink">
                    {t('API anahtarı')}
                    <input
                      type="password"
                      value={anahtar}
                      onChange={(e) => setAnahtar(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !deniyor) void yapayZekayiBagla()
                      }}
                      disabled={deniyor}
                      placeholder={
                        state.configuredAiProviders.includes(bulutSaglayici)
                          ? t('Kayıtlı anahtar var; yenisini girerseniz üzerine yazılır')
                          : t('Anahtarı buraya yapıştırın')
                      }
                      autoComplete="off"
                      spellCheck={false}
                      className={cn(GIRDI_SINIFI, 'mt-1 block h-8 w-full font-mono placeholder:font-sans')}
                    />
                  </label>
                  <p className="text-[11px] leading-relaxed text-ink-muted">
                    {t('Anahtar yalnızca bu bilgisayarda, işletim sistemi düzeyinde şifrelenerek saklanır.')}
                    {ANAHTAR_SAYFALARI[bulutSaglayici] && (
                      <>
                        {' '}
                        {t('Anahtar almak için:')}{' '}
                        <a
                          href={ANAHTAR_SAYFALARI[bulutSaglayici]}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-accent-text underline underline-offset-2"
                        >
                          {ANAHTAR_SAYFALARI[bulutSaglayici]!.replace('https://', '')}
                        </a>
                      </>
                    )}
                  </p>
                </div>
              )}

              {mod === 'yerel' && (
                <div className="mt-3.5 space-y-2.5">
                  <label className="block font-medium text-ink">
                    {t('Yerel sunucu')}
                    <select
                      value={yerelSaglayici}
                      onChange={(e) => {
                        setYerelSaglayici(e.target.value as AIProviderId)
                        setSonuc(null)
                      }}
                      disabled={deniyor}
                      className={cn(SECICI_SINIFI, 'mt-1 block h-8 w-full')}
                    >
                      {YEREL_SAGLAYICILAR.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="text-[11px] leading-relaxed text-ink-muted">
                    {t('Model bilgisayarınızda çalışır, hiçbir şey internete çıkmaz. Önce Ollama (ollama.com) ya da LM Studio’yu kurup bir model indirin ve sunucuyu başlatın, sonra “Bağlantıyı dene”ye basın.')}
                  </p>
                </div>
              )}

              {mod === 'atla' && (
                <p className="mt-3 text-[11.5px] leading-relaxed text-ink-muted">
                  {t('Yapay zekâ olmadan da derleme, yükleme, pin denetimi, seri monitör ve sürüm geçmişi çalışır. Sağlayıcıyı sonra Ayarlar › Yapay zekâ bölümünden ekleyebilirsiniz.')}
                </p>
              )}

              {mod !== 'atla' && (
                <div className="mt-3 flex items-center gap-2">
                  <Tus tur="birincil" onClick={() => void yapayZekayiBagla()} disabled={deniyor}>
                    {deniyor ? t('Deneniyor…') : mod === 'bulut' ? t('Kaydet ve dene') : t('Bağlantıyı dene')}
                  </Tus>
                </div>
              )}
              {sonuc && (
                <p
                  role="status"
                  className={cn(
                    'mt-3 flex items-center gap-2 rounded-control border px-3 py-2',
                    sonuc.ok ? 'border-status-ok bg-status-ok-soft text-status-ok' : 'border-status-err bg-status-err-soft text-status-err'
                  )}
                >
                  {sonuc.ok && <Check className="h-3.5 w-3.5 shrink-0" />}
                  <span>{sonuc.message}</span>
                </p>
              )}
            </div>
          )}

          {adim === 3 && (
            <div>
              <p className="text-[13.5px] font-semibold text-ink">{t('Hazırsınız')}</p>
              <ul className="mt-3 divide-y divide-hairline border-y border-hairline text-ink-secondary">
                <li className="flex items-center gap-2.5 py-2.5">
                  {secilenKart ? (
                    <Check className="h-4 w-4 shrink-0 text-status-ok" strokeWidth={2.4} />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                  )}
                  <span>
                    {secilenKart ? (
                      <>
                        {t('Kart')}: <span className="font-semibold text-ink">{secilenKart}</span>
                      </>
                    ) : (
                      t('Kart seçilmedi. Üst çubuktaki kart seçiciden sonra seçebilirsiniz.')
                    )}
                  </span>
                </li>
                <li className="flex items-center gap-2.5 py-2.5">
                  {aiAdi ? (
                    <Check className="h-4 w-4 shrink-0 text-status-ok" strokeWidth={2.4} />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                  )}
                  <span>
                    {aiAdi ? (
                      <>
                        {t('Yapay zekâ')}: <span className="font-semibold text-ink">{aiAdi}</span>
                      </>
                    ) : (
                      t('Yapay zekâ bağlanmadı. Ayarlar › Yapay zekâ bölümünden ekleyebilirsiniz.')
                    )}
                  </span>
                </li>
              </ul>
              <p className="mt-4 flex flex-wrap items-center gap-1 leading-relaxed text-ink-secondary">
                {ilkAcilis ? `${t('Arayüz turunu istediğinizde F1 ile açılan Yardım penceresinden başlatabilirsiniz.')} ` : ''}
                {t('Takıldığınız yerde')} <Kbd>F1</Kbd> {t('ile yardımı açabilirsiniz; bir sorun olursa Yardım › Sorun bildir ile rapor hazırlayabilirsiniz.')}
              </p>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-hairline bg-chrome px-5 py-3">
          <Tus onClick={() => kapat()} disabled={mesgul}>
            {t('Sihirbazı kapat')}
          </Tus>
          <div className="flex items-center gap-2">
            {adim > 0 && (
              <Tus onClick={() => setAdim((a) => a - 1)} disabled={mesgul}>
                {t('Geri')}
              </Tus>
            )}
            {sonAdim ? (
              <Tus tur="birincil" onClick={() => kapat()}>
                {ilkAcilis ? t('Turu başlat') : t('Bitir')}
              </Tus>
            ) : (
              <Tus tur="birincil" onClick={() => setAdim((a) => a + 1)} disabled={mesgul}>
                {(adim === 0 && !kullanim) || (adim === 1 && !secilenKart) || (adim === 2 && !baglananSaglayici) ? t('Atla') : t('İleri')}
              </Tus>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default IlkKurulumSihirbazi
