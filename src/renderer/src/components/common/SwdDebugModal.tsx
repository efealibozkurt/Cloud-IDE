import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import { Bug, Loader2, Pause, Play, RotateCw, StepForward, X } from 'lucide-react'
import type { SwdDurum, SwdOlay } from '@shared/types'
import type { SwdKayit } from '@shared/swdProtokol'
import { useT } from '../../i18n'

interface Props {
  onKapat: () => void
}

/**
 * SWD hata ayıklama penceresi: st-util (GDB sunucusu) üzerinden kayıt/bellek okuma,
 * duraklat/devam/adımla ve donanım kesme noktaları. Modal açılınca otomatik bağlanır.
 */
function SwdDebugModal({ onKapat }: Props): ReactElement {
  const t = useT()
  const [durum, setDurum] = useState<SwdDurum>({ bagli: false, calisiyor: false, port: null })
  const [kayitlar, setKayitlar] = useState<SwdKayit[]>([])
  const [bellekAdres, setBellekAdres] = useState('0x08000000')
  const [bellekUzunluk, setBellekUzunluk] = useState('64')
  const [bellekDokum, setBellekDokum] = useState('')
  const [kesmeAdres, setKesmeAdres] = useState('')
  const [kesmeler, setKesmeler] = useState<string[]>([])
  const [log, setLog] = useState<string[]>([])
  const [mesgul, setMesgul] = useState(false)
  const [baglaniyor, setBaglaniyor] = useState(true)
  const bitisRef = useRef(false)
  const tRef = useRef(t)
  tRef.current = t
  const onKapatRef = useRef(onKapat)
  onKapatRef.current = onKapat

  const logEkle = useCallback((satir: string) => {
    setLog((eski) => [...eski.slice(-120), satir])
  }, [])

  const hataMetni = (e: unknown): string => (e instanceof Error ? e.message : String(e))

  const baglan = useCallback(async (): Promise<void> => {
    setBaglaniyor(true)
    setMesgul(true)
    try {
      const sonuc = await window.api.swd.baslat()
      if (bitisRef.current) return
      setDurum(sonuc.durum)
      setKayitlar(sonuc.kayitlar)
      logEkle(t('SWD bağlandı (port {port}).', { port: String(sonuc.durum.port ?? '') }))
    } catch (e) {
      logEkle(t('SWD bağlantısı kurulamadı: {hata}', { hata: hataMetni(e) }))
      setDurum({ bagli: false, calisiyor: false, port: null })
    } finally {
      if (!bitisRef.current) {
        setBaglaniyor(false)
        setMesgul(false)
      }
    }
  }, [logEkle, t])

  const baglanRef = useRef(baglan)
  baglanRef.current = baglan

  useEffect(() => {
    // Yalnızca modal açıldığında bir kez bağlan; üst bileşen her yeniden çizildiğinde oturumu yeniden başlatma
    bitisRef.current = false
    void baglanRef.current()
    const olayKaldir = window.api.swd.onOlay((olay: SwdOlay) => {
      const cevir = tRef.current
      if (olay.tur === 'durdu') {
        setDurum((eski) => ({ ...eski, bagli: true, calisiyor: false }))
        setKayitlar(olay.kayitlar)
        logEkle(cevir('Hedef durdu ({sebep})', { sebep: olay.sebep }))
        setMesgul(false)
      } else {
        setDurum((eski) => ({ ...eski, bagli: false, calisiyor: false, port: null }))
        logEkle(cevir('SWD bağlantısı koptu: {mesaj}', { mesaj: olay.mesaj }))
        setMesgul(false)
      }
    })
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onKapatRef.current()
    }
    window.addEventListener('keydown', tus)
    return () => {
      bitisRef.current = true
      olayKaldir()
      window.removeEventListener('keydown', tus)
      void window.api.swd.kapat()
    }
  }, [logEkle])

  const komut = async (_ad: string, gorev: () => Promise<void>): Promise<void> => {
    if (mesgul) return
    setMesgul(true)
    try {
      await gorev()
    } catch (e) {
      logEkle(t('SWD komutu başarısız: {hata}', { hata: hataMetni(e) }))
    } finally {
      if (!bitisRef.current) setMesgul(false)
    }
  }

  const devam = (): void => {
    void komut('devam', async () => {
      const yeni = await window.api.swd.devam()
      setDurum(yeni)
      logEkle(t('Hedef çalışıyor…'))
    })
  }

  const duraklat = (): void => {
    void komut('duraklat', async () => {
      const yeni = await window.api.swd.duraklat()
      setDurum(yeni)
      // Hedef durunca servis 'durdu' olayı yollar; kayıtlar o olayla güncellenir
    })
  }

  const adimla = (): void => {
    void komut('adimla', async () => {
      const sonuc = await window.api.swd.adimla()
      setDurum(sonuc.durum)
      setKayitlar(sonuc.kayitlar)
      logEkle(t('Adım tamamlandı.'))
    })
  }

  const kayitlariOku = (): void => {
    void komut('kayitlar', async () => {
      setKayitlar(await window.api.swd.kayitlar())
      logEkle(t('Kayıtlar güncellendi.'))
    })
  }

  const bellekOku = (): void => {
    void komut('bellek', async () => {
      const uzunluk = Number(bellekUzunluk)
      if (!Number.isInteger(uzunluk) || uzunluk < 1 || uzunluk > 4096) {
        logEkle(t('Geçersiz uzunluk (1–4096).'))
        setMesgul(false)
        return
      }
      const sonuc = await window.api.swd.bellekOku(bellekAdres, uzunluk)
      setBellekDokum(sonuc.dokum)
      logEkle(t('Bellek okundu: {adres} ({uzunluk} bayt)', { adres: sonuc.adres, uzunluk: String(sonuc.uzunluk) }))
    })
  }

  const kesmeEkle = (): void => {
    if (!kesmeAdres.trim()) return
    void komut('kesmeEkle', async () => {
      setKesmeler(await window.api.swd.kesmeEkle(kesmeAdres.trim()))
      logEkle(t('Kesme noktası eklendi: {adres}', { adres: kesmeAdres.trim() }))
      setKesmeAdres('')
    })
  }

  const kesmeSil = (adres: string): void => {
    void komut('kesmeSil', async () => {
      setKesmeler(await window.api.swd.kesmeSil(adres))
      logEkle(t('Kesme noktası kaldırıldı: {adres}', { adres }))
    })
  }

  const kapat = (): void => {
    void window.api.swd.kapat().finally(() => onKapat())
  }

  const etkin = durum.bagli && !baglaniyor
  const dugmeSinifi =
    'inline-flex h-[28px] items-center gap-1.5 rounded-[6px] border border-hairline bg-elevated px-2.5 text-[12px] font-medium text-ink transition-colors hover:enabled:bg-hover disabled:cursor-not-allowed disabled:opacity-45'

  return (
    <div className="cloud-modal-scrim fixed inset-0 z-[80] flex items-center justify-center p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('SWD hata ayıklama')}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-hairline bg-chrome px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Bug className="h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="truncate text-[14px] font-semibold text-ink">{t('SWD Hata Ayıklama (ST-Link / st-util)')}</h2>
              <p className="truncate text-[11px] text-ink-muted">
                {durum.bagli
                  ? durum.calisiyor
                    ? `${t('Bağlı · port {port}', { port: String(durum.port ?? '') })} · ${t('Hedef çalışıyor')}`
                    : `${t('Bağlı · port {port}', { port: String(durum.port ?? '') })} · ${t('Hedef durdu')}`
                  : baglaniyor
                    ? t('Bağlanıyor…')
                    : t('Bağlı değil')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={kapat}
            aria-label={t('Kapat')}
            title={t('Kapat')}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-hairline bg-surface px-4 py-2.5">
          {!durum.bagli && (
            <button type="button" onClick={() => void baglan()} disabled={mesgul || baglaniyor} className={dugmeSinifi}>
              {baglaniyor ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCw className="h-3.5 w-3.5" />}
              {t('Yeniden bağlan')}
            </button>
          )}
          <button type="button" onClick={duraklat} disabled={!etkin || !durum.calisiyor || mesgul} className={dugmeSinifi}>
            <Pause className="h-3.5 w-3.5" />
            {t('Duraklat')}
          </button>
          <button type="button" onClick={devam} disabled={!etkin || durum.calisiyor || mesgul} className={dugmeSinifi}>
            <Play className="h-3.5 w-3.5" />
            {t('Devam')}
          </button>
          <button type="button" onClick={adimla} disabled={!etkin || durum.calisiyor || mesgul} className={dugmeSinifi}>
            <StepForward className="h-3.5 w-3.5" />
            {t('Adımla')}
          </button>
          <button type="button" onClick={kayitlariOku} disabled={!etkin || durum.calisiyor || mesgul} className={dugmeSinifi}>
            {t('Kayıtları Oku')}
          </button>
          <span className="ml-auto text-[11px] text-ink-muted">
            {t('Bağlanınca hedef durdurulur; kapatınca çalışmaya bırakılır.')}
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <section className="rounded-panel border border-hairline bg-elevated p-3">
              <h3 className="mb-2 text-[12px] font-semibold text-ink">{t('Kayıtlar')}</h3>
              {kayitlar.length === 0 ? (
                <p className="text-[12px] text-ink-muted">{durum.bagli ? t('Kayıt yok; Yenile düğmesine basın.') : t('Bağlanınca kayıtlar okunur.')}</p>
              ) : (
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11.5px] sm:grid-cols-3">
                  {kayitlar.map((k) => (
                    <div key={k.ad} className="flex items-center justify-between gap-2 border-b border-hairline/60 py-0.5">
                      <span className={k.ad === 'pc' ? 'font-bold text-accent-text' : 'text-ink-muted'}>{k.ad}</span>
                      <span className="tabular-nums text-ink">{k.hex}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-panel border border-hairline bg-elevated p-3">
              <h3 className="mb-2 text-[12px] font-semibold text-ink">{t('Bellek Oku')}</h3>
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-[11px] text-ink-muted">
                  {t('Adres')}
                  <input
                    value={bellekAdres}
                    onChange={(e) => setBellekAdres(e.target.value)}
                    className="mt-1 block h-7 w-[120px] rounded-control border border-hairline bg-inset px-2 font-mono text-[11.5px] text-ink outline-none focus:border-accent-text"
                  />
                </label>
                <label className="text-[11px] text-ink-muted">
                  {t('Uzunluk (bayt)')}
                  <input
                    value={bellekUzunluk}
                    onChange={(e) => setBellekUzunluk(e.target.value)}
                    className="mt-1 block h-7 w-[76px] rounded-control border border-hairline bg-inset px-2 font-mono text-[11.5px] text-ink outline-none focus:border-accent-text"
                  />
                </label>
                <button type="button" onClick={bellekOku} disabled={!etkin || durum.calisiyor || mesgul} className={dugmeSinifi}>
                  {t('Oku')}
                </button>
              </div>
              <pre className="mt-2 max-h-[130px] overflow-auto rounded-control bg-inset p-2 font-mono text-[11px] leading-relaxed text-ink-secondary">{bellekDokum || '—'}</pre>
            </section>
          </div>

          <section className="mt-4 rounded-panel border border-hairline bg-elevated p-3">
            <h3 className="mb-2 text-[12px] font-semibold text-ink">{t('Kesme noktaları ({n})', { n: String(kesmeler.length) })}</h3>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={kesmeAdres}
                onChange={(e) => setKesmeAdres(e.target.value)}
                placeholder="0x08001234"
                aria-label={t('Kesme noktası adresi')}
                className="h-7 w-[170px] rounded-control border border-hairline bg-inset px-2 font-mono text-[11.5px] text-ink outline-none placeholder:text-ink-muted focus:border-accent-text"
              />
              <button type="button" onClick={kesmeEkle} disabled={!etkin || durum.calisiyor || mesgul || !kesmeAdres.trim()} className={dugmeSinifi}>
                {t('Ekle')}
              </button>
              {kesmeler.length === 0 ? (
                <span className="text-[11.5px] text-ink-muted">{t('Kesme noktası yok')}</span>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {kesmeler.map((adres) => (
                    <li key={adres} className="flex items-center gap-1 rounded-control border border-hairline bg-inset px-2 py-0.5 font-mono text-[11.5px] text-ink">
                      {adres}
                      <button
                        type="button"
                        onClick={() => kesmeSil(adres)}
                        disabled={!etkin || durum.calisiyor || mesgul}
                        aria-label={t('Kesme noktasını kaldır: {adres}', { adres })}
                        title={t('Sil')}
                        className="ml-1 text-ink-muted hover:text-status-err disabled:opacity-40"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="mt-4 rounded-panel border border-hairline bg-elevated p-3">
            <h3 className="mb-1.5 text-[12px] font-semibold text-ink">{t('Günlük')}</h3>
            <pre className="max-h-[120px] overflow-auto whitespace-pre-wrap rounded-control bg-inset p-2 font-mono text-[11px] leading-relaxed text-ink-secondary">{log.join('\n') || '—'}</pre>
          </section>
        </div>
      </div>
    </div>
  )
}

export default SwdDebugModal
