import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { ChevronDown, ChevronUp, Cpu, RefreshCw, Search, X } from 'lucide-react'
import type { PlatformSearchResult } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { useT } from '../../i18n'
import { kartRengi, platformGorseli } from '../../utils/boardImages'
import BoardThumb from '../common/BoardThumb'
import { BrandLogo } from '../common/BrandLogo'
import SegmentKontrol from '../common/SegmentKontrol'
import { EylemSatiri, GIRDI_SINIFI, KurulumGunlugu, Led, SECICI_SINIFI, Tus } from '../common/Tus'
import { cn } from '../../utils/cn'

type SekmeTuru = 'tumu' | 'kurulu'

function platformBrandId(id: string): string | null {
  const k = id.toLowerCase()
  if (k.startsWith('arduino:')) return 'arduino'
  if (k.startsWith('esp32:') || k.startsWith('esp8266:')) return 'espressif'
  if (k.includes('rp2040') || k.includes('raspberry')) return 'raspberrypi'
  return null
}

/**
 * Sol panelin "Kart yöneticisi" sekmesi: kutusuz hairline liste,
 * doğrulanmış marka rozetleri (Arduino, Espressif, Raspberry Pi).
 */
function BoardManager(): ReactElement {
  const t = useT()
  const { state, refreshPlatforms } = useAppState()
  const { toastGoster } = useToast()

  const [aktifSekme, setAktifSekme] = useState<SekmeTuru>('tumu')
  const [sorgu, setSorgu] = useState('')
  const [kuruluArama, setKuruluArama] = useState('')
  const [katalog, setKatalog] = useState<PlatformSearchResult[]>([])
  const [yukleniyor, setYukleniyor] = useState(false)
  const [indeksGuncelleniyor, setIndeksGuncelleniyor] = useState(false)
  const [secilenSurumler, setSecilenSurumler] = useState<Record<string, string>>({})
  const [kuruluyorId, setKuruluyorId] = useState<string | null>(null)
  const [kurulumLogu, setKurulumLogu] = useState('')
  const [urlPaneliAcik, setUrlPaneliAcik] = useState(false)
  const [yeniUrl, setYeniUrl] = useState('')
  const [genisletilenKartlar, setGenisletilenKartlar] = useState<Record<string, boolean>>({})
  const operationIdRef = useRef<string | null>(null)

  const cliHazir = state.arduinoCli.status?.found ?? false

  const aramaYap = useCallback(async (q: string) => {
    setYukleniyor(true)
    try {
      const sonuc = await window.api.arduinoCli.searchCores(q)
      setKatalog(sonuc)
    } catch {
      setKatalog([])
    } finally {
      setYukleniyor(false)
    }
  }, [])

  useEffect(() => {
    if (cliHazir) void aramaYap('')
  }, [cliHazir, aramaYap])

  useEffect(() => {
    return window.api.arduinoCli.onOperationEvent((olay) => {
      if (olay.kind !== 'installCore' || olay.operationId !== operationIdRef.current) return
      if (olay.phase === 'log' && olay.message) setKurulumLogu((onceki) => onceki + olay.message + '\n')
    })
  }, [])

  const kuruluMap = useMemo(
    () => new Map(state.arduinoCli.platforms.map((p) => [p.id, p])),
    [state.arduinoCli.platforms]
  )

  const gorunenListe = useMemo(
    () =>
      katalog.map((p) => {
        const kurulu = kuruluMap.get(p.id)
        return {
          ...p,
          installed: Boolean(kurulu),
          installedVersion: kurulu?.installedVersion ?? p.installedVersion
        }
      }),
    [katalog, kuruluMap]
  )

  const katalogMap = useMemo(
    () => new Map(katalog.map((k) => [k.id, k])),
    [katalog]
  )

  const filtrelenmisKuruluPlatformlar = useMemo(() => {
    const q = kuruluArama.trim().toLowerCase()
    if (!q) return state.arduinoCli.platforms

    return state.arduinoCli.platforms.filter((p) => {
      const adEslesir = p.name.toLowerCase().includes(q)
      const idEslesir = p.id.toLowerCase().includes(q)
      const saglayiciEslesir = p.maintainer && p.maintainer.toLowerCase().includes(q)
      const kartEslesir = p.boards?.some((b) => b.name.toLowerCase().includes(q))
      return adEslesir || idEslesir || saglayiciEslesir || kartEslesir
    })
  }, [state.arduinoCli.platforms, kuruluArama])

  const indeksiGuncelle = async (): Promise<void> => {
    setIndeksGuncelleniyor(true)
    try {
      await window.api.arduinoCli.updateIndex()
      await Promise.all([aramaYap(sorgu), refreshPlatforms()])
      toastGoster(t('İndeks güncellendi'), 'basari')
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('İndeks güncellenemedi'), 'hata')
    } finally {
      setIndeksGuncelleniyor(false)
    }
  }

  const kur = async (id: string): Promise<void> => {
    const surum = secilenSurumler[id]
    const hedef = surum ? `${id}@${surum}` : id
    const operationId = crypto.randomUUID()
    operationIdRef.current = operationId
    setKuruluyorId(id)
    setKurulumLogu('')
    try {
      await window.api.arduinoCli.installCore(hedef, operationId)
      await Promise.all([aramaYap(sorgu), refreshPlatforms()])
      toastGoster(t('{id} kuruldu', { id }), 'basari')
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('{id} kurulamadı', { id }), 'hata')
    } finally {
      setKuruluyorId(null)
    }
  }

  const kaldir = async (id: string): Promise<void> => {
    if (!window.confirm(t('{id} platformu kaldırılsın mı?', { id }))) return
    try {
      await window.api.arduinoCli.uninstallCore(id)
      await Promise.all([aramaYap(sorgu), refreshPlatforms()])
      toastGoster(t('{id} kaldırıldı', { id }), 'basari')
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('{id} kaldırılamadı', { id }), 'hata')
    }
  }

  const urlEkle = async (): Promise<void> => {
    const url = yeniUrl.trim()
    if (!url) return
    try {
      await window.api.arduinoCli.addBoardManagerUrl(url)
      setYeniUrl('')
      toastGoster(t('URL eklendi; İndeksi Güncelle ile yeni kartları çekebilirsiniz'), 'basari')
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('URL eklenemedi'), 'hata')
    }
  }

  const urlSil = async (url: string): Promise<void> => {
    try {
      await window.api.arduinoCli.removeBoardManagerUrl(url)
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('URL kaldırılamadı'), 'hata')
    }
  }

  const toggleKartlar = (id: string): void => {
    setGenisletilenKartlar((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  if (!cliHazir) {
    return (
      <div className="flex flex-col gap-2 px-4 py-6 text-[12px] text-ink-muted">
        <Cpu className="h-5 w-5" strokeWidth={1.6} />
        <p>{t('arduino-cli hazır olmadan Kart Yöneticisi kullanılamaz.')}</p>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col text-[12px]">
      <div className="shrink-0 border-b border-hairline p-2">
        <SegmentKontrol
          secenekler={[
            { id: 'tumu', ad: t('Katalog') },
            { id: 'kurulu', ad: t('Kurulu'), sayi: state.arduinoCli.platforms.length }
          ]}
          deger={aktifSekme}
          onDegis={(id) => {
            setAktifSekme(id)
            if (id === 'kurulu') void refreshPlatforms()
          }}
        />
      </div>

      {aktifSekme === 'tumu' ? (
        <div className="flex shrink-0 flex-col gap-2 border-b border-hairline p-2.5">
          <div className="flex gap-1.5">
            <div className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
              <input
                value={sorgu}
                onChange={(e) => setSorgu(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void aramaYap(sorgu)}
                placeholder={t('Kart veya çekirdek ara (Uno, ESP32...)')}
                className={cn(GIRDI_SINIFI, 'w-full pl-8 pr-7')}
              />
              {sorgu && (
                <button
                  type="button"
                  onClick={() => {
                    setSorgu('')
                    void aramaYap('')
                  }}
                  aria-label={t('Aramayı Temizle')}
                  className="absolute right-1.5 flex h-5 w-5 items-center justify-center rounded-[4px] text-ink-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <Tus onClick={() => void aramaYap(sorgu)}>{t('Ara')}</Tus>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Tus onClick={() => void indeksiGuncelle()} disabled={indeksGuncelleniyor}>
              <RefreshCw className={cn('h-3.5 w-3.5 text-ink-muted', indeksGuncelleniyor && 'animate-spin text-accent-text')} strokeWidth={1.75} />
              {indeksGuncelleniyor ? t('İndeks güncelleniyor...') : t('İndeksi Güncelle')}
            </Tus>
            <button
              type="button"
              onClick={() => setUrlPaneliAcik((a) => !a)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted transition-colors hover:text-ink"
            >
              <span>{t("Ek URL'ler")}</span>
              {urlPaneliAcik ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>

          {urlPaneliAcik && (
            <div className="flex flex-col gap-1.5 rounded-control border border-hairline bg-inset p-2">
              {(state.settings?.boardManagerUrls ?? []).map((url) => (
                <div key={url} className="flex items-center justify-between gap-1.5">
                  <span className="truncate font-mono text-[10.5px] text-ink-secondary" title={url}>
                    {url}
                  </span>
                  <button
                    type="button"
                    onClick={() => void urlSil(url)}
                    aria-label={t('Sil')}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] text-ink-muted hover:bg-status-err-soft hover:text-status-err"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <div className="flex gap-1.5 pt-1">
                <input
                  value={yeniUrl}
                  onChange={(e) => setYeniUrl(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void urlEkle()}
                  placeholder="https://.../package_index.json"
                  className={cn(GIRDI_SINIFI, 'min-w-0 flex-1 bg-surface font-mono text-[11px]')}
                />
                <Tus onClick={() => void urlEkle()}>{t('Ekle')}</Tus>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-1.5 border-b border-hairline p-2.5">
          <div className="relative flex flex-1 items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
            <input
              value={kuruluArama}
              onChange={(e) => setKuruluArama(e.target.value)}
              placeholder={t('Kurulu kart/model süz (Uno, ESP32, Deneyap)...')}
              className={cn(GIRDI_SINIFI, 'w-full pl-8 pr-7')}
            />
            {kuruluArama && (
              <button
                type="button"
                onClick={() => setKuruluArama('')}
                aria-label={t('Süzgeci Temizle')}
                className="absolute right-1.5 flex h-5 w-5 items-center justify-center rounded-[4px] text-ink-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Tus
            onClick={() => void refreshPlatforms()}
            title={t('Kurulu kartları yenile')}
            aria-label={t('Kurulu kartları yenile')}
            className="w-7 px-0"
          >
            <RefreshCw className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
          </Tus>
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {aktifSekme === 'tumu' ? (
          <>
            {yukleniyor && (
              <div className="divide-y divide-hairline">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="space-y-2 px-3 py-3">
                    <div className="h-3.5 w-2/3 animate-pulse rounded bg-hover" />
                    <div className="h-2.5 w-1/2 animate-pulse rounded bg-hover" />
                    <div className="h-7 w-full animate-pulse rounded-control bg-hover" />
                  </div>
                ))}
              </div>
            )}
            {!yukleniyor && gorunenListe.length === 0 && (
              <p className="px-3 py-6 text-center text-ink-muted">{t('Sonuç bulunamadı.')}</p>
            )}
            <div className="divide-y divide-hairline">
              {gorunenListe.map((p) => {
                const brandId = platformBrandId(p.id)
                return (
                  <div key={p.id} className="px-3 py-3 transition-colors duration-100 hover:bg-hover">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {brandId && <BrandLogo id={brandId} size={14} className="text-ink-secondary" />}
                        <span className="truncate text-[12.5px] font-semibold text-ink" title={p.name}>
                          {p.name}
                        </span>
                      </div>
                      {p.installed && <Led metin={`v${p.installedVersion}`} baslik={t('Bu kart platformu bilgisayarınızda kurulu')} />}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[10.5px] text-ink-muted" title={p.id}>
                      {p.id}
                      {p.maintainer ? ` · ${p.maintainer}` : ''}
                    </div>
                    <EylemSatiri>
                      <select
                        value={secilenSurumler[p.id] ?? p.latestVersion}
                        onChange={(e) => setSecilenSurumler((onceki) => ({ ...onceki, [p.id]: e.target.value }))}
                        className={SECICI_SINIFI}
                      >
                        {p.availableVersions.map((v) => (
                          <option key={v} value={v}>
                            v{v} {v === p.latestVersion ? t('(en son)') : ''}
                          </option>
                        ))}
                      </select>
                      <Tus tur="birincil" onClick={() => void kur(p.id)} disabled={kuruluyorId !== null}>
                        {p.installed ? t('Güncelle') : t('Kur')}
                      </Tus>
                      {p.installed && (
                        <Tus tur="tehlike" onClick={() => void kaldir(p.id)} disabled={kuruluyorId !== null}>
                          {t('Kaldır')}
                        </Tus>
                      )}
                    </EylemSatiri>
                    {kuruluyorId === p.id && <KurulumGunlugu baslik={t('Kuruluyor…')} gunluk={kurulumLogu} />}
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          <>
            {state.arduinoCli.platforms.length === 0 && (
              <div className="px-4 py-8 text-center">
                <p className="text-[12px] text-ink-muted">{t('Henüz kurulu bir kart platformu bulunamadı.')}</p>
                <Tus onClick={() => setAktifSekme('tumu')} className="mt-3">
                  {t('Katalogda Kart Ara')}
                </Tus>
              </div>
            )}
            {state.arduinoCli.platforms.length > 0 && filtrelenmisKuruluPlatformlar.length === 0 && (
              <p className="px-3 py-6 text-center text-ink-muted">{t('"{q}" ile eşleşen kurulu kart bulunamadı.', { q: kuruluArama })}</p>
            )}
            <div className="divide-y divide-hairline">
              {filtrelenmisKuruluPlatformlar.map((platform) => {
                const katalogEslesmesi = katalogMap.get(platform.id)
                const secilenSurum = secilenSurumler[platform.id] ?? platform.installedVersion ?? ''
                const kartlar = platform.boards ?? []
                const genisletilmis = Boolean(genisletilenKartlar[platform.id])
                const goruntulenecekKartlar = genisletilmis ? kartlar : kartlar.slice(0, 4)
                const brandId = platformBrandId(platform.id)

                return (
                  <div key={platform.id} className="px-3 py-3 transition-colors duration-100 hover:bg-hover">
                    <div className="flex items-start gap-2.5">
                      <BoardThumb
                        src={platformGorseli(platform.id, kartlar)}
                        renk={kartRengi({ name: platform.name, fqbn: platform.id })}
                        genislik={52}
                        alt={platform.name}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            {brandId && <BrandLogo id={brandId} size={13} className="text-ink-secondary" />}
                            <span className="truncate text-[12.5px] font-semibold text-ink" title={platform.name}>
                              {platform.name}
                            </span>
                          </div>
                          <Led metin={`v${platform.installedVersion}`} />
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[10.5px] text-ink-muted" title={platform.id}>
                          {platform.id}
                        </div>
                        {platform.maintainer && (
                          <div className="mt-0.5 truncate text-[11px] text-ink-muted" title={platform.maintainer}>
                            {platform.maintainer}
                          </div>
                        )}
                      </div>
                    </div>

                    {kartlar.length > 0 && (
                      <div className="mt-2.5">
                        <div className="flex items-center justify-between text-[11px] tabular-nums text-ink-muted">
                          <span>{kartlar.length} kart</span>
                          {kartlar.length > 4 && (
                            <button
                              type="button"
                              onClick={() => toggleKartlar(platform.id)}
                              className="text-accent-text hover:underline"
                            >
                              {genisletilmis ? t('Daha az göster') : t('+{n} kart daha', { n: kartlar.length - 4 })}
                            </button>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {goruntulenecekKartlar.map((b) => (
                            <span
                              key={b.fqbn || b.name}
                              title={b.fqbn}
                              className="rounded-[4px] border border-hairline bg-inset px-1.5 py-0.5 text-[10.5px] text-ink-secondary"
                            >
                              {b.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <EylemSatiri>
                      {katalogEslesmesi && katalogEslesmesi.availableVersions.length > 0 ? (
                        <>
                          <select
                            value={secilenSurum}
                            onChange={(e) => setSecilenSurumler((onceki) => ({ ...onceki, [platform.id]: e.target.value }))}
                            className={SECICI_SINIFI}
                          >
                            {katalogEslesmesi.availableVersions.map((v) => (
                              <option key={v} value={v}>
                                v{v} {v === katalogEslesmesi.latestVersion ? t('(en son)') : ''}
                              </option>
                            ))}
                          </select>
                          <Tus tur="ikincil" title={t('Seçili sürüme geç')} onClick={() => void kur(platform.id)} disabled={kuruluyorId !== null}>
                            {t('Değiştir')}
                          </Tus>
                        </>
                      ) : (
                        <span className="min-w-0 flex-1 truncate text-[11px] text-ink-muted">{t('Yerel platform')}</span>
                      )}
                      <Tus tur="tehlike" onClick={() => void kaldir(platform.id)} disabled={kuruluyorId !== null}>
                        {t('Kaldır')}
                      </Tus>
                    </EylemSatiri>

                    {kuruluyorId === platform.id && <KurulumGunlugu baslik={t('İşlem yapılıyor…')} gunluk={kurulumLogu} />}
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default BoardManager
