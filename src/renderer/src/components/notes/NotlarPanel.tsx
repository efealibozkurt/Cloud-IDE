import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import { FilePenLine, FilePlus2, NotebookText } from 'lucide-react'
import { pinOzetiCikar } from '@shared/pinCheck'
import { cppKarsiligi } from '@shared/turkceKod'
import { fqbnSecenekleriyle, temelFqbn } from '@shared/boardFqbn'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { Tus } from '../common/Tus'
import SegmentKontrol from '../common/SegmentKontrol'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'
import {
  NOTLAR_DOSYA_ADI,
  notlarSablonu,
  koddanOzetBlogu,
  kutuIlerlemesi,
  kutuphaneBaslikliklariniBul,
  kutuyuDegistir,
  notSatirlariniAyir
} from '../../utils/notlar'

const KAYIT_GECIKMESI_MS = 700
const KAYNAK_TURLERI = new Set(['ino', 'h', 'hpp', 'cpp', 'c'])

function notYolu(klasor: string): string {
  return `${klasor.replace(/[\\/]+$/, '')}/${NOTLAR_DOSYA_ADI}`
}

/**
 * Proje notları: bağlantılar, kullanılan parçalar, yapılacaklar.
 * Projenin klasöründe NOTLAR.md olarak saklanır ve yazdıkça otomatik kaydedilir.
 */
function NotlarPanel(): ReactElement {
  const t = useT()
  const { state } = useAppState()
  const { toastGoster } = useToast()
  const proje = state.sketch.activeSketchPath || state.sketch.info?.folderPath || null

  const [metin, setMetin] = useState('')
  const [yuklendi, setYuklendi] = useState(false)
  const [duzenle, setDuzenle] = useState(false)
  const [durum, setDurum] = useState<'kaydedildi' | 'kaydediliyor' | 'hata'>('kaydedildi')

  const metinRef = useRef('')
  const kirliRef = useRef(false)
  const projeRef = useRef<string | null>(null)
  const zamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null)

  const kaydet = useCallback(async (): Promise<void> => {
    const klasor = projeRef.current
    if (!klasor || !kirliRef.current) return
    kirliRef.current = false
    setDurum('kaydediliyor')
    try {
      await window.api.sketch.writeFile(notYolu(klasor), metinRef.current)
      setDurum('kaydedildi')
    } catch {
      kirliRef.current = true
      setDurum('hata')
    }
  }, [])

  useEffect(() => {
    let iptal = false
    const gec = async (): Promise<void> => {
      if (zamanlayici.current) clearTimeout(zamanlayici.current)
      await kaydet()
      projeRef.current = proje
      setYuklendi(false)
      if (!proje) return
      let icerik = ''
      try {
        icerik = await window.api.sketch.readFile(notYolu(proje))
      } catch {
        icerik = ''
      }
      if (iptal) return
      metinRef.current = icerik
      kirliRef.current = false
      setMetin(icerik)
      setDuzenle(icerik.trim() === '')
      setDurum('kaydedildi')
      setYuklendi(true)
    }
    void gec()
    return () => {
      iptal = true
    }
  }, [proje, kaydet])

  useEffect(() => {
    return () => {
      if (zamanlayici.current) clearTimeout(zamanlayici.current)
      void kaydet()
    }
  }, [kaydet])

  const degistir = (yeni: string): void => {
    metinRef.current = yeni
    kirliRef.current = true
    setMetin(yeni)
    setDurum('kaydediliyor')
    if (zamanlayici.current) clearTimeout(zamanlayici.current)
    zamanlayici.current = setTimeout(() => void kaydet(), KAYIT_GECIKMESI_MS)
  }

  const koddanDoldur = async (): Promise<void> => {
    const bilgi = state.sketch.workspaceSketches.find((s) => s.folderPath === proje) ?? state.sketch.info
    if (!bilgi) return
    const dosyalar: Array<{ dosya: string; icerik: string }> = []
    for (const f of bilgi.files) {
      if (!KAYNAK_TURLERI.has(f.kind)) continue
      const acik = state.sketch.tabs.find((sekme) => sekme.path === f.path)
      try {
        dosyalar.push({ dosya: f.path, icerik: cppKarsiligi(acik ? acik.content : await window.api.sketch.readFile(f.path)) })
      } catch {
        // okunamayan dosya atlanır
      }
    }
    const fqbn = state.arduinoCli.selectedFqbn
    const tamFqbn = fqbn ? fqbnSecenekleriyle(fqbn, state.settings?.boardOptions?.[temelFqbn(fqbn)]) : null
    const ozet = pinOzetiCikar(dosyalar, fqbn)
    const blok = koddanOzetBlogu(
      kutuphaneBaslikliklariniBul(dosyalar.map((d) => d.icerik)),
      ozet.kullanimlar.map((k) => ({ pin: k.pin, roller: k.roller })),
      tamFqbn
    )
    degistir(metinRef.current.trim() ? `${metinRef.current.replace(/\s+$/, '')}\n\n${blok}\n` : `${blok}\n`)
    toastGoster(t('Koddan çıkarılan bilgiler notlara eklendi'), 'basari')
  }

  if (!proje) {
    return (
      <div className="flex flex-col gap-2 px-4 py-6 text-[12px] text-ink-muted">
        <NotebookText className="h-5 w-5" strokeWidth={1.6} />
        <p>{t('Notlar için önce bir proje açın.')}</p>
      </div>
    )
  }

  const ilerleme = kutuIlerlemesi(metin)
  const satirlar = notSatirlariniAyir(metin)

  return (
    <div className="flex h-full flex-col text-[12px]">
      <div className="shrink-0 space-y-2 border-b border-hairline px-3 py-2.5">
        <div className="min-w-0">
          <div className="truncate font-semibold text-ink" title={proje}>
            {proje.split(/[\\/]/).filter(Boolean).pop()}
          </div>
          <div className="mt-0.5 text-[11px] tabular-nums text-ink-muted">
            {durum === 'kaydediliyor' ? t('Kaydediliyor…') : durum === 'hata' ? t('Kaydedilemedi') : metin.trim() ? t('Kaydedildi') : t('Henüz not yok')}
            {ilerleme.toplam > 0 && ` · ${t('{a}/{b} yapıldı', { a: ilerleme.yapilan, b: ilerleme.toplam })}`}
          </div>
        </div>
        <SegmentKontrol
          secenekler={[
            { id: 'onizle', ad: t('Önizle') },
            { id: 'duzenle', ad: t('Düzenle') }
          ]}
          deger={duzenle ? 'duzenle' : 'onizle'}
          onDegis={(id) => setDuzenle(id === 'duzenle')}
        />
      </div>

      {ilerleme.toplam > 0 && (
        <div className="h-[2px] shrink-0 bg-hairline" aria-hidden="true">
          <div
            className="h-full bg-accent transition-[width] duration-200"
            style={{ width: `${(ilerleme.yapilan / ilerleme.toplam) * 100}%` }}
          />
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        {!yuklendi ? (
          <div className="space-y-2 p-3">
            <div className="h-3 w-2/3 animate-pulse rounded bg-hover" />
            <div className="h-3 w-full animate-pulse rounded bg-hover" />
            <div className="h-3 w-4/5 animate-pulse rounded bg-hover" />
          </div>
        ) : duzenle ? (
          <textarea
            value={metin}
            onChange={(e) => degistir(e.target.value)}
            spellCheck={false}
            placeholder={t('Bağlantı notları, kullandığınız parçalar, yapılacaklar…\n\n- [ ] ile onay kutusu yazabilirsiniz.')}
            aria-label={t('Proje notları')}
            className="h-full w-full resize-none bg-transparent px-3 py-3 font-mono text-[12px] leading-relaxed text-ink outline-none placeholder:text-ink-muted"
          />
        ) : metin.trim() === '' ? (
          <div className="px-3 py-4">
            <p className="leading-relaxed text-ink-muted">
              {t('Bu proje için not yok. Hangi parçayı nereye bağladığınızı ya da neyin kaldığını yazın; sonradan çok işe yarar.')}
            </p>
          </div>
        ) : (
          <div className="px-3 py-3 [overflow-wrap:anywhere]">
            {satirlar.map((s, i) => {
              if (s.tur === 'bos') return <div key={i} className="h-2" />
              if (s.tur === 'baslik1') return <h3 key={i} className="mb-1 mt-1 text-[13.5px] font-semibold text-ink">{s.metin}</h3>
              if (s.tur === 'baslik2') return <h4 key={i} className="mb-1 mt-3 text-[12px] font-semibold text-ink">{s.metin}</h4>
              if (s.tur === 'kutu') {
                return (
                  <label key={i} className="flex cursor-pointer items-start gap-2 rounded-[4px] px-1 py-0.5 text-ink-secondary transition-colors hover:bg-hover hover:text-ink">
                    <input
                      type="checkbox"
                      checked={s.isaretli}
                      onChange={() => degistir(kutuyuDegistir(metinRef.current, s.satir))}
                      className="mt-0.5 accent-accent"
                    />
                    <span className={cn('min-w-0 flex-1', s.isaretli && 'text-ink-muted line-through')}>
                      {s.metin || <span className="text-ink-muted">{t('(boş)')}</span>}
                    </span>
                  </label>
                )
              }
              if (s.tur === 'madde') {
                return (
                  <div key={i} className="flex gap-2 py-0.5 text-ink-secondary">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-ink-muted" />
                    <span className="min-w-0 flex-1">{s.metin || <span className="text-ink-muted">{t('(boş)')}</span>}</span>
                  </div>
                )
              }
              return <p key={i} className="py-0.5 leading-relaxed text-ink-secondary">{s.metin}</p>
            })}
          </div>
        )}
      </div>

      <div className="shrink-0 space-y-2 border-t border-hairline px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {yuklendi && metin.trim() === '' && (
            <Tus
              onClick={() => {
                degistir(notlarSablonu())
                setDuzenle(true)
              }}
            >
              <FilePlus2 className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
              {t('Şablonla başla')}
            </Tus>
          )}
          <Tus onClick={() => void koddanDoldur()} disabled={!yuklendi} title={t('Kodda kullanılan kütüphaneleri ve pinleri notlara ekler')}>
            <FilePenLine className="h-3.5 w-3.5 text-accent-text" strokeWidth={1.75} />
            {t('Koddan doldur')}
          </Tus>
        </div>
        <p className="text-[11px] leading-snug text-ink-muted">
          <span className="font-mono">{NOTLAR_DOSYA_ADI}</span> {t('olarak proje klasöründe durur; sürüm geçmişine ve .zip paketine girer.')}
        </p>
      </div>
    </div>
  )
}

export default NotlarPanel
