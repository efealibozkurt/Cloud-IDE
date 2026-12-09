import { useEffect, useState, type ReactElement } from 'react'
import type { PinSorunu } from '@shared/pinCheck'
import { eksikBaslikBul } from '@shared/errorHints'
import { ipuclariniEslestir } from '@shared/kodDenetimi'
import type { DerlemeHatasi, LibrarySuggestionResult } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { ayniDosyaMi } from '../../utils/paths'
import { kutuphaneSembolleriniYenile } from '../editor/arduinoIntelliSense'
import { useT } from '../../i18n'
import { AiDugmesi } from '../common/AiDugmesi'

/** Dosya adını yoldan çıkarır (hem / hem \ ayraçlarını destekler) */
function dosyaAdi(yol: string): string {
  return yol.split(/[\\/]/).pop() ?? yol
}

const TUR_RENGI: Record<string, string> = {
  error: 'text-red-400',
  warning: 'text-amber-400',
  note: 'text-gray-500'
}
const TUR_ETIKETI: Record<string, string> = {
  error: 'Hata',
  warning: 'Uyarı',
  note: 'Not'
}

const KUCUK_DUGME =
  'rounded border border-panel-border px-2 py-0.5 text-[11px] text-gray-300 transition-colors hover:enabled:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-50'

/**
 * Alt panelin "Problems" sekmesi: son derlemedeki hata/uyarıları listeler.
 * Bir satıra tıklamak, dosyayı (sketch içindeyse) açıp o satıra gider. Her hatada "Açıkla" ile
 * Cloud AI'a hata ve çevresindeki kod gönderilir; eksik kütüphane hatalarında tek tıkla kurulum önerilir.
 */
function ProblemsPanel({ pinSorunlari }: { pinSorunlari: PinSorunu[] }): ReactElement {
  const t = useT()
  const { state, requestReveal } = useAppState()
  const { errors, currentOperation, denetim } = state.build
  // Kart/kütüphane ipuçları ilgili hatanın altına; hiçbir hataya bağlanamayanlar "Kart denetimi" bölümüne
  const { hataIpuclari, bagimsiz } = ipuclariniEslestir(errors, denetim?.ipuclari ?? [])
  const uyarilar = denetim?.uyarilar ?? []

  if (currentOperation === 'compile') {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-xs text-gray-500">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
        {t('Derleniyor...')}
      </div>
    )
  }

  if (errors.length === 0 && pinSorunlari.length === 0 && uyarilar.length === 0 && bagimsiz.length === 0) {
    return <p className="p-2 text-xs text-gray-500">{t('Sorun bulunamadı. Derlemek için Ctrl+R kullanın.')}</p>
  }

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden text-xs">
      {errors.map((hata, i) => (
        <HataSatiri key={i} hata={hata} ipuclari={hataIpuclari[i]} onGit={() => hata.dosya && void requestReveal(hata.dosya, hata.satir)} />
      ))}
      {pinSorunlari.length > 0 && (
        <>
          <div className="sticky top-0 border-b border-panel-border bg-panel-light px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-gray-500">
            {t('Pin denetimi · seçili karta göre')}
          </div>
          {pinSorunlari.map((s, i) => (
            <button
              key={`pin-${i}`}
              onClick={() => void requestReveal(s.dosya, s.satir)}
              className="flex w-full items-start gap-2 border-b border-panel-border px-2 py-1.5 text-left hover:bg-panel-border/50"
            >
              <span className={`shrink-0 font-semibold ${TUR_RENGI[s.tur]}`}>{t(TUR_ETIKETI[s.tur])}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-gray-300 [overflow-wrap:anywhere]">{s.mesaj}</span>
                <span className="block truncate text-gray-500">
                  {dosyaAdi(s.dosya)}:{s.satir}:{s.sutun}
                </span>
              </span>
            </button>
          ))}
        </>
      )}
      {(uyarilar.length > 0 || bagimsiz.length > 0) && (
        <>
          <div className="sticky top-0 border-b border-panel-border bg-panel-light px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-gray-500">
            {t('Kart denetimi · seçili karta göre')}
          </div>
          {uyarilar.map((u, i) => (
            <button
              key={`kart-${i}`}
              onClick={() => u.dosya && void requestReveal(u.dosya, u.satir ?? 1)}
              className="flex w-full items-start gap-2 border-b border-panel-border px-2 py-1.5 text-left hover:bg-panel-border/50"
            >
              <span className={`shrink-0 font-semibold ${TUR_RENGI.warning}`}>{t(TUR_ETIKETI.warning)}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-gray-300 [overflow-wrap:anywhere]">{u.mesaj}</span>
                {u.dosya && (
                  <span className="block truncate text-gray-500">
                    {dosyaAdi(u.dosya)}:{u.satir}:{u.sutun}
                  </span>
                )}
              </span>
            </button>
          ))}
          {bagimsiz.map((ip, i) => (
            <div key={`ipucu-${i}`} className="flex items-start gap-2 border-b border-panel-border px-2 py-1.5">
              <span className="shrink-0 font-semibold text-sky-400">{t('İpucu')}</span>
              <span className="min-w-0 flex-1 text-gray-300 [overflow-wrap:anywhere]">{ip}</span>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

/** Bir derleme hatasının altındaki kart/kütüphane ipucu satırları */
function IpucuSatirlari({ ipuclari }: { ipuclari: string[] }): ReactElement {
  const t = useT()
  return (
    <div className="space-y-1 px-2 pb-1.5 pl-[3.25rem]">
      {ipuclari.map((ip, i) => (
        <p key={i} className="flex items-start gap-1.5 text-[11px] text-gray-400 [overflow-wrap:anywhere]" title={t('Kurulu kart paketi ve kütüphanelerden')}>
          <span aria-hidden>💡</span>
          <span className="min-w-0 flex-1">{ip}</span>
        </p>
      ))}
    </div>
  )
}

function HataSatiri({ hata, ipuclari, onGit }: { hata: DerlemeHatasi; ipuclari?: string[]; onGit: () => void }): ReactElement {
  const t = useT()
  const { state, askDretAi } = useAppState()
  const baslik = hata.tur === 'error' ? eksikBaslikBul(hata.mesaj, hata.hamMetin) : null

  const aiyaSor = async (): Promise<void> => {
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
    askDretAi(
      parca,
      `Derleme hatası (${dosyaAdi(hata.dosya)}:${hata.satir}): ${hata.mesaj}${kart}\n\nBu hata ne anlama geliyor? Önce nedenini kısaca açıkla, sonra nasıl düzelteceğimi göster.`,
      { filePath: hata.dosya, startLine: bas, endLine: son, startColumn: 1, endColumn: (satirlar[son - 1]?.length ?? 0) + 1 }
    )
  }

  return (
    <div className="border-b border-panel-border">
      <div className="flex items-start gap-2 px-2 py-1.5 hover:bg-panel-border/50">
        <button onClick={onGit} className="flex min-w-0 flex-1 items-start gap-2 text-left">
          <span className={`shrink-0 font-semibold ${TUR_RENGI[hata.tur]}`}>{t(TUR_ETIKETI[hata.tur])}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-gray-300 [overflow-wrap:anywhere]">{hata.mesaj}</span>
            {hata.dosya && (
              <span className="block truncate text-gray-500">
                {dosyaAdi(hata.dosya)}:{hata.satir}:{hata.sutun}
              </span>
            )}
          </span>
        </button>
        {hata.tur !== 'note' && hata.dosya && (
          <AiDugmesi onClick={() => void aiyaSor()} title={t("Hatayı ve çevresindeki kodu Cloud AI'a gönder")}>
            {t('Açıkla')}
          </AiDugmesi>
        )}
      </div>
      {ipuclari && ipuclari.length > 0 && <IpucuSatirlari ipuclari={ipuclari} />}
      {baslik && <EksikKutuphane baslik={baslik} />}
    </div>
  )
}

/** "X.h bulunamadı" hatası için kurulabilecek kütüphaneleri getirir; tek tıkla kurar ve derler. */
function EksikKutuphane({ baslik }: { baslik: string }): ReactElement {
  const t = useT()
  const { compileActive } = useAppState()
  const { toastGoster } = useToast()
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
      await window.api.arduinoCli.installLibrary(ad, undefined, crypto.randomUUID())
      void kutuphaneSembolleriniYenile(true)
      toastGoster(t('“{ad}” kuruldu', { ad }), 'basari')
      setSonuc((s) => (s && s !== 'hata' ? { ...s, adaylar: s.adaylar.map((a) => (a.name === ad ? { ...a, installed: true } : a)) } : s))
      if (sonraDerle) await compileActive()
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('“{ad}” kurulamadı', { ad }), 'hata')
    } finally {
      setKuruluyor(null)
    }
  }

  const kutu = 'mx-2 mb-2 rounded-[6px] border border-accent/40 bg-accent/[0.07] px-2.5 py-2 text-gray-300'

  if (sonuc === null) return <div className={`${kutu} text-gray-500`}>{t('“{baslik}” için kütüphane aranıyor…', { baslik })}</div>
  if (sonuc === 'hata') {
    return <div className={`${kutu} text-gray-400`}>{t('“{baslik}” için öneri alınamadı. Kütüphane yöneticisinden elle arayabilirsiniz.', { baslik })}</div>
  }
  if (sonuc.kartPaketiBasligi) {
    return (
      <div className={kutu}>
        {t('“{baslik}” kart paketiyle birlikte gelir. Seçili kartın doğru olduğundan ve kart paketinin kurulu olduğundan emin olun (Kart yöneticisi).', { baslik })}
      </div>
    )
  }
  if (sonuc.adaylar.length === 0) {
    return <div className={`${kutu} text-gray-400`}>{t('“{baslik}” kütüphane dizininde bulunamadı. Kütüphaneyi GitHub’dan .zip olarak elle eklemeniz gerekebilir.', { baslik })}</div>
  }
  return (
    <div className={kutu}>
      <p className="mb-1.5 text-gray-400">{t('“{baslik}” için kurulabilecek kütüphane:', { baslik })}</p>
      <ul className="space-y-1.5">
        {sonuc.adaylar.map((a, i) => (
          <li key={a.name} className="flex items-center gap-2">
            <span className="min-w-0 flex-1">
              <span className="font-medium text-gray-100">{a.name}</span>
              {i === 0 && <span className="ml-1.5 text-[10.5px] text-accent">{t('önerilen')}</span>}
              {a.sentence && <span className="block truncate text-[11px] text-gray-500">{a.sentence}</span>}
            </span>
            {a.installed ? (
              <button onClick={() => void compileActive()} className={KUCUK_DUGME}>
                {t('Kurulu · derle')}
              </button>
            ) : (
              <>
                <button onClick={() => void kur(a.name, true)} disabled={kuruluyor !== null} className={KUCUK_DUGME}>
                  {kuruluyor === a.name ? t('Kuruluyor…') : t('Kur ve derle')}
                </button>
                <button onClick={() => void kur(a.name, false)} disabled={kuruluyor !== null} className={KUCUK_DUGME}>
                  {t('Yalnız kur')}
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default ProblemsPanel
