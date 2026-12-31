import { useState, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Plus, Trash2, X } from 'lucide-react'
import type { DersKarti } from '@shared/dersler'
import { bosBaslangic, dersSatirlari, ozelDersDogrula, type OzelDers } from '@shared/ozelDers'
import { useT } from '../../i18n'
import { Tus } from '../common/Tus'

interface Props {
  /** Çözümün yazıldığı projenin .ino içeriği */
  cozum: string
  projeAdi: string
  kart: DersKarti
  onKaydet: (ders: OzelDers) => void
  onKapat: () => void
}

interface Adim {
  anahtar: number
  metin: string
  /** `satirlar` içindeki sıra; boşsa adım işaretlenmez */
  secim: string
}

const GIRDI =
  'w-full rounded-control border border-hairline bg-canvas px-2.5 py-1.5 text-[12px] text-ink outline-none placeholder:text-ink-muted focus:border-accent-border'

const Alan = ({ ad, ipucu, children }: { ad: string; ipucu?: string; children: ReactNode }): ReactElement => (
  <label className="block">
    <span className="mb-1 block text-[11.5px] font-medium text-ink-secondary">
      {ad}
      {ipucu && <span className="font-normal text-ink-muted"> · {ipucu}</span>}
    </span>
    {children}
  </label>
)

const satirlaraBol = (metin: string): string[] =>
  metin
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)

/** Öğretmen, açık projeyi çözüm kabul edip adımlarını yazar; ders tek bir dosya olarak kaydedilir */
function DersHazirlaPenceresi({ cozum, projeAdi, kart, onKaydet, onKapat }: Props): ReactElement {
  const t = useT()
  const [satirlar] = useState(() => dersSatirlari(cozum))
  const [baslik, setBaslik] = useState(projeAdi.replace(/_+/g, ' '))
  const [ozet, setOzet] = useState('')
  const [parcalar, setParcalar] = useState('')
  const [baglanti, setBaglanti] = useState('')
  const [gorev, setGorev] = useState('')
  const [bos, setBos] = useState(true)
  const [hata, setHata] = useState('')
  const [adimlar, setAdimlar] = useState<Adim[]>(() =>
    satirlar
      .flatMap((s, i) => (s.kendiliginden ? [] : [{ anahtar: i, metin: t('Şu satırı ekle: {satir}', { satir: s.satir }), secim: String(i) }]))
      .slice(0, 30)
  )

  const degistir = (anahtar: number, yeni: Partial<Adim>): void => setAdimlar((a) => a.map((x) => (x.anahtar === anahtar ? { ...x, ...yeni } : x)))

  const kaydet = (): void => {
    if (!baslik.trim()) return setHata(t('Derse bir başlık ver.'))
    if (!adimlar.length || adimlar.some((a) => !a.metin.trim())) return setHata(t('En az bir adım olmalı ve her adımın yazısı dolu olmalı.'))
    try {
      onKaydet(
        ozelDersDogrula({
          cloudideDers: 1,
          id: `d${Date.now().toString(36)}`,
          baslik: baslik.trim(),
          ozet: ozet.trim(),
          ogrenilen: '',
          kart,
          parcalar: satirlaraBol(parcalar),
          baglanti: satirlaraBol(baglanti),
          adimlar: adimlar.map((a) => {
            const s = a.secim === '' ? undefined : satirlar[Number(a.secim)]
            return { metin: a.metin.trim(), ...(s ? { satir: s.satir, bolum: s.bolum } : {}) }
          }),
          gorev: gorev.trim(),
          baslangic: bos ? bosBaslangic(cozum) : cozum,
          cozum
        })
      )
    } catch (err) {
      setHata(err instanceof Error ? err.message : String(err))
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/50 p-4" onKeyDown={(e) => e.key === 'Escape' && onKapat()}>
      <div
        role="dialog"
        aria-label={t('Ders hazırla')}
        className="flex max-h-[88vh] w-[600px] max-w-full flex-col rounded-[10px] border border-strong bg-elevated shadow-popover"
      >
        <div className="flex items-start justify-between gap-2 border-b border-hairline px-4 py-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-ink">{t('Ders hazırla')}</h2>
            <p className="mt-0.5 text-[11.5px] text-ink-muted">{t('Açık projedeki program dersin çözümü olur.')}</p>
          </div>
          <button
            type="button"
            onClick={onKapat}
            aria-label={t('Kapat')}
            title={t('Kapat')}
            className="flex h-6 w-6 items-center justify-center rounded-control text-ink-muted hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
          <Alan ad={t('Başlık')}>
            <input autoFocus className={GIRDI} value={baslik} maxLength={80} onChange={(e) => setBaslik(e.target.value)} />
          </Alan>
          <Alan ad={t('Kısa açıklama')}>
            <input className={GIRDI} value={ozet} maxLength={300} onChange={(e) => setOzet(e.target.value)} />
          </Alan>
          <div className="grid grid-cols-2 gap-3">
            <Alan ad={t('Gerekenler')} ipucu={t('her satıra bir tane')}>
              <textarea className={GIRDI} rows={3} value={parcalar} onChange={(e) => setParcalar(e.target.value)} />
            </Alan>
            <Alan ad={t('Bağlantı')} ipucu={t('her satıra bir tane')}>
              <textarea className={GIRDI} rows={3} value={baglanti} onChange={(e) => setBaglanti(e.target.value)} />
            </Alan>
          </div>

          <div>
            <p className="text-[11.5px] font-medium text-ink-secondary">{t('Adımlar')}</p>
            <p className="mb-1.5 text-[11px] text-ink-muted">
              {t('Her adım, seçtiğin satır öğrencinin programında görününce kendiliğinden işaretlenir.')}
            </p>
            <ol className="space-y-2">
              {adimlar.map((a, i) => (
                <li key={a.anahtar} className="flex gap-2">
                  <span className="mt-1.5 w-4 shrink-0 text-right text-[11px] tabular-nums text-ink-muted">{i + 1}</span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <input
                      className={GIRDI}
                      value={a.metin}
                      maxLength={500}
                      aria-label={t('{n}. adımın yazısı', { n: i + 1 })}
                      onChange={(e) => degistir(a.anahtar, { metin: e.target.value })}
                    />
                    <select
                      className={`${GIRDI} py-1 font-mono text-[11px] text-ink-secondary`}
                      value={a.secim}
                      aria-label={t('{n}. adım ne zaman tamam sayılsın', { n: i + 1 })}
                      onChange={(e) => degistir(a.anahtar, { secim: e.target.value })}
                    >
                      <option value="">{t('İşaretlenmez (yalnızca bilgi)')}</option>
                      {satirlar.map((s, j) => (
                        <option key={j} value={String(j)}>
                          {s.bolum === 'kurulum' ? t('Başlangıçta') : t('Tekrarda')}: {s.satir}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdimlar((x) => x.filter((y) => y.anahtar !== a.anahtar))}
                    aria-label={t('{n}. adımı sil', { n: i + 1 })}
                    title={t('Sil')}
                    className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-control text-ink-muted hover:bg-hover hover:text-status-err"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ol>
            {adimlar.length < 30 && (
              <Tus onClick={() => setAdimlar((a) => [...a, { anahtar: Math.max(satirlar.length, ...a.map((x) => x.anahtar + 1)), metin: '', secim: '' }])} className="mt-2">
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {t('Adım ekle')}
              </Tus>
            )}
          </div>

          <Alan ad={t('Ek görev')} ipucu={t('dersi bitirene')}>
            <input className={GIRDI} value={gorev} maxLength={500} onChange={(e) => setGorev(e.target.value)} />
          </Alan>
          <label className="flex items-center gap-2 text-[12px] text-ink">
            <input type="checkbox" checked={bos} onChange={(e) => setBos(e.target.checked)} />
            {t('Öğrenci boş projeyle başlasın')}
          </label>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-hairline px-4 py-3">
          <p className="min-w-0 text-[11.5px] text-status-err">{hata}</p>
          <div className="flex shrink-0 gap-2">
            <Tus onClick={onKapat}>{t('İptal')}</Tus>
            <Tus tur="birincil" onClick={kaydet}>
              {t('Dersi kaydet')}
            </Tus>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default DersHazirlaPenceresi
