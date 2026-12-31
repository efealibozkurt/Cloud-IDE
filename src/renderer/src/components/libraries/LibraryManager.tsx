import { KUTUPHANE_OLAYI, araciCalistir } from '../tools/araclar'
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { ChevronDown, ChevronUp, Cpu, Library, Loader2, RefreshCw, Search, X, PackagePlus } from 'lucide-react'
import type { LibraryInfo, LibrarySearchResult } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { useSimulasyonModelleri } from '../../state/SimulasyonModelContext'
import { useT } from '../../i18n'
import { useKutuphaneGuncellemeleri } from '../../hooks/useKutuphaneGuncellemeleri'
import EklentiPaneli from '../blocks/EklentiPaneli'
import { kutuphaneSembolleriniYenile } from '../editor/arduinoIntelliSense'
import SegmentKontrol from '../common/SegmentKontrol'
import { EylemSatiri, GIRDI_SINIFI, KurulumGunlugu, Led, SECICI_SINIFI, Tus } from '../common/Tus'
import { cn } from '../../utils/cn'

type SekmeTuru = 'eklenti' | 'tumu' | 'kurulu'
const SAYFA_BOYUTU = 40

function temizAuthor(author?: string): string {
  if (!author) return ''
  return author.replace(/<[^>]+>/g, '').replace(/\([^)]+\)/g, '').trim() || author
}

interface ModelRozeti {
  ad: string
  installed: boolean
}

interface LibraryCardProps {
  lib: LibrarySearchResult
  modelDurumu?: ModelRozeti | null
  seciliSurum: string
  onSurumSec: (surum: string) => void
  onKur: (name: string) => void
  onKaldir: (name: string) => void
  kuruluyorAd: string | null
  kurulumLogu: string
}

function GuncellemeBandi({ onBitti, etkin }: { onBitti: () => void; etkin: boolean }): ReactElement | null {
  const { guncellemeler, yenile } = useKutuphaneGuncellemeleri(etkin)
  const t = useT()
  const { toastGoster } = useToast()
  const [acik, setAcik] = useState(false)
  const [calisan, setCalisan] = useState<string | null>(null)

  if (guncellemeler.length === 0) return null

  const guncelle = async (liste: typeof guncellemeler): Promise<void> => {
    let basarili = 0
    for (const g of liste) {
      setCalisan(g.name)
      try {
        await window.api.arduinoCli.installLibrary(g.name, g.latest, crypto.randomUUID())
        basarili++
      } catch (hata) {
        toastGoster(hata instanceof Error ? hata.message : t('“{name}” güncellenemedi', { name: g.name }), 'hata')
      }
    }
    setCalisan(null)
    if (basarili > 0) toastGoster(t('{n} kütüphane güncellendi', { n: basarili }), 'basari')
    await yenile()
    onBitti()
  }

  return (
    <div className="shrink-0 border-b border-hairline bg-accent-soft px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setAcik((a) => !a)}
          className="flex min-w-0 items-center gap-1.5 text-left text-[12px] font-medium text-ink"
          aria-expanded={acik}
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
          <span className="truncate">{t('{n} kütüphane güncellenebilir', { n: guncellemeler.length })}</span>
          {acik ? <ChevronUp className="h-3.5 w-3.5 shrink-0 text-ink-muted" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-muted" />}
        </button>
        <Tus tur="birincil" onClick={() => void guncelle(guncellemeler)} disabled={calisan !== null}>
          {calisan ? t('Güncelleniyor…') : t('Tümünü güncelle')}
        </Tus>
      </div>
      {acik && (
        <ul className="mt-2 divide-y divide-hairline">
          {guncellemeler.map((g) => (
            <li key={g.name} className="flex items-center justify-between gap-2 py-1.5 text-[11.5px]">
              <span className="min-w-0 truncate font-medium text-ink" title={g.name}>
                {g.name}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                  {g.installed} → {g.latest}
                </span>
                <Tus onClick={() => void guncelle([g])} disabled={calisan !== null}>
                  {calisan === g.name ? '…' : t('Güncelle')}
                </Tus>
              </span>
            </li>
          ))}
        </ul>
      )}
      {acik && (
        <p className="mt-2 text-[11px] leading-snug text-ink-muted">
          {t('Güncelleme kütüphanenin yeni sürümünü kurar; kodunuzda kullandığınız işlevler değişmiş olabilir, güncellemeden sonra derleyip deneyin.')}
        </p>
      )}
    </div>
  )
}

const LibraryCard = memo(function LibraryCard({
  lib,
  modelDurumu,
  seciliSurum,
  onSurumSec,
  onKur,
  onKaldir,
  kuruluyorAd,
  kurulumLogu
}: LibraryCardProps): ReactElement {
  const kuruluyorBu = kuruluyorAd === lib.name
  const t = useT()

  return (
    <div className="px-3 py-3 transition-colors duration-100 hover:bg-hover">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 truncate text-[12.5px] font-semibold text-ink" title={lib.name}>
          {lib.name}
        </div>
        {lib.installed && <Led metin={`v${lib.installedVersion}`} baslik={t('Bu kütüphane bilgisayarınızda kurulu')} />}
      </div>
      {lib.author && (
        <div className="mt-0.5 truncate text-[11px] text-ink-muted" title={`Yazar: ${lib.author}`}>
          {temizAuthor(lib.author)}
        </div>
      )}
      {lib.sentence && <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-secondary">{lib.sentence}</p>}
      {modelDurumu && (
        <div
          className={cn(
            'mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium',
            modelDurumu.installed
              ? 'border-status-ok/40 bg-status-ok-soft text-status-ok'
              : 'border-accent-border bg-accent-soft text-accent-text'
          )}
          title={t('Bu kütüphanenin bir simülatör modeli var')}
        >
          <Cpu className="h-3 w-3 shrink-0" strokeWidth={1.8} />
          <span className="truncate">
            {t('Simülatör modeli')}: {modelDurumu.ad} · {modelDurumu.installed ? t('kurulu') : t('birlikte kurulabilir')}
          </span>
        </div>
      )}

      <EylemSatiri>
        <select value={seciliSurum} onChange={(e) => onSurumSec(e.target.value)} className={SECICI_SINIFI}>
          {lib.availableVersions.map((v) => (
            <option key={v} value={v}>
              v{v} {v === lib.latestVersion ? t('(en son)') : ''}
            </option>
          ))}
        </select>
        <Tus tur="birincil" onClick={() => onKur(lib.name)} disabled={kuruluyorAd !== null}>
          {lib.installed ? t('Güncelle') : t('Kur')}
        </Tus>
        {lib.installed && (
          <Tus tur="tehlike" onClick={() => onKaldir(lib.name)} disabled={kuruluyorAd !== null}>
            {t('Kaldır')}
          </Tus>
        )}
      </EylemSatiri>

      {kuruluyorBu && <KurulumGunlugu baslik={t('Kuruluyor…')} gunluk={kurulumLogu} />}
    </div>
  )
})

interface InstalledLibraryCardProps {
  lib: LibraryInfo
  katalogBilgisi?: LibrarySearchResult
  modelDurumu?: ModelRozeti | null
  seciliSurum: string
  onSurumSec: (surum: string) => void
  onKur: (name: string) => void
  onKaldir: (name: string) => void
  kuruluyorAd: string | null
  kurulumLogu: string
}

const InstalledLibraryCard = memo(function InstalledLibraryCard({
  lib,
  katalogBilgisi,
  modelDurumu,
  seciliSurum,
  onSurumSec,
  onKur,
  onKaldir,
  kuruluyorAd,
  kurulumLogu
}: InstalledLibraryCardProps): ReactElement {
  const yazar = lib.author || katalogBilgisi?.author
  const aciklama = lib.sentence || katalogBilgisi?.sentence
  const kuruluyorBu = kuruluyorAd === lib.name
  const t = useT()

  return (
    <div className="px-3 py-3 transition-colors duration-100 hover:bg-hover">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[12.5px] font-semibold text-ink" title={lib.name}>
          {lib.name}
        </span>
        <Led metin={`v${lib.version}`} />
      </div>
      <div className="mt-0.5 truncate text-[11px] text-ink-muted" title={yazar ? `${t('Yazar')}: ${yazar}` : undefined}>
        {yazar ? temizAuthor(yazar) : t('Yazar belirtilmemiş')}
      </div>
      {aciklama && <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-secondary">{aciklama}</p>}
      {modelDurumu && (
        <div
          className={cn(
            'mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium',
            modelDurumu.installed
              ? 'border-status-ok/40 bg-status-ok-soft text-status-ok'
              : 'border-accent-border bg-accent-soft text-accent-text'
          )}
          title={t('Bu kütüphanenin bir simülatör modeli var')}
        >
          <Cpu className="h-3 w-3 shrink-0" strokeWidth={1.8} />
          <span className="truncate">
            {t('Simülatör modeli')}: {modelDurumu.ad} · {modelDurumu.installed ? t('kurulu') : t('birlikte kurulabilir')}
          </span>
        </div>
      )}

      <EylemSatiri>
        {katalogBilgisi && katalogBilgisi.availableVersions.length > 0 ? (
          <>
            <select value={seciliSurum} onChange={(e) => onSurumSec(e.target.value)} className={SECICI_SINIFI}>
              {katalogBilgisi.availableVersions.map((v) => (
                <option key={v} value={v}>
                  v{v} {v === katalogBilgisi.latestVersion ? t('(en son)') : ''}
                </option>
              ))}
            </select>
            <Tus tur="ikincil" title={t('Seçili sürüme geç')} onClick={() => onKur(lib.name)} disabled={kuruluyorAd !== null}>
              {t('Değiştir')}
            </Tus>
          </>
        ) : (
          <span className="min-w-0 flex-1 truncate text-[11px] text-ink-muted" title={lib.installDir}>
            {lib.installDir ? t('Yerel kütüphane') : ''}
          </span>
        )}
        <Tus tur="tehlike" onClick={() => onKaldir(lib.name)} disabled={kuruluyorAd !== null}>
          {t('Kaldır')}
        </Tus>
      </EylemSatiri>

      {kuruluyorBu && <KurulumGunlugu baslik={t('İşlem yapılıyor…')} gunluk={kurulumLogu} />}
    </div>
  )
})

function LibraryManager(): ReactElement {
  const t = useT()
  const { state } = useAppState()
  const { toastGoster } = useToast()
  const { durumlar: modelDurumlari, kutuphaneKur } = useSimulasyonModelleri()

  const modelDurumuHaritasi = useMemo(() => {
    const harita = new Map<string, ModelRozeti>()
    for (const d of modelDurumlari) {
      for (const k of d.model.kutuphaneler ?? []) {
        harita.set(k.trim().toLowerCase(), { ad: d.model.ad, installed: d.installed })
      }
    }
    return harita
  }, [modelDurumlari])
  const modelDurumuBul = useCallback(
    (ad: string): ModelRozeti | undefined => modelDurumuHaritasi.get(ad.trim().toLowerCase()),
    [modelDurumuHaritasi]
  )

  const [aktifSekme, setAktifSekme] = useState<SekmeTuru>('eklenti')
  const [sorgu, setSorgu] = useState('')
  const [sonuclar, setSonuclar] = useState<LibrarySearchResult[]>([])
  const [kuruluKutuphaneler, setKuruluKutuphaneler] = useState<LibraryInfo[]>([])
  const [kuruluArama, setKuruluArama] = useState('')
  const deferKuruluArama = useDeferredValue(kuruluArama)

  const [gorunenKatalogSayisi, setGorunenKatalogSayisi] = useState(SAYFA_BOYUTU)
  const [gorunenKuruluSayisi, setGorunenKuruluSayisi] = useState(SAYFA_BOYUTU)

  const [yukleniyor, setYukleniyor] = useState(false)
  const [kurulularYukleniyor, setKurulularYukleniyor] = useState(false)
  const [secilenSurumler, setSecilenSurumler] = useState<Record<string, string>>({})
  const [kuruluyorAd, setKuruluyorAd] = useState<string | null>(null)
  const [kurulumLogu, setKurulumLogu] = useState('')

  const operationIdRef = useRef<string | null>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const aramaIstegiRef = useRef<string>('')

  const cliHazir = state.arduinoCli.status?.found ?? false

  const kurululariYukle = useCallback(async (force = false) => {
    if (!cliHazir) return
    setKurulularYukleniyor(true)
    try {
      const liste = await window.api.arduinoCli.listLibraries(force)
      setKuruluKutuphaneler(liste)
    } catch (err) {
      console.error('Kurulu kütüphaneler yüklenemedi:', err)
      setKuruluKutuphaneler([])
    } finally {
      setKurulularYukleniyor(false)
    }
  }, [cliHazir])

  const aramaYap = useCallback(async (q: string) => {
    aramaIstegiRef.current = q
    setYukleniyor(true)
    try {
      const sonuc = await window.api.arduinoCli.searchLibraries(q)
      if (aramaIstegiRef.current === q) {
        setSonuclar(sonuc)
        setGorunenKatalogSayisi(SAYFA_BOYUTU)
      }
    } catch {
      if (aramaIstegiRef.current === q) setSonuclar([])
    } finally {
      if (aramaIstegiRef.current === q) setYukleniyor(false)
    }
  }, [])

  useEffect(() => {
    if (cliHazir) {
      void aramaYap('')
      void kurululariYukle(false)
    }
  }, [cliHazir, aramaYap, kurululariYukle])

  useEffect(() => {
    const degisti = (): void => void kurululariYukle(true)
    window.addEventListener(KUTUPHANE_OLAYI, degisti)
    return () => window.removeEventListener(KUTUPHANE_OLAYI, degisti)
  }, [kurululariYukle])

  useEffect(() => {
    return window.api.arduinoCli.onOperationEvent((olay) => {
      if (olay.kind !== 'installLibrary' || olay.operationId !== operationIdRef.current) return
      if (olay.phase === 'log' && olay.message) setKurulumLogu((onceki) => onceki + olay.message + '\n')
    })
  }, [])

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    }
  }, [])

  const handleSorguDegisti = (yeniMetin: string): void => {
    setSorgu(yeniMetin)
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = setTimeout(() => void aramaYap(yeniMetin), 350)
  }

  const handleHemenAra = (): void => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    void aramaYap(sorgu)
  }

  const handleAramaTemizle = (): void => {
    setSorgu('')
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    void aramaYap('')
  }

  const katalogHaritasi = useMemo(() => new Map(sonuclar.map((s) => [s.name, s])), [sonuclar])

  const filtrelenmisKurulular = useMemo(() => {
    const q = deferKuruluArama.trim().toLowerCase()
    if (!q) return kuruluKutuphaneler
    return kuruluKutuphaneler.filter(
      (lib) =>
        lib.name.toLowerCase().includes(q) ||
        (lib.author && lib.author.toLowerCase().includes(q)) ||
        (lib.sentence && lib.sentence.toLowerCase().includes(q))
    )
  }, [kuruluKutuphaneler, deferKuruluArama])

  const handleScroll = (e: React.UIEvent<HTMLDivElement>): void => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget
    if (scrollHeight - scrollTop - clientHeight < 280) {
      if (aktifSekme === 'tumu') {
        setGorunenKatalogSayisi((onceki) => (onceki < sonuclar.length ? onceki + SAYFA_BOYUTU : onceki))
      } else {
        setGorunenKuruluSayisi((onceki) => (onceki < filtrelenmisKurulular.length ? onceki + SAYFA_BOYUTU : onceki))
      }
    }
  }

  const goruntulenenSonuclar = useMemo(() => sonuclar.slice(0, gorunenKatalogSayisi), [sonuclar, gorunenKatalogSayisi])
  const goruntulenenKurulular = useMemo(() => filtrelenmisKurulular.slice(0, gorunenKuruluSayisi), [filtrelenmisKurulular, gorunenKuruluSayisi])

  const handleSurumSec = useCallback((name: string, surum: string) => {
    setSecilenSurumler((onceki) => ({ ...onceki, [name]: surum }))
  }, [])

  const kur = useCallback(async (name: string): Promise<void> => {
    const surum = secilenSurumler[name]
    const operationId = crypto.randomUUID()
    operationIdRef.current = operationId
    setKuruluyorAd(name)
    setKurulumLogu('')
    try {
      const sonuc = await kutuphaneKur(name, { version: surum, operationId })
      if (sonuc.durum === 'iptal') return
      void kutuphaneSembolleriniYenile(true)
      await Promise.all([aramaYap(sorgu), kurululariYukle(true)])
      if (sonuc.modelKuruldu && sonuc.model) {
        toastGoster(t('{name} ve {model} simülatör modeli kuruldu', { name, model: t(sonuc.model.ad) }), 'basari')
      } else {
        toastGoster(t('{name} kuruldu', { name }), 'basari')
      }
      if (sonuc.modelHata) {
        toastGoster(t('{name} kuruldu ama simülatör modeli kurulamadı: {hata}', { name, hata: sonuc.modelHata }), 'hata')
      }
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('{name} kurulamadı', { name }), 'hata')
    } finally {
      setKuruluyorAd(null)
    }
  }, [secilenSurumler, sorgu, aramaYap, kurululariYukle, toastGoster, t, kutuphaneKur])

  const kaldir = useCallback(async (name: string): Promise<void> => {
    if (!window.confirm(t('{name} kütüphanesi kaldırılsın mı?', { name }))) return
    try {
      await window.api.arduinoCli.uninstallLibrary(name)
      void kutuphaneSembolleriniYenile(true)
      await Promise.all([aramaYap(sorgu), kurululariYukle(true)])
      toastGoster(t('{name} kaldırıldı', { name }), 'basari')
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('{name} kaldırılamadı', { name }), 'hata')
    }
  }, [sorgu, aramaYap, kurululariYukle, toastGoster, t])

  if (!cliHazir) {
    return (
      <div className="flex flex-col gap-2 px-4 py-6 text-[12px] text-ink-muted">
        <Library className="h-5 w-5" strokeWidth={1.6} />
        <p>{t('arduino-cli hazır olmadan Kütüphane Yöneticisi kullanılamaz.')}</p>
      </div>
    )
  }

  const sekmeler = (
    <SegmentKontrol
      secenekler={[
        { id: 'eklenti', ad: t('Eklentiler') },
        { id: 'tumu', ad: t('Katalog') },
        { id: 'kurulu', ad: t('Kurulu'), sayi: kuruluKutuphaneler.length }
      ]}
      deger={aktifSekme}
      onDegis={(id) => {
        setAktifSekme(id)
        if (id === 'tumu') setGorunenKatalogSayisi(SAYFA_BOYUTU)
        else if (id === 'kurulu') {
          setGorunenKuruluSayisi(SAYFA_BOYUTU)
          void kurululariYukle(false)
        }
      }}
    />
  )

  if (aktifSekme === 'eklenti') {
    return (
      <div className="flex h-full select-none flex-col text-[12px]">
        <div className="shrink-0 border-b border-hairline p-2">{sekmeler}</div>
        <EklentiPaneli />
      </div>
    )
  }

  return (
    <div className="flex h-full select-none flex-col text-[12px]">
      <div className="shrink-0 border-b border-hairline p-2">
        {sekmeler}
        <Tus onClick={() => araciCalistir('zip-kutuphane')} className="mt-2 w-full justify-center">
          <PackagePlus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          {t('ZIP dosyasından kütüphane kur')}
        </Tus>
      </div>

      <GuncellemeBandi onBitti={() => void kurululariYukle(true)} etkin={cliHazir} />

      {aktifSekme === 'tumu' ? (
        <div className="flex shrink-0 gap-1.5 border-b border-hairline p-2.5">
          <div className="relative flex flex-1 items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
            <input
              value={sorgu}
              onChange={(e) => handleSorguDegisti(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleHemenAra()}
              placeholder={t('Kütüphane ara…')}
              className={cn(GIRDI_SINIFI, 'w-full pl-8 pr-7')}
            />
            {sorgu && !yukleniyor && (
              <button
                type="button"
                onClick={handleAramaTemizle}
                title={t('Aramayı Temizle')}
                aria-label={t('Aramayı Temizle')}
                className="absolute right-1.5 flex h-5 w-5 items-center justify-center rounded-[4px] text-ink-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            {yukleniyor && <Loader2 className="absolute right-2 h-3.5 w-3.5 animate-spin text-accent-text" />}
          </div>
          <Tus onClick={handleHemenAra} disabled={yukleniyor}>
            {t('Ara')}
          </Tus>
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-1.5 border-b border-hairline p-2.5">
          <div className="relative flex flex-1 items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
            <input
              value={kuruluArama}
              onChange={(e) => {
                setKuruluArama(e.target.value)
                setGorunenKuruluSayisi(SAYFA_BOYUTU)
              }}
              placeholder={t('Kurulu kütüphanelerde süz (isim, yazar)...')}
              className={cn(GIRDI_SINIFI, 'w-full pl-8 pr-7')}
            />
            {kuruluArama && (
              <button
                type="button"
                onClick={() => setKuruluArama('')}
                title={t('Süzgeci Temizle')}
                aria-label={t('Süzgeci Temizle')}
                className="absolute right-1.5 flex h-5 w-5 items-center justify-center rounded-[4px] text-ink-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Tus
            onClick={() => void kurululariYukle(true)}
            title={t('Kurulu kütüphaneleri yeniden tara')}
            aria-label={t('Kurulu kütüphaneleri yeniden tara')}
            disabled={kurulularYukleniyor}
            className="w-7 px-0"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-ink-muted', kurulularYukleniyor && 'animate-spin text-accent-text')} strokeWidth={1.75} />
          </Tus>
        </div>
      )}

      {aktifSekme === 'tumu' && sonuclar.length > 0 && (
        <div className="flex shrink-0 items-center justify-between border-b border-hairline bg-chrome px-3 py-1 text-[11px] tabular-nums text-ink-muted">
          <span>
            <strong className="font-semibold text-ink">{sonuclar.length.toLocaleString('tr-TR')}</strong> {t('kütüphane bulundu')}
          </span>
          {gorunenKatalogSayisi < sonuclar.length && (
            <span>{t('İlk {n} gösteriliyor', { n: Math.min(gorunenKatalogSayisi, sonuclar.length) })}</span>
          )}
        </div>
      )}

      <div onScroll={handleScroll} className="min-h-0 flex-1 select-text overflow-y-auto">
        {aktifSekme === 'tumu' ? (
          <>
            {yukleniyor && sonuclar.length === 0 && (
              <div className="divide-y divide-hairline">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="space-y-2 px-3 py-3">
                    <div className="h-3.5 w-2/3 animate-pulse rounded bg-hover" />
                    <div className="h-2.5 w-full animate-pulse rounded bg-hover" />
                    <div className="h-7 w-full animate-pulse rounded-control bg-hover" />
                  </div>
                ))}
              </div>
            )}
            {!yukleniyor && sonuclar.length === 0 && (
              <p className="px-3 py-6 text-center text-ink-muted">{t('Sonuç bulunamadı.')}</p>
            )}
            <div className="divide-y divide-hairline">
              {goruntulenenSonuclar.map((lib) => (
                <LibraryCard
                  key={lib.name}
                  lib={lib}
                  modelDurumu={modelDurumuBul(lib.name)}
                  seciliSurum={secilenSurumler[lib.name] ?? lib.latestVersion}
                  onSurumSec={(surum) => handleSurumSec(lib.name, surum)}
                  onKur={kur}
                  onKaldir={kaldir}
                  kuruluyorAd={kuruluyorAd}
                  kurulumLogu={kurulumLogu}
                />
              ))}
            </div>
            {gorunenKatalogSayisi < sonuclar.length && (
              <div className="border-t border-hairline p-3 text-center">
                <Tus onClick={() => setGorunenKatalogSayisi((onceki) => Math.min(onceki + SAYFA_BOYUTU, sonuclar.length))}>
                  {t('Daha Fazla Göster')} (+{Math.min(SAYFA_BOYUTU, sonuclar.length - gorunenKatalogSayisi)})
                </Tus>
              </div>
            )}
          </>
        ) : (
          <>
            {kurulularYukleniyor && kuruluKutuphaneler.length === 0 && (
              <div className="flex items-center justify-center gap-2 p-5 text-ink-muted">
                <Loader2 className="h-4 w-4 animate-spin text-accent-text" />
                <span>{t('Kurulu kütüphaneler taranıyor...')}</span>
              </div>
            )}
            {!kurulularYukleniyor && kuruluKutuphaneler.length === 0 && (
              <div className="px-4 py-8 text-center">
                <p className="text-[12px] text-ink-muted">{t('Henüz kurulu bir kütüphane bulunamadı.')}</p>
                <Tus onClick={() => setAktifSekme('tumu')} className="mt-3">
                  {t('Katalogda Kütüphane Ara')}
                </Tus>
              </div>
            )}
            {!kurulularYukleniyor && kuruluKutuphaneler.length > 0 && filtrelenmisKurulular.length === 0 && (
              <p className="px-3 py-6 text-center text-ink-muted">{t('"{q}" ile eşleşen kurulu kütüphane bulunamadı.', { q: kuruluArama })}</p>
            )}
            <div className="divide-y divide-hairline">
              {goruntulenenKurulular.map((lib) => (
                <InstalledLibraryCard
                  key={lib.name}
                  lib={lib}
                  katalogBilgisi={katalogHaritasi.get(lib.name)}
                  modelDurumu={modelDurumuBul(lib.name)}
                  seciliSurum={secilenSurumler[lib.name] ?? lib.version}
                  onSurumSec={(surum) => handleSurumSec(lib.name, surum)}
                  onKur={kur}
                  onKaldir={kaldir}
                  kuruluyorAd={kuruluyorAd}
                  kurulumLogu={kurulumLogu}
                />
              ))}
            </div>
            {gorunenKuruluSayisi < filtrelenmisKurulular.length && (
              <div className="border-t border-hairline p-3 text-center">
                <Tus onClick={() => setGorunenKuruluSayisi((onceki) => Math.min(onceki + SAYFA_BOYUTU, filtrelenmisKurulular.length))}>
                  {t('Daha Fazla Göster')} (+{Math.min(SAYFA_BOYUTU, filtrelenmisKurulular.length - gorunenKuruluSayisi)})
                </Tus>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default LibraryManager
