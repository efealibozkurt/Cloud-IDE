import { useEffect, useRef, useState, type ChangeEvent, type ReactElement } from 'react'
import { ArrowLeft, Check, ChevronRight, FilePlus2, FileUp } from 'lucide-react'
import { DERSLER, dersKartAdi, dersKarti, dersKontrol, type Ders } from '@shared/dersler'
import { dersiHazirla, gecerliDersler, OZEL_ON_EKI, ozelDersOku, type OzelDers } from '@shared/ozelDers'
import type { SketchInfo } from '@shared/types'
import { useBasitMod } from '../../hooks/useBasitMod'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { ayniDosyaMi } from '../../utils/paths'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'
import { Tus } from '../common/Tus'
import DersHazirlaPenceresi from './DersHazirlaPenceresi'

const ANAHTAR = 'cloud_ide_dersler'
const OZEL_ANAHTAR = 'cloud_ide_ozel_dersler'

function ozelDersleriOku(): OzelDers[] {
  try {
    return gecerliDersler(JSON.parse(localStorage.getItem(OZEL_ANAHTAR) ?? '[]'))
  } catch {
    return []
  }
}

/** Öğretmenin öğrencilere vereceği dosya; kayıt penceresi açılır */
function dosyaOlarakKaydet(ders: OzelDers): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(ders, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${dersiHazirla(ders, ders.kart).projeAdi}.json`
  a.click()
  URL.revokeObjectURL(url)
}

interface Ilerleme {
  /** Açık duran ders */
  acik?: string
  tamamlanan: string[]
  /** Ders kimliği → o ders için oluşturulan proje klasörü */
  projeler: Record<string, string>
}

function ilerlemeOku(): Ilerleme {
  try {
    const k = JSON.parse(localStorage.getItem(ANAHTAR) ?? '{}') as Partial<Ilerleme>
    return { acik: k.acik, tamamlanan: k.tamamlanan ?? [], projeler: k.projeler ?? {} }
  } catch {
    return { tamamlanan: [], projeler: {} }
  }
}

const BASLIK = 'text-[11px] font-semibold text-ink-muted'
const ANA_DUGME =
  'w-full rounded-control bg-accent px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60'

/** Sol paneldeki hazır dersler: liste, ders adımları ve adımların kendiliğinden denetimi */
function DerslerPanel(): ReactElement {
  const t = useT()
  const { state, addSketchToWorkspace, setActiveSketch, openFileInTab, updateTabContent } = useAppState()
  const { toastGoster } = useToast()
  const [ilerleme, setIlerleme] = useState<Ilerleme>(ilerlemeOku)
  const [mesgul, setMesgul] = useState(false)
  const basit = useBasitMod()
  const [ozelDersler, setOzelDersler] = useState<OzelDers[]>(ozelDersleriOku)
  const [hazirlanan, setHazirlanan] = useState<{ cozum: string; projeAdi: string } | null>(null)
  const dosyaRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(ANAHTAR, JSON.stringify(ilerleme))
    } catch {
      // depolama kullanılamıyorsa ilerleme yalnızca bu oturumda tutulur
    }
  }, [ilerleme])

  const kart = dersKarti(state.arduinoCli.selectedFqbn)
  const ogretmenDersleri = ozelDersler.map((d) => dersiHazirla(d, kart))
  const ders = [...DERSLER, ...ogretmenDersleri].find((d) => d.id === ilerleme.acik)
  const ozel = ozelDersler.find((d) => `${OZEL_ON_EKI}${d.id}` === ders?.id)
  const icerik = ders?.icerik(kart, t)
  const klasor = ders ? ilerleme.projeler[ders.id] : undefined
  const { tabs, activeTabPath } = state.sketch
  const sekme = klasor
    ? tabs.find((s) => s.isMainFile && s.sketchFolderPath && ayniDosyaMi(s.sketchFolderPath, klasor))
    : undefined
  const onde = Boolean(sekme && activeTabPath && ayniDosyaMi(sekme.path, activeTabPath))
  const sonuclar = icerik && sekme ? dersKontrol(icerik, sekme.content) : null
  const bitti = Boolean(sonuclar && sonuclar.every((s) => s !== false))
  const tamamlandi = Boolean(ders && ilerleme.tamamlanan.includes(ders.id))
  const siradaki = sonuclar?.indexOf(false) ?? -1

  useEffect(() => {
    if (!bitti || !ders || ilerleme.tamamlanan.includes(ders.id)) return
    setIlerleme((i) => ({ ...i, tamamlanan: [...i.tamamlanan, ders.id] }))
  }, [bitti, ders, ilerleme.tamamlanan])

  const sec = (id: string | undefined): void => setIlerleme((i) => ({ ...i, acik: id }))

  /** Çözüm, önde duran projenin .ino dosyasıdır */
  const onSekme = tabs.find((s) => activeTabPath && ayniDosyaMi(s.path, activeTabPath))
  const anaSekme = onSekme?.isMainFile
    ? onSekme
    : tabs.find((s) => s.isMainFile && s.sketchFolderPath && s.sketchFolderPath === onSekme?.sketchFolderPath)

  const dersleriSakla = (yeni: OzelDers[]): void => {
    setOzelDersler(yeni)
    localStorage.setItem(OZEL_ANAHTAR, JSON.stringify(yeni))
  }
  /** Aynı kimlikli ders güncellenmiş sayılır */
  const dersEkle = (d: OzelDers): void => dersleriSakla([...ozelDersler.filter((x) => x.id !== d.id), d])

  const dosyaSecildi = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const dosya = e.target.files?.[0]
    e.target.value = ''
    if (!dosya) return
    try {
      const d = ozelDersOku(await dosya.text())
      dersEkle(d)
      sec(`${OZEL_ON_EKI}${d.id}`)
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : String(hata), 'hata')
    }
  }

  const dersiKaldir = (d: OzelDers): void => {
    if (!window.confirm(t('“{ad}” dersi listeden kaldırılsın mı? Açtığın proje silinmez.', { ad: t(d.baslik) }))) return
    dersleriSakla(ozelDersler.filter((x) => x.id !== d.id))
    sec(undefined)
  }

  /** Dersin projesini açar; yoksa (ya da silinmişse) yenisini oluşturur */
  const baslat = async (d: Ders): Promise<void> => {
    setMesgul(true)
    try {
      const kayitli = ilerleme.projeler[d.id]
      let info: SketchInfo | null = kayitli ? await window.api.sketch.openPath(kayitli).catch(() => null) : null
      info ??= await window.api.sketch.createFromTemplate(d.projeAdi, d.icerik(kart).baslangic)
      const yol = info.folderPath
      if (state.sketch.workspaceSketches.some((s) => ayniDosyaMi(s.folderPath, yol))) {
        const ana = info.files.find((f) => f.isMainFile) ?? info.files[0]
        setActiveSketch(yol)
        await openFileInTab(ana.path, ana.name, true, yol)
      } else {
        await addSketchToWorkspace(info)
      }
      setIlerleme((i) => ({ ...i, projeler: { ...i.projeler, [d.id]: yol } }))
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('Proje açılamadı'), 'hata')
    } finally {
      setMesgul(false)
    }
  }

  const cozumuGoster = (): void => {
    if (!sekme || !icerik) return
    if (window.confirm(t('Yazdıklarının yerine dersin çözümü konacak. Devam edilsin mi?'))) {
      updateTabContent(sekme.path, icerik.cozum)
    }
  }

  const listeKarti = (d: Ders, numara: number): ReactElement => {
    const bitmis = ilerleme.tamamlanan.includes(d.id)
    return (
      <li key={d.id}>
        <button
          type="button"
          onClick={() => sec(d.id)}
          className="group flex w-full items-start gap-2.5 rounded-panel border border-hairline bg-canvas p-2.5 text-left transition-colors hover:border-strong hover:bg-hover"
        >
          <span
            className={cn(
              'mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-semibold tabular-nums',
              bitmis ? 'bg-accent text-white' : 'border border-strong text-ink-secondary'
            )}
            aria-label={bitmis ? t('Tamamlandı') : undefined}
          >
            {bitmis ? <Check className="h-3 w-3" strokeWidth={3} /> : numara}
          </span>
          <span className="min-w-0">
            <span className="block text-[12.5px] font-semibold text-ink">{t(d.baslik)}</span>
            <span className="mt-0.5 block text-[11px] leading-snug text-ink-muted">{t(d.ozet)}</span>
          </span>
        </button>
      </li>
    )
  }

  if (!ders || !icerik) {
    return (
      <div className="p-2.5">
        <p className="px-1 pb-2 text-[11px] text-ink-muted">
          {t('{n} / {toplam} ders tamamlandı', { n: DERSLER.filter((d) => ilerleme.tamamlanan.includes(d.id)).length, toplam: DERSLER.length })}
        </p>
        <ol className="space-y-1.5">{DERSLER.map((d, i) => listeKarti(d, i + 1))}</ol>
        {ogretmenDersleri.length > 0 && (
          <>
            <p className="px-1 pb-1.5 pt-3 text-[11px] font-semibold text-ink-muted">{t('Öğretmen dersleri')}</p>
            <ol className="space-y-1.5">{ogretmenDersleri.map((d, i) => listeKarti(d, i + 1))}</ol>
          </>
        )}
        <Tus onClick={() => dosyaRef.current?.click()} className="mt-3 w-full justify-center">
          <FileUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          {t('Ders dosyası yükle')}
        </Tus>
        <input ref={dosyaRef} type="file" accept=".json,application/json" hidden onChange={(e) => void dosyaSecildi(e)} />
        {!basit && (
          <>
            <Tus
              onClick={() => anaSekme && setHazirlanan({ cozum: anaSekme.content, projeAdi: anaSekme.name.replace(/\.ino$/i, '') })}
              disabled={!anaSekme}
              className="mt-1.5 w-full justify-center"
            >
              <FilePlus2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {t('Bu projeden ders hazırla')}
            </Tus>
            <p className="px-1 pt-1.5 text-[11px] text-ink-muted">
              {anaSekme ? t('Açık projen dersin çözümü olur.') : t('Önce çözümü yazdığın projeyi aç.')}
            </p>
          </>
        )}
        {hazirlanan && (
          <DersHazirlaPenceresi
            cozum={hazirlanan.cozum}
            projeAdi={hazirlanan.projeAdi}
            kart={kart}
            onKapat={() => setHazirlanan(null)}
            onKaydet={(d) => {
              dersEkle(d)
              setHazirlanan(null)
              dosyaOlarakKaydet(d)
              toastGoster(t('Ders listeye eklendi. Öğrencilere vermek için dosyayı kaydet.'), 'basari')
            }}
          />
        )}
      </div>
    )
  }

  const takim = ozel ? ogretmenDersleri : DERSLER
  const sira = takim.findIndex((d) => d.id === ders.id)
  const sonraki = takim[sira + 1]

  return (
    <div className="space-y-3.5 p-3 text-[11.5px] leading-relaxed text-ink">
      <button type="button" onClick={() => sec(undefined)} className="flex items-center gap-1 text-[11px] font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft className="h-3 w-3" strokeWidth={2} />
        {t('Tüm dersler')}
      </button>

      <div>
        <div className={BASLIK}>{t('Ders {n}', { n: sira + 1 })}</div>
        <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{t(ders.baslik)}</h3>
        <p className="mt-0.5 text-ink-secondary">{t(ders.ozet)}</p>
        {ders.ogrenilen && <p className="mt-0.5 text-ink-muted">{t('Öğreneceğin: {konu}', { konu: t(ders.ogrenilen) })}</p>}
      </div>

      {!onde && (
        <button type="button" onClick={() => void baslat(ders)} disabled={mesgul} className={ANA_DUGME}>
          {klasor ? t('Ders projesine dön') : t('Dersi başlat')}
        </button>
      )}

      {icerik.parcalar.length > 0 && (
        <section>
          <div className={BASLIK}>{t('Gerekenler')}</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {icerik.parcalar.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </section>
      )}

      {icerik.baglanti.length > 0 && (
        <section>
          <div className={BASLIK}>{t('Bağlantı ({kart})', { kart: dersKartAdi(kart) })}</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {icerik.baglanti.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className={BASLIK}>{t('Adımlar')}</div>
        <ol className="mt-1 space-y-1">
          {icerik.adimlar.map((a, i) => {
            const durum = sonuclar?.[i]
            return (
              <li key={i} className={cn('flex gap-2 rounded-control py-1 pl-2 pr-1', i === siradaki && 'secili-satir')}>
                <span
                  className={cn(
                    'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9.5px] font-semibold tabular-nums',
                    durum === true ? 'bg-accent text-white' : 'border border-strong text-ink-muted'
                  )}
                  aria-label={durum === true ? t('Tamamlandı') : undefined}
                >
                  {durum === true ? <Check className="h-2.5 w-2.5" strokeWidth={3.5} /> : i + 1}
                </span>
                <span className={cn(durum === true && 'text-ink-muted')}>{a.metin}</span>
              </li>
            )
          })}
        </ol>
      </section>

      {(bitti || tamamlandi) && (
        <section className="rounded-panel border border-accent-border bg-accent-soft p-2.5">
          {bitti && <p className="font-semibold">{t('Harika, adımlar tamam! Derle, sonra Yükle’ye basıp dene.')}</p>}
          {icerik.gorev && (
            <p className={cn(bitti && 'mt-1.5')}>
              <span className="font-semibold">{t('Şimdi sen dene:')}</span> {icerik.gorev}
            </p>
          )}
          {sonraki && (
            <button type="button" onClick={() => sec(sonraki.id)} className={cn(ANA_DUGME, 'mt-2 flex items-center justify-center gap-1')}>
              {t('Sonraki ders: {ad}', { ad: sonraki.baslik })}
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          )}
        </section>
      )}

      {onde && (
        <button type="button" onClick={cozumuGoster} className="text-[11px] font-medium text-accent-text hover:underline">
          {t('Takıldım, çözümü göster')}
        </button>
      )}

      {ozel && (
        <div className="flex gap-3 border-t border-hairline pt-2.5 text-[11px] font-medium text-ink-secondary">
          {!basit && (
            <button type="button" onClick={() => dosyaOlarakKaydet(ozel)} className="hover:text-ink hover:underline">
              {t('Dosya olarak kaydet')}
            </button>
          )}
          <button type="button" onClick={() => dersiKaldir(ozel)} className="hover:text-status-err hover:underline">
            {t('Dersi listeden kaldır')}
          </button>
        </div>
      )}
    </div>
  )
}

export default DerslerPanel
