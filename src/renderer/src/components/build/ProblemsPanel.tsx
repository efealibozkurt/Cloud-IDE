import { useEffect, useState, type ReactElement } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Lightbulb, Loader2, Wrench } from 'lucide-react'
import type { PinSorunu } from '@shared/pinCheck'
import { eksikBaslikBul } from '@shared/errorHints'
import { ipuclariniEslestir } from '@shared/kodDenetimi'
import type { DerlemeHatasi, LibrarySuggestionResult } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import { useBasitMod } from '../../hooks/useBasitMod'
import { useAgent } from '../../state/AgentContext'
import { useToast } from '../../state/ToastContext'
import { useSimulasyonModelleri } from '../../state/SimulasyonModelContext'
import { ayniDosyaMi } from '../../utils/paths'
import { kutuphaneSembolleriniYenile } from '../editor/arduinoIntelliSense'
import { cevir, useI18n, useT } from '../../i18n'
import { hataAciklamasi } from '@shared/turkceKod'
import { AiDugmesi } from '../common/AiDugmesi'
import { Tus } from '../common/Tus'
import { cn } from '../../utils/cn'

function dosyaAdi(yol: string): string {
  return yol.split(/[\\/]/).pop() ?? yol
}

const TUR_RENGI: Record<string, string> = {
  error: 'text-status-err',
  warning: 'text-status-warn',
  note: 'text-ink-muted'
}
const TUR_ETIKETI: Record<string, string> = {
  error: 'Hata',
  warning: 'Uyarı',
  note: 'Not'
}

function TurIkonu({ tur }: { tur: string }): ReactElement {
  if (tur === 'error') return <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-err" strokeWidth={1.85} />
  if (tur === 'warning') return <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-warn" strokeWidth={1.85} />
  return <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted" strokeWidth={1.85} />
}

/**
 * Alt panelin "Problems" sekmesi: son derlemedeki hata/uyarıları kutusuz hairline satırlarda
 * ikon + renk ile gösterir (WCAG 1.4.1).
 */
function ProblemsPanel({ pinSorunlari }: { pinSorunlari: PinSorunu[] }): ReactElement {
  const t = useT()
  const { state, requestReveal } = useAppState()
  const { errors, currentOperation, denetim } = state.build
  const { hataIpuclari, bagimsiz } = ipuclariniEslestir(errors, denetim?.ipuclari ?? [])
  const uyarilar = denetim?.uyarilar ?? []

  if (currentOperation === 'compile') {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-[12px] text-ink-muted">
        <Loader2 className="h-4 w-4 animate-spin text-accent-text" />
        {t('Derleniyor...')}
      </div>
    )
  }

  if (errors.length === 0 && pinSorunlari.length === 0 && uyarilar.length === 0 && bagimsiz.length === 0) {
    return (
      <div className="flex items-center gap-2 px-3 py-4 text-[12px] text-ink-muted">
        <CheckCircle2 className="h-4 w-4 text-status-ok" strokeWidth={1.75} />
        <span>{t('Sorun bulunamadı. Derlemek için Ctrl+R kullanın.')}</span>
      </div>
    )
  }

  return (
    <div className="h-full overflow-x-hidden overflow-y-auto text-[12px]">
      <div className="divide-y divide-hairline">
        {errors.map((hata, i) => (
          <HataSatiri
            key={i}
            hata={hata}
            ipuclari={hataIpuclari[i]}
            onGit={() => hata.dosya && void requestReveal(hata.dosya, hata.satir)}
          />
        ))}
      </div>

      {pinSorunlari.length > 0 && (
        <>
          <div className="sticky top-0 border-y border-hairline bg-chrome px-3 py-1 text-[11px] font-medium text-ink-muted">
            {t('Pin denetimi · seçili karta göre')}
          </div>
          <div className="divide-y divide-hairline">
            {pinSorunlari.map((s, i) => (
              <button
                key={`pin-${i}`}
                type="button"
                onClick={() => void requestReveal(s.dosya, s.satir)}
                className="flex w-full items-start gap-2 px-3 py-2 text-left transition-colors hover:bg-hover"
              >
                <TurIkonu tur={s.tur} />
                <span className={cn('w-10 shrink-0 text-[11px] font-semibold', TUR_RENGI[s.tur])}>{t(TUR_ETIKETI[s.tur])}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-ink [overflow-wrap:anywhere]">{s.mesaj}</span>
                  <span className="mt-0.5 block truncate font-mono text-[11px] tabular-nums text-ink-muted">
                    {dosyaAdi(s.dosya)}:{s.satir}:{s.sutun}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {(uyarilar.length > 0 || bagimsiz.length > 0) && (
        <>
          <div className="sticky top-0 border-y border-hairline bg-chrome px-3 py-1 text-[11px] font-medium text-ink-muted">
            {t('Kart denetimi · seçili karta göre')}
          </div>
          <div className="divide-y divide-hairline">
            {uyarilar.map((u, i) => (
              <button
                key={`kart-${i}`}
                type="button"
                onClick={() => u.dosya && void requestReveal(u.dosya, u.satir ?? 1)}
                className="flex w-full items-start gap-2 px-3 py-2 text-left transition-colors hover:bg-hover"
              >
                <TurIkonu tur="warning" />
                <span className={cn('w-10 shrink-0 text-[11px] font-semibold', TUR_RENGI.warning)}>{t(TUR_ETIKETI.warning)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-ink [overflow-wrap:anywhere]">{u.mesaj}</span>
                  {u.dosya && (
                    <span className="mt-0.5 block truncate font-mono text-[11px] tabular-nums text-ink-muted">
                      {dosyaAdi(u.dosya)}:{u.satir}:{u.sutun}
                    </span>
                  )}
                </span>
              </button>
            ))}
            {bagimsiz.map((ip, i) => (
              <div key={`ipucu-${i}`} className="flex items-start gap-2 px-3 py-2">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-text" strokeWidth={1.8} />
                <span className="w-10 shrink-0 text-[11px] font-semibold text-accent-text">{t('İpucu')}</span>
                <span className="min-w-0 flex-1 text-ink-secondary [overflow-wrap:anywhere]">{ip}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function IpucuSatirlari({ ipuclari }: { ipuclari: string[] }): ReactElement {
  const t = useT()
  return (
    <div className="space-y-1 px-3 pb-2 pl-11">
      {ipuclari.map((ip, i) => (
        <p key={i} className="flex items-start gap-1.5 text-[11px] text-ink-secondary [overflow-wrap:anywhere]" title={t('Kurulu kart paketi ve kütüphanelerden')}>
          <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-accent-text" strokeWidth={1.8} />
          <span className="min-w-0 flex-1">{ip}</span>
        </p>
      ))}
    </div>
  )
}

function HataSatiri({ hata, ipuclari, onGit }: { hata: DerlemeHatasi; ipuclari?: string[]; onGit: () => void }): ReactElement {
  const t = useT()
  const { state, askDretAi, toggleDretAi } = useAppState()
  const agent = useAgent()
  const baslik = hata.tur === 'error' ? eksikBaslikBul(hata.mesaj, hata.hamMetin) : null
  const basit = useBasitMod()
  const turkceYaziyor = useAppState().state.settings?.kodDili === 'turkce'
  const { dil } = useI18n()
  const aciklama = (basit || turkceYaziyor) && dil === 'tr' ? hataAciklamasi(hata.mesaj) : null

  const baglamOku = async (): Promise<{
    parca: string
    kart: string
    bas: number
    son: number
    sonSutun: number
  }> => {
    const acik = state.sketch.tabs.find((sekme) => ayniDosyaMi(sekme.path, hata.dosya))
    let icerik = acik?.content
    if (icerik === undefined) {
      try {
        icerik = await window.api.sketch.readFile(hata.dosya)
      } catch {
        icerik = ''
      }
    }
    const satirlar = icerik.split('\n')
    const bas = Math.max(1, hata.satir - 8)
    const son = Math.min(satirlar.length, hata.satir + 8)
    const parca = satirlar.slice(bas - 1, son).join('\n')
    const kart = state.arduinoCli.selectedFqbn ? `\nKart: ${state.arduinoCli.selectedFqbn}` : ''
    return { parca, kart, bas, son, sonSutun: (satirlar[son - 1]?.length ?? 0) + 1 }
  }

  const aiyaSor = async (): Promise<void> => {
    const { parca, kart, bas, son, sonSutun } = await baglamOku()
    askDretAi(
      parca,
      cevir('Derleme hatası ({yer}): {mesaj}{kart}\n\nBu hata ne anlama geliyor? Önce nedenini kısaca açıkla, sonra nasıl düzelteceğimi göster.', { yer: `${dosyaAdi(hata.dosya)}:${hata.satir}`, mesaj: hata.mesaj, kart }),
      { filePath: hata.dosya, startLine: bas, endLine: son, startColumn: 1, endColumn: sonSutun }
    )
  }

  const aiIleDuzelt = async (): Promise<void> => {
    if (agent.calisiyor) return
    const { parca, kart, bas, son } = await baglamOku()
    if (!state.dretAi.open) toggleDretAi()
    void agent.gonder(
      cevir('Derleme hatasını düzelt ve yeniden derleyerek doğrula.\nDosya: {yer}\nHata: {mesaj}{kart}', { yer: `${hata.dosya}:${hata.satir}:${hata.sutun}`, mesaj: hata.mesaj, kart }),
      { kod: parca, aralik: { filePath: hata.dosya, startLine: bas, endLine: son } }
    )
  }

  return (
    <div>
      <div className="flex items-start gap-2 px-3 py-2 transition-colors hover:bg-hover">
        <button type="button" onClick={onGit} className="flex min-w-0 flex-1 items-start gap-2 text-left">
          <TurIkonu tur={hata.tur} />
          <span className={cn('w-10 shrink-0 text-[11px] font-semibold', TUR_RENGI[hata.tur])}>{t(TUR_ETIKETI[hata.tur])}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-ink [overflow-wrap:anywhere]">{hata.mesaj}</span>
            {hata.dosya && (
              <span className="mt-0.5 block truncate font-mono text-[11px] tabular-nums text-ink-muted">
                {dosyaAdi(hata.dosya)}:{hata.satir}:{hata.sutun}
              </span>
            )}
          </span>
        </button>
        {hata.tur !== 'note' && hata.dosya && (
          <div className="flex shrink-0 items-center gap-1">
            {hata.tur === 'error' && state.sketch.info && (
              <Tus
                tur="birincil"
                onClick={() => void aiIleDuzelt()}
                disabled={agent.calisiyor}
                title={t('Cloud AI ile hatayı doğrudan düzelt ve yeniden derle')}
                className="h-6 px-2 text-[11px]"
              >
                <Wrench className="h-3 w-3" strokeWidth={1.9} />
                <span>{t('AI ile Düzelt')}</span>
              </Tus>
            )}
            <AiDugmesi onClick={() => void aiyaSor()} title={t("Hatayı ve çevresindeki kodu Cloud AI'a gönder")}>
              {t('Açıkla')}
            </AiDugmesi>
          </div>
        )}
      </div>
      {aciklama && <IpucuSatirlari ipuclari={[aciklama]} />}
      {ipuclari && ipuclari.length > 0 && <IpucuSatirlari ipuclari={ipuclari} />}
      {baslik && <EksikKutuphane baslik={baslik} />}
    </div>
  )
}

function EksikKutuphane({ baslik }: { baslik: string }): ReactElement {
  const t = useT()
  const { compileActive } = useAppState()
  const { toastGoster } = useToast()
  const { kutuphaneKur } = useSimulasyonModelleri()
  const [sonuc, setSonuc] = useState<LibrarySuggestionResult | null | 'hata'>(null)
  const [kuruluyor, setKuruluyor] = useState<string | null>(null)

  useEffect(() => {
    let iptal = false
    window.api.arduinoCli
      .suggestLibrary(baslik)
      .then((s) => !iptal && setSonuc(s))
      .catch(() => !iptal && setSonuc('hata'))
    return () => {
      iptal = true
    }
  }, [baslik])

  const kur = async (ad: string, sonraDerle: boolean): Promise<void> => {
    setKuruluyor(ad)
    try {
      const sonucKur = await kutuphaneKur(ad, { operationId: crypto.randomUUID() })
      if (sonucKur.durum === 'iptal') return
      void kutuphaneSembolleriniYenile(true)
      if (sonucKur.modelKuruldu && sonucKur.model) {
        toastGoster(t('“{ad}” ve {model} simülatör modeli kuruldu', { ad, model: t(sonucKur.model.ad) }), 'basari')
      } else {
        toastGoster(t('“{ad}” kuruldu', { ad }), 'basari')
      }
      if (sonucKur.modelHata) {
        toastGoster(t('“{ad}” kuruldu ama simülatör modeli kurulamadı: {hata}', { ad, hata: sonucKur.modelHata }), 'hata')
      }
      setSonuc((s) => (s && s !== 'hata' ? { ...s, adaylar: s.adaylar.map((a) => (a.name === ad ? { ...a, installed: true } : a)) } : s))
      if (sonraDerle) await compileActive()
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('“{ad}” kurulamadı', { ad }), 'hata')
    } finally {
      setKuruluyor(null)
    }
  }

  const kutu = 'mx-3 mb-2.5 ml-11 rounded-control border border-accent-border bg-accent-soft px-3 py-2 text-[11.5px] text-ink-secondary'

  if (sonuc === null) return <div className={cn(kutu, 'text-ink-muted')}>{t('“{baslik}” için kütüphane aranıyor…', { baslik })}</div>
  if (sonuc === 'hata') {
    return <div className={kutu}>{t('“{baslik}” için öneri alınamadı. Kütüphane yöneticisinden elle arayabilirsiniz.', { baslik })}</div>
  }
  if (sonuc.kartPaketiBasligi) {
    return (
      <div className={kutu}>
        {t('“{baslik}” kart paketiyle birlikte gelir. Seçili kartın doğru olduğundan ve kart paketinin kurulu olduğundan emin olun (Kart yöneticisi).', { baslik })}
      </div>
    )
  }
  if (sonuc.adaylar.length === 0) {
    return <div className={kutu}>{t('“{baslik}” kütüphane dizininde bulunamadı. Kütüphaneyi GitHub’dan .zip olarak elle eklemeniz gerekebilir.', { baslik })}</div>
  }
  return (
    <div className={kutu}>
      <p className="mb-2 text-ink-secondary">{t('“{baslik}” için kurulabilecek kütüphane:', { baslik })}</p>
      <ul className="divide-y divide-hairline">
        {sonuc.adaylar.map((a, i) => (
          <li key={a.name} className="flex items-center gap-2 py-1.5 first:pt-0 last:pb-0">
            <span className="min-w-0 flex-1">
              <span className="font-semibold text-ink">{a.name}</span>
              {i === 0 && <span className="ml-1.5 text-[11px] font-medium text-accent-text">{t('önerilen')}</span>}
              {a.sentence && <span className="block truncate text-[11px] text-ink-muted">{a.sentence}</span>}
            </span>
            {a.installed ? (
              <Tus onClick={() => void compileActive()}>{t('Kurulu · derle')}</Tus>
            ) : (
              <div className="flex shrink-0 gap-1">
                <Tus tur="birincil" onClick={() => void kur(a.name, true)} disabled={kuruluyor !== null}>
                  {kuruluyor === a.name ? t('Kuruluyor…') : t('Kur ve derle')}
                </Tus>
                <Tus onClick={() => void kur(a.name, false)} disabled={kuruluyor !== null}>
                  {t('Yalnız kur')}
                </Tus>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default ProblemsPanel
