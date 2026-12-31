import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { X } from 'lucide-react'
import { pinleriDenetle } from '@shared/pinCheck'
import {
  AILE_ADI,
  SABLONLAR,
  alanHatasi,
  kartAilesiBul,
  tumAlanlarGecerliMi,
  varsayilanDegerler,
  type Degerler,
  type Sablon,
  type SablonKategorisi
} from '@shared/sablonlar'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { useSimulasyonModelleri } from '../../state/SimulasyonModelContext'
import { GIRDI_SINIFI, SECICI_SINIFI, Tus } from '../common/Tus'
import { Alert } from '../ui/Alert'
import { cn } from '../../utils/cn'
import { useT } from '../../i18n'

const KATEGORILER: SablonKategorisi[] = ['Temel', 'Sensör', 'Hareket', 'Ekran', 'Kablosuz']

function SablonSihirbazi({ onKapat }: { onKapat: () => void }): ReactElement {
  const { state, addSketchToWorkspace } = useAppState()
  const t = useT()
  const { toastGoster } = useToast()
  const { kutuphaneKur } = useSimulasyonModelleri()
  const fqbn = state.arduinoCli.selectedFqbn
  const { aile, taninan } = useMemo(() => kartAilesiBul(fqbn), [fqbn])

  const [secili, setSecili] = useState<Sablon | null>(null)
  const [degerler, setDegerler] = useState<Degerler>({})
  const [ad, setAd] = useState('')
  const [kurulu, setKurulu] = useState<Set<string> | null>(null)
  const [kodGoster, setKodGoster] = useState(false)
  const [mesgul, setMesgul] = useState<string | null>(null)

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !mesgul) onKapat()
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [onKapat, mesgul])

  useEffect(() => {
    window.api.arduinoCli
      .listLibraries()
      .then((l) => setKurulu(new Set(l.map((k) => k.name))))
      .catch(() => setKurulu(new Set()))
  }, [])

  const sec = (s: Sablon): void => {
    setSecili(s)
    setDegerler(varsayilanDegerler(s, aile))
    setAd(s.projeAdi)
    setKodGoster(false)
  }

  const uyumlu = secili ? secili.uyumlu.includes(aile) : false
  const kod = useMemo(
    () => (secili && uyumlu && tumAlanlarGecerliMi(secili, degerler) ? secili.kod(degerler, aile) : ''),
    [secili, uyumlu, degerler, aile]
  )
  const sorunlar = useMemo(() => (kod ? pinleriDenetle([{ dosya: 'sablon.ino', icerik: kod }], fqbn) : []), [kod, fqbn])
  const eksikler = secili && kurulu ? secili.kutuphaneler(aile).filter((k) => !kurulu.has(k)) : []
  const adGecerli = /^[A-Za-z0-9_]{1,60}$/.test(ad)

  const olustur = async (): Promise<void> => {
    if (!secili || !kod || !adGecerli) return
    try {
      for (const k of eksikler) {
        setMesgul(t('“{ad}” kuruluyor…', { ad: k }))
        const sonuc = await kutuphaneKur(k, { operationId: crypto.randomUUID() })
        if (sonuc.durum === 'iptal') {
          setMesgul(null)
          return
        }
      }
      setMesgul(t('Proje oluşturuluyor…'))
      const info = await window.api.sketch.createFromTemplate(ad, kod)
      await addSketchToWorkspace(info)
      toastGoster(t('“{ad}” oluşturuldu. Kartı ve portu seçip Yükle’ye basabilirsiniz.', { ad: info.name }), 'basari')
      onKapat()
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('Proje oluşturulamadı'), 'hata')
      setMesgul(null)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="cloud-modal-scrim fixed inset-0 z-[60] flex items-center justify-center p-5"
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
        aria-label={t('Şablondan proje')}
        className="flex h-full max-h-[680px] w-full max-w-4xl overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        <div className="flex w-64 shrink-0 flex-col border-r border-hairline bg-chrome">
          <div className="border-b border-hairline px-4 py-3">
            <h2 className="text-[13.5px] font-semibold tracking-[-0.01em] text-ink">{t('Şablondan proje')}</h2>
            <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
              {t('Kart:')} <span className="text-ink-secondary">{fqbn ? AILE_ADI[aile] : t('seçilmedi')}</span>
              {!taninan && t(' · Arduino (AVR) varsayıldı')}
            </p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
            {KATEGORILER.map((kat) => {
              const liste = SABLONLAR.filter((s) => s.kategori === kat)
              if (liste.length === 0) return null
              return (
                <div key={kat} className="mb-2">
                  <div className="px-4 pb-1 pt-2 text-[11px] font-medium text-ink-muted">{t(kat)}</div>
                  {liste.map((s) => {
                    const ok = s.uyumlu.includes(aile)
                    const aktif = secili?.id === s.id
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => sec(s)}
                        className={cn(
                          'relative block w-full px-4 py-1.5 text-left text-[12.5px] transition-colors',
                          aktif ? 'secili-satir font-medium' : 'text-ink-secondary hover:bg-hover hover:text-ink',
                          !ok && 'opacity-45'
                        )}
                      >
                        {aktif && <span className="absolute inset-y-1 left-0 w-[2px] rounded-r bg-accent" />}
                        {t(s.ad)}
                        {!ok && <span className="ml-1.5 text-[11px] text-ink-muted">{t('{kartlar} gerekir', { kartlar: s.uyumlu.map((u) => AILE_ADI[u]).join(' / ') })}</span>}
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col bg-surface">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-hairline px-5">
            <h3 className="truncate text-[14px] font-semibold tracking-[-0.01em] text-ink">
              {t(secili ? secili.ad : 'Bir şablon seçin')}
            </h3>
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

          {!secili ? (
            <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
              <p className="text-[13.5px] font-semibold text-ink">{t('Hazır, çalışan projelerle başlayın.')}</p>
              <p className="mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-ink-muted">
                {t('Soldan bir şablon seçin; pinleri kendi bağlantınıza göre ayarlayın. Kod seçili kartınıza uyarlanır, bağlantı şeması ve gerekli kütüphaneler hazır gelir.')}
              </p>
            </div>
          ) : (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-[12px]">
                <p className="mb-4 leading-relaxed text-ink-secondary">{t(secili.ozet)}</p>

                {!uyumlu ? (
                  <Alert tur="warn">
                    {t('Bu şablon {kartlar} kartları için hazırlandı. Üst çubuktan uygun bir kart seçin.', { kartlar: secili.uyumlu.map((u) => AILE_ADI[u]).join(t(' veya ')) })}
                  </Alert>
                ) : (
                  <>
                    {secili.alanlar.length > 0 && (
                      <div className="mb-5 grid grid-cols-2 gap-x-4 gap-y-3">
                        {secili.alanlar.map((a) => {
                          const hata = alanHatasi(a, degerler[a.id] ?? '', t)
                          return (
                            <label key={a.id} className="block">
                              <span className="font-medium text-ink">{t(a.etiket)}</span>
                              {a.tur === 'secim' ? (
                                <select
                                  value={degerler[a.id] ?? ''}
                                  onChange={(e) => setDegerler((d) => ({ ...d, [a.id]: e.target.value }))}
                                  className={cn(SECICI_SINIFI, 'mt-1 flex w-full')}
                                >
                                  {a.secenekler?.map((s) => (
                                    <option key={s} value={s}>
                                      {s}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  value={degerler[a.id] ?? ''}
                                  onChange={(e) => setDegerler((d) => ({ ...d, [a.id]: e.target.value }))}
                                  className={cn(GIRDI_SINIFI, 'mt-1 block w-full', hata && 'border-status-err focus:border-status-err')}
                                />
                              )}
                              {hata ? (
                                <span className="mt-0.5 block text-[11px] text-status-err">{hata}</span>
                              ) : a.ipucu ? (
                                <span className="mt-0.5 block text-[11px] text-ink-muted">{t(a.ipucu)}</span>
                              ) : null}
                            </label>
                          )
                        })}
                      </div>
                    )}

                    <h4 className="mb-1.5 font-semibold text-ink">{t('Bağlantı')}</h4>
                    <ul className="mb-4 space-y-1 text-ink-secondary">
                      {secili.baglanti(degerler, aile, t).map((b, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-ink-muted" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>

                    {(secili.notlar?.(aile).length ?? 0) > 0 && (
                      <Alert tur="info" className="mb-4">
                        {secili.notlar?.(aile).map((n, i) => (
                          <p key={i}>{t(n)}</p>
                        ))}
                      </Alert>
                    )}

                    {sorunlar.length > 0 && (
                      <Alert tur="warn" baslik={t('Pin denetimi')} className="mb-4">
                        {sorunlar.map((s, i) => (
                          <p key={i}>{s.mesaj}</p>
                        ))}
                      </Alert>
                    )}

                    {secili.kutuphaneler(aile).length > 0 && (
                      <div className="mb-4">
                        <h4 className="mb-1.5 font-semibold text-ink">{t('Gerekli kütüphaneler')}</h4>
                        <ul className="space-y-1">
                          {secili.kutuphaneler(aile).map((k) => {
                            const var_ = kurulu?.has(k)
                            return (
                              <li key={k} className="flex items-center gap-2 text-ink-secondary">
                                <span
                                  className={cn(
                                    'h-1.5 w-1.5 rounded-full',
                                    kurulu === null ? 'bg-ink-muted' : var_ ? 'bg-status-ok' : 'bg-status-warn'
                                  )}
                                />
                                <span className="font-mono text-[11.5px]">{k}</span>
                                <span className="text-[11px] text-ink-muted">
                                  {kurulu === null ? '' : var_ ? t('kurulu') : t('oluştururken kurulacak')}
                                </span>
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    )}

                    <button type="button" onClick={() => setKodGoster((g) => !g)} className="text-[12px] font-medium text-accent-text hover:underline">
                      {kodGoster ? t('Kodu gizle') : t('Kodu önizle')}
                    </button>
                    {kodGoster && kod && (
                      <pre className="mt-2 max-h-64 overflow-auto rounded-panel border border-hairline bg-codeblock p-3 font-mono text-[11.5px] leading-relaxed text-ink">
                        {kod}
                      </pre>
                    )}
                  </>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-3 border-t border-hairline bg-chrome px-5 py-3">
                <label className="flex min-w-0 flex-1 items-center gap-2 text-[12px] text-ink-secondary">
                  {t('Proje adı')}
                  <input
                    value={ad}
                    onChange={(e) => setAd(e.target.value)}
                    maxLength={60}
                    className={cn(GIRDI_SINIFI, 'min-w-0 flex-1 font-mono', !adGecerli && 'border-status-err focus:border-status-err')}
                  />
                </label>
                {mesgul && <span className="text-[11.5px] text-ink-muted">{mesgul}</span>}
                <Tus tur="birincil" onClick={() => void olustur()} disabled={!kod || !adGecerli || Boolean(mesgul)}>
                  {eksikler.length > 0 ? t('Kütüphaneleri kur ve oluştur') : t('Projeyi oluştur')}
                </Tus>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

export default SablonSihirbazi
