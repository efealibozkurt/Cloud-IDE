import { useEffect, useMemo, useRef, useState, type ReactElement, type UIEvent } from 'react'
import {
  Download,
  Maximize2,
  Minimize2,
  PanelBottom,
  PanelRight,
  Plus,
  Send,
  SlidersHorizontal,
  Trash2,
  X
} from 'lucide-react'
import { BOOTLOADER_DESENI, hataSatiriMi } from '@shared/seriTeshis'
import { BAUD_RATES, type BaudRate, type LineEnding } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import { useSerialLines, useSerialStatus } from '../../state/SerialContext'
import CokmeSeridi from './CokmeSeridi'
import SerialPlotter from './SerialPlotter'
import { YardimDugmesi } from '../common/YardimDugmesi'
import { useOturumDurumu } from '../../hooks/useOturumDurumu'
import { cevir, useI18n } from '../../i18n'
import { AiDugmesi } from '../common/AiDugmesi'
import { GIRDI_SINIFI, SECICI_SINIFI, Tus } from '../common/Tus'
import { portAciklamasi } from '@shared/portTanima'
import { cn } from '../../utils/cn'

const SATIR_YUKSEKLIGI = 19
const ASIRI_RENDER = 15
const PORT_RENKLERI = ['text-accent-text', 'text-status-warn', 'text-status-ok', 'text-pink-400', 'text-orange-400', 'text-teal-400']
const MAKRO_DEPO_ANAHTARI = 'cloud_ide_seri_makrolar'
// Hazır komut yok: kartın neyi anladığı koda bağlı, kullanıcı kendisi ekler
const VARSAYILAN_MAKROLAR: string[] = []
const textEncoder = new TextEncoder()

function hexBicimi(metin: string): string {
  const bytes = textEncoder.encode(metin)
  return Array.from(bytes, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')
}

function makrolariOku(): string[] {
  try {
    const ham = localStorage.getItem(MAKRO_DEPO_ANAHTARI)
    if (!ham) return VARSAYILAN_MAKROLAR
    const parsed = JSON.parse(ham) as unknown
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 12)
    }
  } catch {
    // varsayılan makrolar kullanılır
  }
  return VARSAYILAN_MAKROLAR
}

function csvKacis(deger: string): string {
  return `"${deger.replace(/"/g, '""')}"`
}

export type SeriGorunumKonumu = 'sag' | 'alt' | 'tam'
export type SeriHedef = SeriGorunumKonumu | 'cik'

interface Props {
  konum: SeriGorunumKonumu
  onKonum: (hedef: SeriHedef) => void
  onKapat?: () => void
}

function SerialMonitor({ konum, onKonum, onKapat }: Props): ReactElement {
  const { t, dil } = useI18n()
  const { state, askDretAi, selectBaud } = useAppState()
  const { status: durum, connectSerial, disconnectSerial, writeSerial, clearSerial } = useSerialStatus()
  const serialLines = useSerialLines()
  const [zamanDamgasi, setZamanDamgasi] = useOturumDurumu('seri.zamanDamgasi', false)
  const [otoKaydirma, setOtoKaydirma] = useOturumDurumu('seri.otoKaydirma', true)
  const [satirSonu, setSatirSonu] = useOturumDurumu<LineEnding>('seri.satirSonu', 'nl')
  const [bootloaderGizle, setBootloaderGizle] = useOturumDurumu('seri.bootloaderGizle', false)
  const [hexModu, setHexModu] = useOturumDurumu('seri.hexModu', false)
  const [makrolar, setMakrolar] = useState<string[]>(makrolariOku)
  const [yeniMakroAcik, setYeniMakroAcik] = useState(false)
  const [yeniMakroMetin, setYeniMakroMetin] = useState('')
  const [mesaj, setMesaj] = useOturumDurumu('seri.mesaj', '')
  const [gonderilenler, setGonderilenler] = useOturumDurumu<string[]>('seri.gonderilenler', [])
  const [suzgec, setSuzgec] = useOturumDurumu('seri.suzgec', '')
  /** Yukarı okla geçmişte gezinirken konum; null: geçmişte değil */
  const gecmisKonumu = useRef<number | null>(null)
  const [sekme, setSekme] = useOturumDurumu<string>('seri.sekme', 'hepsi')
  const [gorunum, setGorunum] = useOturumDurumu<'metin' | 'grafik' | 'ikisi'>('seri.gorunum', 'metin')
  const etkinGorunum = gorunum === 'ikisi' && konum !== 'tam' ? 'metin' : gorunum
  const gondermeRef = useRef<HTMLInputElement>(null)
  const [portSecimiAcik, setPortSecimiAcik] = useState(false)
  const [secenekAcik, setSecenekAcik] = useState(false)
  const [aktarAcik, setAktarAcik] = useState(false)
  const aktarRef = useRef<HTMLDivElement>(null)
  const secenekRef = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [containerYuksekligi, setContainerYuksekligi] = useState(240)
  const kaydirmaRef = useRef<HTMLDivElement>(null)

  const beklenenPort = durum.reconnecting?.[0] ?? null
  const portlar = durum.portlar
  const aktifSekme = sekme !== 'hepsi' && !portlar.some((p) => p.port === sekme) ? 'hepsi' : sekme
  const hedefPort = aktifSekme === 'hepsi' ? durum.port : aktifSekme
  const hedefBaud = portlar.find((p) => p.port === hedefPort)?.baud ?? durum.baud
  const kisaAd = (port: string): string => port.replace(/^\/dev\//, '')
  const eklenebilirPortlar = state.arduinoCli.ports.filter((p) => !portlar.some((a) => a.port === p.address))

  const sekmeSatirlari = useMemo(
    () => serialLines.filter((s) => aktifSekme === 'hepsi' || s.port === aktifSekme),
    [serialLines, aktifSekme]
  )
  const gorunurSatirlar = useMemo(() => {
    const aranan = suzgec.toLocaleLowerCase('en')
    return sekmeSatirlari.filter(
      (s) => !(bootloaderGizle && BOOTLOADER_DESENI.test(s.text)) && (!aranan || s.text.toLocaleLowerCase('en').includes(aranan))
    )
  }, [sekmeSatirlari, bootloaderGizle, suzgec])
  // Çökme şeridi süzgeçten etkilenmez
  const sekmeMetinleri = useMemo(() => sekmeSatirlari.map((s) => s.text), [sekmeSatirlari])

  const gorunurSatirlarMetin = useMemo(() => gorunurSatirlar.map((s) => s.text), [gorunurSatirlar])

  useEffect(() => {
    const el = kaydirmaRef.current
    if (!el) return
    const observer = new ResizeObserver((entries) => {
      const yukseklik = entries[0]?.contentRect.height
      if (yukseklik) setContainerYuksekligi(yukseklik)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [etkinGorunum])

  useEffect(() => {
    if (otoKaydirma && kaydirmaRef.current) {
      kaydirmaRef.current.scrollTop = kaydirmaRef.current.scrollHeight
    }
  }, [gorunurSatirlar, otoKaydirma, etkinGorunum])

  useEffect(() => {
    if (konum !== 'tam') return
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    gondermeRef.current?.focus()
  }, [konum])

  useEffect(() => {
    if (!aktarAcik) return
    const disTik = (e: MouseEvent): void => {
      if (!aktarRef.current?.contains(e.target as Node)) setAktarAcik(false)
    }
    document.addEventListener('mousedown', disTik)
    return () => document.removeEventListener('mousedown', disTik)
  }, [aktarAcik])

  useEffect(() => {
    if (!secenekAcik) return
    const disTik = (e: MouseEvent): void => {
      if (!secenekRef.current?.contains(e.target as Node)) setSecenekAcik(false)
    }
    document.addEventListener('mousedown', disTik)
    return () => document.removeEventListener('mousedown', disTik)
  }, [secenekAcik])

  const kaydirmaDegisti = (e: UIEvent<HTMLDivElement>): void => {
    const el = e.currentTarget
    setScrollTop(el.scrollTop)
    const enAlttaMi = el.scrollHeight - el.scrollTop - el.clientHeight < 24
    if (!enAlttaMi && otoKaydirma) setOtoKaydirma(false)
  }

  const gonder = (): void => {
    if (!mesaj) return
    void writeSerial(mesaj, satirSonu, hedefPort ?? undefined)
    setGonderilenler([...gonderilenler.filter((g) => g !== mesaj), mesaj].slice(-50))
    gecmisKonumu.current = null
    setMesaj('')
  }

  /** Arduino IDE'deki gibi yukarı/aşağı okla önceki komutları geri getirir */
  const gecmisteGez = (yon: -1 | 1): void => {
    if (!gonderilenler.length || (gecmisKonumu.current === null && yon === 1)) return
    const yeni = Math.max(0, (gecmisKonumu.current ?? gonderilenler.length) + yon)
    if (yeni >= gonderilenler.length) {
      gecmisKonumu.current = null
      setMesaj('')
      return
    }
    gecmisKonumu.current = yeni
    setMesaj(gonderilenler[yeni])
  }

  const makroKaydet = (liste: string[]): void => {
    setMakrolar(liste)
    try {
      localStorage.setItem(MAKRO_DEPO_ANAHTARI, JSON.stringify(liste))
    } catch {
      // yalnızca oturum boyunca tutulur
    }
  }

  const makroEkle = (): void => {
    const temiz = yeniMakroMetin.trim()
    if (!temiz || makrolar.includes(temiz) || makrolar.length >= 12) return
    makroKaydet([...makrolar, temiz])
    setYeniMakroMetin('')
    setYeniMakroAcik(false)
  }

  const disaAktar = (tur: 'csv' | 'txt'): void => {
    if (gorunurSatirlar.length === 0) return
    const icerik =
      tur === 'csv'
        ? [
            'timestamp,port,data',
            ...gorunurSatirlar.map((s) => `${csvKacis(new Date(s.timestamp).toISOString())},${csvKacis(s.port)},${csvKacis(s.text)}`)
          ].join('\n')
        : gorunurSatirlar
            .map((s) => `[${new Date(s.timestamp).toISOString()}] [${kisaAd(s.port)}] ${s.text}`)
            .join('\n')
    const blob = new Blob([icerik], { type: tur === 'csv' ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `seri-log-${new Date().toISOString().replace(/[:.]/g, '-')}.${tur}`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const sorAiya = (): void => {
    if (gorunurSatirlar.length === 0) return
    const son = gorunurSatirlar.slice(-60)
    const metin = son.map((s) => `${portlar.length > 1 ? `[${kisaAd(s.port)}] ` : ''}${s.text}`).join('\n')
    const baglam = [
      hedefPort ? `Port: ${hedefPort}${hedefBaud ? ` @ ${hedefBaud} baud` : ''}` : null,
      state.arduinoCli.selectedFqbn ? `Kart: ${state.arduinoCli.selectedFqbn}` : null
    ]
      .filter(Boolean)
      .join(' · ')
    askDretAi(
      metin,
      cevir('Seri monitördeki bu çıktıyı incele{baglam}. Bir çökme, hata, baud uyumsuzluğu veya beklenmeyen davranış varsa nedenini açıkla ve gerekirse kodu düzelt.', { baglam: baglam ? ` (${baglam})` : '' })
    )
  }

  const toplamYukseklik = gorunurSatirlar.length * SATIR_YUKSEKLIGI
  const baslangicIndex = Math.max(0, Math.floor(scrollTop / SATIR_YUKSEKLIGI) - ASIRI_RENDER)
  const bitisIndex = Math.min(
    gorunurSatirlar.length,
    Math.ceil((scrollTop + containerYuksekligi) / SATIR_YUKSEKLIGI) + ASIRI_RENDER
  )
  const gorunenDilim = gorunurSatirlar.slice(baslangicIndex, bitisIndex)

  const metinAlani = (
    <div ref={kaydirmaRef} onScroll={kaydirmaDegisti} className="min-w-0 flex-1 overflow-auto bg-inset px-3 py-2 font-mono text-[11.5px]">
      {gorunurSatirlar.length === 0 && (
        <p className="font-sans text-[12px] text-ink-muted">
          {durum.open ? t('Veri bekleniyor...') : t("Bağlanmak için üst çubuktan bir port seçip 'Bağlan'a tıklayın.")}
        </p>
      )}
      {gorunurSatirlar.length > 0 && (
        <div style={{ height: toplamYukseklik, position: 'relative' }}>
          {gorunenDilim.map((satir, i) => {
            const bootloaderMu = BOOTLOADER_DESENI.test(satir.text)
            const hataMi = hataSatiriMi(satir.text)
            return (
              <div
                key={satir.id}
                style={{
                  position: 'absolute',
                  top: (baslangicIndex + i) * SATIR_YUKSEKLIGI,
                  left: 0,
                  right: 0,
                  height: SATIR_YUKSEKLIGI,
                  lineHeight: `${SATIR_YUKSEKLIGI}px`
                }}
                className={cn(
                  'whitespace-nowrap',
                  hataMi ? 'text-status-err' : bootloaderMu ? 'text-ink-muted' : 'text-ink'
                )}
              >
                {zamanDamgasi && (
                  <span className="mr-2 tabular-nums text-ink-muted">
                    {new Date(satir.timestamp).toLocaleTimeString(dil === 'en' ? 'en-US' : 'tr-TR')}
                  </span>
                )}
                {aktifSekme === 'hepsi' && portlar.length > 1 && (
                  <span className={cn('mr-2', PORT_RENKLERI[Math.max(0, portlar.findIndex((p) => p.port === satir.port)) % PORT_RENKLERI.length])}>
                    [{kisaAd(satir.port)}]
                  </span>
                )}
                {hexModu ? hexBicimi(satir.text) : satir.text}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )

  const konumDugmeleri = (
    <div className="flex items-center gap-0.5">
      {konum === 'tam' ? (
        <KonumDugmesi ad={t('Tam ekrandan çık (Esc)')} onClick={() => onKonum('cik')}>
          <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
        </KonumDugmesi>
      ) : (
        <>
          {konum === 'alt' ? (
            <KonumDugmesi ad={t('Sağ panele taşı')} onClick={() => onKonum('sag')}>
              <PanelRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </KonumDugmesi>
          ) : (
            <KonumDugmesi ad={t('Alt panele taşı')} onClick={() => onKonum('alt')}>
              <PanelBottom className="h-3.5 w-3.5" strokeWidth={1.75} />
            </KonumDugmesi>
          )}
          <KonumDugmesi ad={t('Tam ekran')} onClick={() => onKonum('tam')}>
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          </KonumDugmesi>
        </>
      )}
      {konum !== 'alt' && <YardimDugmesi konu="seri" />}
      {onKapat && (
        <KonumDugmesi ad={t('Seri monitörü kapat')} onClick={onKapat}>
          <X className="h-3.5 w-3.5" strokeWidth={1.85} />
        </KonumDugmesi>
      )}
    </div>
  )

  return (
    <div className="flex h-full flex-col bg-surface text-[12px]">
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-hairline bg-chrome px-2.5 py-1.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className={cn(
              'h-2 w-2 shrink-0 rounded-full',
              durum.open ? 'bg-status-ok' : beklenenPort ? 'animate-pulse bg-status-warn' : 'bg-ink-muted opacity-50'
            )}
          />
          <span className="truncate text-[11.5px] font-medium text-ink-secondary">
            {durum.open
              ? portlar.length > 1
                ? t('{n} port bağlı', { n: portlar.length })
                : t('Bağlı: {port} @ {baud}', { port: hedefPort ?? '', baud: hedefBaud ?? '' })
              : durum.temporarilyClosedForUpload
                ? t('Yükleme için geçici kapatıldı...')
                : beklenenPort
                  ? t('Bağlantı koptu, {port} bekleniyor...', { port: beklenenPort })
                  : t('Bağlı değil')}
          </span>
        </span>
        {durum.open && (
          <SimgeDugmesi
            ad={t('Port ekle')}
            ipucu={t('Başka bir portu da bağla (diğer bağlantılar açık kalır)')}
            onClick={() => setPortSecimiAcik((a) => !a)}
            disabled={durum.temporarilyClosedForUpload}
            etkin={portSecimiAcik}
          >
            <Plus className="h-3.5 w-3.5" />
          </SimgeDugmesi>
        )}
        <div className="flex-1" />
        <Tus
          onClick={() =>
            durum.open
              ? void disconnectSerial(hedefPort ?? undefined)
              : beklenenPort
                ? void disconnectSerial(beklenenPort)
                : void connectSerial()
          }
          disabled={durum.temporarilyClosedForUpload}
          title={!durum.open && beklenenPort ? t('Kart yeniden takılınca port aynı hızla kendiliğinden açılır') : undefined}
          className="h-6 px-2 text-[11px]"
        >
          {!durum.open
            ? beklenenPort
              ? t('Beklemeyi durdur')
              : t('Bağlan')
            : portlar.length > 1
              ? `${kisaAd(hedefPort ?? '')} ${t('kes')}`
              : t('Bağlantıyı kes')}
        </Tus>
        {konum === 'sag' && konumDugmeleri}
        {konum === 'sag' ? <div className="h-0 basis-full" /> : <span className="mx-0.5 h-4 w-px bg-hairline" />}
        <div role="tablist" aria-label={t('Görünüm')} className="flex gap-0.5 rounded-control border border-hairline bg-inset p-0.5">
          {(konum === 'tam' ? (['metin', 'grafik', 'ikisi'] as const) : (['metin', 'grafik'] as const)).map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={etkinGorunum === g}
              onClick={() => setGorunum(g)}
              title={g === 'grafik' ? t('Gelen sayıları canlı grafik olarak çiz') : g === 'ikisi' ? t('Metin ve grafiği yan yana göster') : t('Satırları metin olarak göster')}
              className={cn(
                'rounded-[4px] px-2 py-0.5 text-[11px] font-medium transition-colors',
                etkinGorunum === g ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink-secondary'
              )}
            >
              {g === 'metin' ? t('Metin') : g === 'grafik' ? t('Grafik') : t('İkisi')}
            </button>
          ))}
        </div>
        {konum === 'sag' && <div className="flex-1" />}
          <AiDugmesi onClick={sorAiya} disabled={gorunurSatirlar.length === 0} title={t('Son seri monitör çıktısını Cloud AI ile analiz et')}>
            {t("AI'a Sor")}
          </AiDugmesi>
        <SimgeDugmesi
          ad={t('Temizle')}
          onClick={() => clearSerial(aktifSekme === 'hepsi' ? undefined : aktifSekme)}
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
        </SimgeDugmesi>
        <div ref={aktarRef} className="relative">
          <SimgeDugmesi
            ad={t('Dışa aktar')}
            ipucu={t('Görünür satırları dosyaya kaydet')}
            disabled={gorunurSatirlar.length === 0}
            onClick={() => setAktarAcik((a) => !a)}
            etkin={aktarAcik}
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
          </SimgeDugmesi>
          {aktarAcik && (
            <div className="absolute right-0 top-full z-30 mt-1.5 w-36 rounded-panel border border-strong bg-elevated p-1 shadow-popover">
              {(['txt', 'csv'] as const).map((tur) => (
                <button
                  key={tur}
                  type="button"
                  onClick={() => {
                    setAktarAcik(false)
                    disaAktar(tur)
                  }}
                  className="block w-full rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink-secondary hover:bg-hover hover:text-ink"
                >
                  {tur === 'txt' ? t('TXT indir') : t('CSV indir')}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setHexModu(!hexModu)}
          aria-pressed={hexModu}
          title={t('ASCII / HEX görünümü arasında geçiş yap')}
          className={cn(
            'flex h-6 shrink-0 items-center rounded-control border px-1.5 font-mono text-[11px] font-semibold transition-colors',
            hexModu
              ? 'secili-dugme'
              : 'border-hairline text-ink-muted hover:bg-hover hover:text-ink'
          )}
        >
          HEX
        </button>
        <select
          value={state.arduinoCli.selectedBaud}
          onChange={(e) => selectBaud(Number(e.target.value) as BaudRate)}
          aria-label={t('Baud hızı')}
          title={t('Baud hızı')}
          className="h-6 shrink-0 cursor-pointer rounded-control border border-hairline bg-surface px-1 font-mono text-[11px] tabular-nums text-ink-secondary outline-none hover:bg-hover"
        >
          {BAUD_RATES.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        <div ref={secenekRef} className="relative">
          <SimgeDugmesi
            ad={t('Görünüm seçenekleri')}
            onClick={() => setSecenekAcik((a) => !a)}
            etkin={secenekAcik}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
          </SimgeDugmesi>
          {secenekAcik && (
            <div className="absolute right-0 top-full z-30 mt-1.5 w-56 rounded-panel border border-strong bg-elevated p-1 shadow-popover">
              {(
                [
                  [t('Otomatik kaydır'), otoKaydirma, setOtoKaydirma],
                  [t('Saati göster'), zamanDamgasi, setZamanDamgasi],
                  [t('Açılış mesajlarını gizle'), bootloaderGizle, setBootloaderGizle]
                ] as const
              ).map(([ad, deger, ayarla]) => (
                <label key={ad} className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-[12px] text-ink-secondary hover:bg-hover hover:text-ink">
                  <input type="checkbox" checked={deger} onChange={(e) => ayarla(e.target.checked)} className="accent-accent" />
                  {ad}
                </label>
              ))}
            </div>
          )}
        </div>
        {konum !== 'sag' && (
          <>
            <div className="flex-1" />
            {konumDugmeleri}
          </>
        )}
      </div>

      {portSecimiAcik && durum.open && (
        <div role="group" aria-label={t('Eklenecek port')} className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-hairline bg-surface px-2.5 py-1.5">
          {eklenebilirPortlar.length === 0 ? (
            <span className="text-ink-muted">{t('Bağlanacak başka port yok. Kartı takınca burada görünür.')}</span>
          ) : (
            <>
              <span className="text-ink-muted">{t('Eklenecek port ({baud} baud):', { baud: state.arduinoCli.selectedBaud })}</span>
              {eklenebilirPortlar.map((p) => (
                <Tus
                  key={p.address}
                  onClick={() => {
                    setPortSecimiAcik(false)
                    setSekme('hepsi')
                    void connectSerial(p.address)
                  }}
                  className="h-6 text-[11px]"
                >
                  <span className="font-mono">{kisaAd(p.address)}</span>
                  <span className="text-ink-muted">{t(portAciklamasi(p))}</span>
                </Tus>
              ))}
            </>
          )}
          <button type="button" onClick={() => setPortSecimiAcik(false)} className="ml-auto text-[11px] text-ink-muted hover:text-ink">
            {t('Vazgeç')}
          </button>
        </div>
      )}

      {portlar.length > 1 && (
        <div role="tablist" aria-label={t('Seri portlar')} className="flex shrink-0 items-center gap-1 border-b border-hairline bg-surface px-2.5 py-1">
          {['hepsi', ...portlar.map((p) => p.port)].map((id) => {
            const secili = id === aktifSekme
            const sira = portlar.findIndex((p) => p.port === id)
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={secili}
                onClick={() => setSekme(id)}
                className={cn(
                  'flex h-6 items-center gap-1.5 rounded-control px-2 font-mono text-[11px] transition-colors',
                  secili ? 'secili-dugme' : 'text-ink-muted hover:bg-hover hover:text-ink'
                )}
              >
                {id !== 'hepsi' && <span className={cn('h-1.5 w-1.5 rounded-full bg-current', PORT_RENKLERI[sira % PORT_RENKLERI.length])} aria-hidden="true" />}
                {id === 'hepsi' ? t('Tümü') : `${kisaAd(id)} @ ${portlar[sira].baud}`}
              </button>
            )
          })}
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {etkinGorunum !== 'grafik' && metinAlani}
        {etkinGorunum !== 'metin' && (
          <div className={cn('min-h-0 min-w-0 flex-1', etkinGorunum === 'ikisi' && 'border-l border-hairline')}>
            <SerialPlotter satirlar={gorunurSatirlarMetin} />
          </div>
        )}
      </div>

      <CokmeSeridi satirlar={sekmeMetinleri} />

      <div className="flex shrink-0 flex-wrap items-center gap-1 border-t border-hairline bg-surface px-2 py-1">
        {makrolar.map((m) => (
          <span key={m} className="group inline-flex items-center rounded-control border border-hairline bg-elevated">
            <button
              type="button"
              disabled={!durum.open}
              onClick={() => void writeSerial(m, satirSonu, hedefPort ?? undefined)}
              title={t('Tek tıkla gönder: {cmd}', { cmd: m })}
              className="h-5 px-2 font-mono text-[11px] text-ink-secondary transition-colors hover:enabled:text-ink disabled:opacity-45"
            >
              {m}
            </button>
            <button
              type="button"
              onClick={() => makroKaydet(makrolar.filter((x) => x !== m))}
              aria-label={t('{cmd} makrosunu sil', { cmd: m })}
              className="flex h-5 w-4 items-center justify-center rounded-r-[4px] text-ink-muted opacity-50 transition-opacity hover:bg-hover hover:text-status-err group-hover:opacity-100"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </span>
        ))}
        {yeniMakroAcik ? (
          <span className="inline-flex items-center gap-1">
            <input
              autoFocus
              value={yeniMakroMetin}
              onChange={(e) => setYeniMakroMetin(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') makroEkle()
                if (e.key === 'Escape') setYeniMakroAcik(false)
              }}
              placeholder={t('Komut (ör. AT+RST)')}
              className={cn(GIRDI_SINIFI, 'h-5 w-28 px-1.5 font-mono text-[11px]')}
            />
            <button
              type="button"
              onClick={makroEkle}
              className="h-5 rounded-control bg-accent px-1.5 text-[11px] font-medium text-white"
            >
              {t('Ekle')}
            </button>
          </span>
        ) : (
          makrolar.length < 12 && (
            <button
              type="button"
              onClick={() => setYeniMakroAcik(true)}
              title={t('Yeni hızlı komut ekle')}
              aria-label={t('Yeni makro ekle')}
              className="flex h-5 w-5 items-center justify-center rounded-control border border-dashed border-hairline text-ink-muted transition-colors hover:border-strong hover:text-ink"
            >
              <Plus className="h-3 w-3" />
            </button>
          )
        )}
        <div className="flex-1" />
        <input
          value={suzgec}
          onChange={(e) => setSuzgec(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setSuzgec('')}
          placeholder={t('Süz…')}
          aria-label={t('Seri çıktıyı süz')}
          title={t('Yalnızca bu metni içeren satırları göster')}
          className={cn(GIRDI_SINIFI, 'h-5 w-20 px-1.5 font-mono text-[11px]', suzgec && 'border-accent-border')}
        />
      </div>

      <div className="flex shrink-0 items-center gap-1.5 border-t border-hairline bg-chrome p-2">
        <input
          ref={gondermeRef}
          value={mesaj}
          onChange={(e) => {
            gecmisKonumu.current = null
            setMesaj(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') gonder()
            else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              gecmisteGez(e.key === 'ArrowUp' ? -1 : 1)
            }
          }}
          disabled={!durum.open}
          placeholder={durum.open ? t('Gönderilecek veri...') : t('Bağlanmadan veri gönderilemez')}
          className={cn(GIRDI_SINIFI, 'min-w-0 flex-1 font-mono')}
        />
        <select
          value={satirSonu}
          onChange={(e) => setSatirSonu(e.target.value as LineEnding)}
          className={cn(SECICI_SINIFI, 'font-mono text-[11px]')}
        >
          <option value="none">{t('Satır sonu yok')}</option>
          <option value="nl">NL</option>
          <option value="cr">CR</option>
          <option value="nlcr">NL+CR</option>
        </select>
        <Tus tur="birincil" onClick={gonder} disabled={!durum.open}>
          <Send className="h-3 w-3" strokeWidth={2} />
          <span>{t('Gönder')}</span>
        </Tus>
      </div>
    </div>
  )
}

function KonumDugmesi({ ad, onClick, children }: { ad: string; onClick: () => void; children: ReactElement }): ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      title={ad}
      aria-label={ad}
      className="flex h-6 w-6 items-center justify-center rounded-control text-ink-muted transition-[color,background-color] duration-150 hover:bg-hover hover:text-ink"
    >
      {children}
    </button>
  )
}

function SimgeDugmesi({
  ad,
  ipucu,
  onClick,
  disabled,
  etkin,
  children
}: {
  ad: string
  ipucu?: string
  onClick: () => void
  disabled?: boolean
  etkin?: boolean
  children: ReactElement
}): ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={ipucu ?? ad}
      aria-label={ad}
      aria-expanded={etkin}
      className={cn(
        'flex h-6 w-6 shrink-0 items-center justify-center rounded-control border border-hairline text-ink-secondary transition-[color,background-color,border-color] duration-150 hover:enabled:bg-hover hover:enabled:text-ink disabled:opacity-45',
        etkin && 'secili-dugme'
      )}
    >
      {children}
    </button>
  )
}

export default SerialMonitor
