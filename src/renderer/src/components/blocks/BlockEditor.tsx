import { Code } from 'lucide-react'
import RenkliKod from './RenkliKod'
import { eklentiAdRenkleri } from './kodRenkleri'
import { useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react'
import { blokDosyasiOku, blokDosyasiYaz, izliKod, type Blok, type BlokDurumu } from '@shared/bloktanKod'
import { dogrulanmisMi, eklentiKomutunuBul, gecerliEklentiler, type Eklenti } from '@shared/eklenti'
import { useBasitMod } from '../../hooks/useBasitMod'
import { useT } from '../../i18n'
import { useToast } from '../../state/ToastContext'
import { cn } from '../../utils/cn'
import { CALISAN_BLOK_OLAYI, type CalisanBlok } from '../../utils/calisanBlok'
import { blokKarti, pinleriAdlandir } from '@shared/kartPinAdlari'
import { useAppState } from '../../state/AppStateContext'
import { aracKutusu, BLOK_STILLERI, Blockly, eklentiBloklariniTanimla, blokKartiniAyarla, blokDiliniAyarla, pinUyarilariniGuncelle } from './bloklar'
import { eklentileriBirlestir, useEklentiDeposu, YUKLEME_OLAYI } from './eklentiDeposu'

interface BlockEditorProps {
  /** Blok projesinin dosya içeriği */
  content: string
  onChange: (icerik: string) => void
  /** Derleyici hatası olan satırlar: satır numarası → mesaj */
  errorLines: ReadonlyMap<number, string>
  revealLine?: number
  onRevealed: () => void
  readOnly?: boolean
  /** Sağdaki kod paneli; aç/kapa düğmesi editörün üst çubuğundadır */
  kodAcik: boolean
  onKodGoster: () => void
}

interface Soru {
  mesaj: string
  varsayilan: string
  yanitla: (cevap: string | null) => void
}

function uygulamaTemasi(): Blockly.Theme {
  const stil = getComputedStyle(document.documentElement)
  const renk = (ad: string): string => stil.getPropertyValue(ad).trim()
  return Blockly.Theme.defineTheme('cloudide', {
    name: 'cloudide',
    base: Blockly.Themes.Classic,
    blockStyles: BLOK_STILLERI,
    fontStyle: { family: getComputedStyle(document.body).fontFamily, weight: '600', size: 11 },
    componentStyles: {
      workspaceBackgroundColour: renk('--bg-canvas'),
      toolboxBackgroundColour: renk('--bg-chrome'),
      toolboxForegroundColour: renk('--text-primary'),
      flyoutBackgroundColour: renk('--bg-elevated'),
      flyoutForegroundColour: renk('--text-primary'),
      flyoutOpacity: 0.98,
      scrollbarColour: renk('--text-muted'),
      scrollbarOpacity: 0.4
    }
  })
}

/** Kayıtlı bütün bloklar (devre dışı ve kopuk olanlar dahil) */
function kayitliBloklar(durum: BlokDurumu): Blok[] {
  const bloklar: Blok[] = []
  const gez = (b: Blok | undefined): void => {
    if (!b) return
    bloklar.push(b)
    Object.values(b.inputs ?? {}).forEach((g) => gez(g.block))
    gez(b.next?.block)
  }
  durum.blocks?.blocks?.forEach(gez)
  return bloklar
}

const kullanilanEklentiler = (durum: BlokDurumu, kayit: readonly Eklenti[]): Eklenti[] => [
  ...new Set(kayitliBloklar(durum).flatMap((b) => eklentiKomutunuBul(kayit, b.type)?.eklenti ?? []))
]

/** Mevcut bloklar yeni tanımlarla eksiksiz açılabiliyor mu: komutlar duruyor, bağlantılar uyuyor */
function uyumluMu(durum: BlokDurumu, eklentiler: Eklenti[]): boolean {
  if (kayitliBloklar(durum).some((b) => b.type.startsWith('ek.') && !eklentiKomutunuBul(eklentiler, b.type))) return false
  eklentiler.forEach(eklentiBloklariniTanimla)
  const deneme = new Blockly.Workspace()
  try {
    Blockly.serialization.workspaces.load(durum, deneme)
    return true
  } catch {
    return false
  } finally {
    deneme.dispose()
  }
}

/** Blockly çalışma alanı + bloklardan üretilen Türkçe kod */
function BlockEditor({ content, onChange, errorLines, revealLine, onRevealed, readOnly, kodAcik, onKodGoster }: BlockEditorProps): ReactElement {
  const t = useT()
  const alanRef = useRef<HTMLDivElement>(null)
  const kodRef = useRef<HTMLOListElement>(null)
  const calismaRef = useRef<Blockly.WorkspaceSvg | null>(null)
  // Kendi ürettiğimiz içerik ile dışarıdan gelen (sürüm geri yükleme vb.) içeriği ayırır
  const sonIcerik = useRef('')
  const sonDurum = useRef('')
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const [soru, setSoru] = useState<Soru | null>(null)
  const { eklenenler, yuklenenler } = useEklentiDeposu()
  // Araç kutusu ve pin listeleri seçili karta göre değişir (Deneyap'ta D4, A0 gibi adlar)
  const fqbn = useAppState().state.arduinoCli.selectedFqbn
  blokKartiniAyarla(blokKarti(fqbn))
  // Eklentiler kütüphane panelinden eklenir; Basit modda doğrulanmamış olanlar menüye girmez
  const basit = useBasitMod()
  const { toastGoster } = useToast()
  // Proje açılamadıysa (tanımı bozuk eklenti) hiçbir şey yazılmaz; yarım yüklenen bloklar dosyayı ezerdi
  const [acilamadi, setAcilamadi] = useState(false)
  const acilamadiRef = useRef(false)
  const dosyaDurumu = blokDosyasiOku(content)?.durum
  const projedekiler = gecerliEklentiler(dosyaDurumu?.eklentiler)
  const kayit = eklentileriBirlestir(projedekiler, basit ? [] : yuklenenler)
  const kayitRef = useRef(kayit)
  kayitRef.current = kayit
  const gorunenler = kayit.filter((e) => eklenenler.includes(e.id) || projedekiler.some((p) => p.id === e.id))
  const gorunenAnahtari = JSON.stringify(gorunenler)
  const dogrulanmayanlar = projedekiler.filter((e) => !dogrulanmisMi(e))

  const yukle = (icerik: string): void => {
    const calisma = calismaRef.current
    const dosya = blokDosyasiOku(icerik)
    sonIcerik.current = icerik
    if (!calisma || !dosya) return
    Blockly.Events.disable()
    try {
      calisma.clear()
      eklentileriBirlestir(gecerliEklentiler(dosya.durum.eklentiler)).forEach(eklentiBloklariniTanimla)
      Blockly.serialization.workspaces.load(dosya.durum, calisma)
      acilamadiRef.current = false
    } catch (err) {
      console.error('[Bloklar] Proje açılamadı', err)
      acilamadiRef.current = true
    } finally {
      setAcilamadi(acilamadiRef.current)
      Blockly.Events.enable()
    }
    sonDurum.current = JSON.stringify(Blockly.serialization.workspaces.save(calisma))
    pinUyarilariniGuncelle(calisma)
  }

  useEffect(() => {
    const alan = alanRef.current
    if (!alan) return
    // Electron'da window.prompt yok; değişken adı için kendi penceremizi açıyoruz
    Blockly.dialog.setPrompt((mesaj, varsayilan, yanitla) => setSoru({ mesaj, varsayilan, yanitla }))
    blokDiliniAyarla()
    gorunenler.forEach(eklentiBloklariniTanimla)
    const calisma = Blockly.inject(alan, {
      toolbox: aracKutusu(gorunenler),
      renderer: 'zelos',
      theme: uygulamaTemasi(),
      media: './blockly/',
      sounds: false,
      readOnly,
      trashcan: true,
      maxInstances: { bi_kurulum: 1, bi_dongu: 1 },
      zoom: { controls: true, wheel: true, startScale: 0.8, minScale: 0.4, maxScale: 1.6 },
      move: { scrollbars: true, drag: true, wheel: false },
      grid: { spacing: 24, length: 2, colour: 'rgba(128,128,128,0.35)', snap: true }
    })
    calismaRef.current = calisma
    yukle(content)

    calisma.addChangeListener(Blockly.Events.disableOrphans)
    calisma.addChangeListener((olay: Blockly.Events.Abstract) => {
      if (olay.isUiEvent || calisma.isDragging() || acilamadiRef.current) return
      const durum = Blockly.serialization.workspaces.save(calisma) as BlokDurumu
      const metin = JSON.stringify(durum)
      if (metin === sonDurum.current) return
      sonDurum.current = metin
      pinUyarilariniGuncelle(calisma)
      const eklentiler = kullanilanEklentiler(durum, kayitRef.current)
      sonIcerik.current = blokDosyasiYaz(eklentiler.length ? { ...durum, eklentiler } : durum)
      onChangeRef.current(sonIcerik.current)
    })

    const boyut = new ResizeObserver(() => Blockly.svgResize(calisma))
    boyut.observe(alan)
    const tema = new MutationObserver(() => calisma.setTheme(uygulamaTemasi()))
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => {
      boyut.disconnect()
      tema.disconnect()
      calismaRef.current = null
      calisma.dispose()
    }
    // Dosya değişince bileşen `key` ile yeniden kurulur
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly])

  useEffect(() => {
    if (content !== sonIcerik.current) yukle(content)
  }, [content])

  useEffect(() => {
    gorunenler.forEach(eklentiBloklariniTanimla)
    calismaRef.current?.updateToolbox(aracKutusu(gorunenler))
    // Eklenti tanımları değişmedikçe araç kutusu yeniden kurulmaz
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gorunenAnahtari, fqbn])

  // Numarayla yazılmış pinler Deneyap'ta adlarına çevrilir (program aynı kalır). Proje değişirken
  // seçili kart bir an önceki projenin kartı olabildiği için kart oturana dek beklenir.
  useEffect(() => {
    const calisma = calismaRef.current
    if (!calisma) return
    pinUyarilariniGuncelle(calisma)
    if (readOnly) return
    const zaman = window.setTimeout(() => {
      if (acilamadiRef.current || calismaRef.current !== calisma) return
      const durum = Blockly.serialization.workspaces.save(calisma) as BlokDurumu
      const adli = pinleriAdlandir(durum, fqbn)
      if (adli === durum) return
      const eklentiler = kullanilanEklentiler(adli, kayitRef.current)
      const icerik = blokDosyasiYaz(eklentiler.length ? { ...adli, eklentiler } : adli)
      yukle(icerik)
      onChangeRef.current(icerik)
    }, 600)
    return () => window.clearTimeout(zaman)
  }, [fqbn, content, readOnly])

  /** Açık proje aynı eklentinin eski tanımını kullanıyorsa yenisine geçirir; bloklar uymuyorsa false */
  const projeyiGuncelle = (yeni: Eklenti): boolean => {
    const calisma = calismaRef.current
    const eski = projedekiler.find((p) => p.id === yeni.id)
    if (!calisma || !eski || JSON.stringify(eski) === JSON.stringify(yeni)) return true
    const durum = Blockly.serialization.workspaces.save(calisma) as BlokDurumu
    const eklentiler = kullanilanEklentiler(durum, kayit).map((e) => (e.id === yeni.id ? yeni : e))
    if (!uyumluMu(durum, eklentiler)) {
      kayit.forEach(eklentiBloklariniTanimla)
      return false
    }
    const icerik = blokDosyasiYaz({ ...durum, eklentiler })
    yukle(icerik)
    onChangeRef.current(icerik)
    return true
  }

  // Aynı eklentinin yeni bir dosyası yüklendiyse açık proje ona geçer
  const guncelleRef = useRef(projeyiGuncelle)
  guncelleRef.current = projeyiGuncelle
  useEffect(() => {
    const yuklendi = (olay: Event): void => {
      if (guncelleRef.current((olay as CustomEvent<Eklenti>).detail)) return
      toastGoster(t('Eklenti yüklendi, ama açık projedeki bloklar yeni tanıma uymuyor; proje eski tanımla çalışmaya devam ediyor.'), 'hata')
    }
    window.addEventListener(YUKLEME_OLAYI, yuklendi)
    return () => window.removeEventListener(YUKLEME_OLAYI, yuklendi)
  }, [toastGoster, t])

  // Simülasyon çalışırken sıradaki blok parlar; numaralar çalışma alanındaki bloklardan yeniden üretilir
  const izRef = useRef<({ durum: string } & ReturnType<typeof izliKod>) | null>(null)
  useEffect(() => {
    const goster = (olay: Event): void => {
      const calisma = calismaRef.current
      if (!calisma) return
      const calisan = (olay as CustomEvent<CalisanBlok | null>).detail
      let id: string | null = null
      if (calisan) {
        if (izRef.current?.durum !== sonDurum.current) {
          const durum = Blockly.serialization.workspaces.save(calisma) as BlokDurumu
          const eklentiler = kullanilanEklentiler(durum, kayitRef.current)
          izRef.current = { durum: sonDurum.current, ...izliKod(eklentiler.length ? { ...durum, eklentiler } : durum) }
        }
        if (izRef.current.kod === calisan.kod) id = izRef.current.idler[calisan.no - 1] ?? null
      }
      calisma.highlightBlock(id)
    }
    window.addEventListener(CALISAN_BLOK_OLAYI, goster)
    return () => window.removeEventListener(CALISAN_BLOK_OLAYI, goster)
  }, [])

  useEffect(() => {
    if (!revealLine) return
    onKodGoster()
    kodRef.current?.children[revealLine - 1]?.scrollIntoView({ block: 'center' })
    onRevealed()
  }, [revealLine, onRevealed, onKodGoster])

  const yanitla = (cevap: string | null): void => {
    soru?.yanitla(cevap)
    setSoru(null)
  }
  const gonder = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault()
    yanitla(String(new FormData(e.currentTarget).get('cevap') ?? '').trim() || null)
  }

  const blokDosyasi = blokDosyasiOku(content)
  const kod = blokDosyasi?.kod.trimEnd().split('\n') ?? []
  const adRenkleri = eklentiAdRenkleri(gecerliEklentiler(blokDosyasi?.durum.eklentiler))

  // isolate: Blockly'nin yan menüsü z-index 70 kullanır; yalıtılmazsa üst çubuk menülerinin üstüne çıkar
  return (
    <div className="relative isolate flex h-full min-h-0">
      <div className="relative min-w-0 flex-1">
        <div ref={alanRef} className="absolute inset-0" />
        {dogrulanmayanlar.length > 0 && (
          <span className="absolute right-3 top-3 z-[75] rounded-control border border-status-warn bg-elevated px-2 py-1 text-[12px] text-status-warn">
            {t('Doğrulanmamış eklenti: {ad}', { ad: dogrulanmayanlar.map((e) => e.ad).join(', ') })}
          </span>
        )}
        {acilamadi && (
          <p className="absolute inset-x-3 top-12 z-[75] rounded-control bg-status-err-soft px-3 py-2 text-[12px] text-ink">
            {t('Bu projedeki bir eklenti okunamadı. Dosya değiştirilmeyecek.')}
          </p>
        )}
      </div>

      {kodAcik && (
        <aside className="flex w-[min(340px,36%)] shrink-0 flex-col border-l border-hairline bg-inset">
          <div className="flex h-8 shrink-0 items-center gap-2 border-b border-hairline bg-surface px-3">
            <Code className="h-3.5 w-3.5 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="truncate text-[12px] font-semibold text-ink">{t('Blokların kodu')}</h3>
          </div>
          <ol ref={kodRef} className="min-h-0 flex-1 select-text overflow-auto py-1.5 font-mono text-[11.5px] leading-[1.7]">
            {kod.map((satir, i) => (
              <li
                key={i}
                title={errorLines.get(i + 1)}
                className={cn('flex gap-2 pr-2', errorLines.has(i + 1) && 'bg-status-err-soft')}
              >
                <span className="w-7 shrink-0 select-none text-right text-ink-muted">{i + 1}</span>
                <span className="whitespace-pre text-ink">
                  <RenkliKod satir={satir} adRenkleri={adRenkleri} />
                </span>
              </li>
            ))}
          </ol>
        </aside>
      )}

      {soru && (
        <div className="absolute inset-0 z-[80] flex items-center justify-center bg-black/40">
          <form onSubmit={gonder} className="w-[300px] rounded-panel border border-strong bg-elevated p-3.5 shadow-lg">
            <label className="block text-[12px] text-ink">
              {soru.mesaj}
              <input
                name="cevap"
                autoFocus
                maxLength={40}
                defaultValue={soru.varsayilan}
                onKeyDown={(e) => e.key === 'Escape' && yanitla(null)}
                className="mt-2 w-full rounded-control border border-hairline bg-canvas px-2 py-1.5 text-[12.5px] text-ink outline-none focus:border-accent-border"
              />
            </label>
            <div className="mt-3 flex justify-end gap-2 text-[12px]">
              <button type="button" onClick={() => yanitla(null)} className="rounded-control px-2.5 py-1 text-ink-secondary hover:bg-hover">
                {t('Vazgeç')}
              </button>
              <button type="submit" className="rounded-control bg-accent px-2.5 py-1 font-medium text-white hover:bg-accent-hover">
                {t('Tamam')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default BlockEditor
