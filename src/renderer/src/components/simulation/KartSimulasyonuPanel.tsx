import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { CircuitBoard, Play, Plus, RotateCcw, Square, X } from 'lucide-react'
import {
  BILESEN_ADLARI,
  BILESEN_TURLERI,
  EN_FAZLA_BILESEN,
  bilesenEklenebilirMi,
  girisSeviyeleri,
  kartSimulasyonuTanimla,
  koddaKullanilanPinler,
  yeniBilesen,
  type BilesenTuru,
  type KartSimulasyonTanimı,
  type SimBilesen,
  type SimulasyonKartTuru
} from '@shared/kartSimulasyonu'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { usePinSorunlari } from '../../hooks/usePinSorunlari'
import { useT } from '../../i18n'
import { ayniDosyaMi } from '../../utils/paths'
import { cn } from '../../utils/cn'
import KartCizimi from './KartCizimi'
import { UnoSimulator } from './UnoSimulator'

const DEPO_ONEKI = 'cloud_ide_sim_bilesen_'

function kayitliBilesenler(tur: SimulasyonKartTuru): SimBilesen[] {
  try {
    const ham = localStorage.getItem(`${DEPO_ONEKI}${tur}`)
    if (!ham) return []
    const dizi = JSON.parse(ham) as unknown
    if (!Array.isArray(dizi)) return []
    const gecerliTurler = new Set<string>(BILESEN_TURLERI)
    return dizi
      .filter((x): x is SimBilesen => {
        if (!x || typeof x !== 'object') return false
        const b = x as Record<string, unknown>
        return (
          typeof b.id === 'string' &&
          typeof b.tur === 'string' &&
          gecerliTurler.has(b.tur) &&
          typeof b.pin === 'string' &&
          typeof b.etiket === 'string'
        )
      })
      .slice(0, EN_FAZLA_BILESEN)
  } catch {
    return []
  }
}

type SimDurumu = 'bosta' | 'derleniyor' | 'calisiyor' | 'hata'

function KartSimulasyonuIcerik({ tanim, onKapat }: { tanim: KartSimulasyonTanimı; onKapat?: () => void }): ReactElement {
  const t = useT()
  const { state, saveAllTabs } = useAppState()
  const { toastGoster } = useToast()
  const { ozet } = usePinSorunlari()

  const [bilesenler, setBilesenler] = useState<SimBilesen[]>(() => kayitliBilesenler(tanim.tur))
  const [seciliPin, setSeciliPin] = useState<string | null>(null)
  const [durum, setDurum] = useState<SimDurumu>('bosta')
  const [hata, setHata] = useState<string | null>(null)
  const [pinDurumlari, setPinDurumlari] = useState<Record<string, boolean>>({})
  const [parlakliklar, setParlakliklar] = useState<Record<string, number>>({})
  const [txAktif, setTxAktif] = useState(false)
  const [basiliIdler, setBasiliIdler] = useState<Set<string>>(() => new Set())
  const [gorselCikislar, setGorselCikislar] = useState<Record<string, boolean>>({})

  const simRef = useRef<UnoSimulator | null>(null)
  const rafRef = useRef<number | null>(null)
  const calisiyorRef = useRef(false)
  const sonZamanRef = useRef(0)
  const sonCizimRef = useRef(0)
  const parlaklikRef = useRef<Record<string, number>>({})
  const txOncekiRef = useRef(0)
  const txZamanRef = useRef(-1000)

  useEffect(() => {
    try {
      localStorage.setItem(`${DEPO_ONEKI}${tanim.tur}`, JSON.stringify(bilesenler))
    } catch {
      // depolama yoksa yalnızca bu oturumda geçerli olur
    }
  }, [bilesenler, tanim.tur])

  const durdurSimulasyon = useCallback((sifirla = true): void => {
    calisiyorRef.current = false
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    simRef.current = null
    if (sifirla) {
      setDurum('bosta')
      setHata(null)
      setPinDurumlari({})
      setParlakliklar({})
      setTxAktif(false)
      setGorselCikislar({})
    }
  }, [])

  useEffect(() => {
    return () => {
      calisiyorRef.current = false
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      simRef.current = null
    }
  }, [])

  // Buton basılı durumları veya bileşenler değişince simülatör girişlerini güncelle
  useEffect(() => {
    if (simRef.current && calisiyorRef.current) {
      simRef.current.setPinLevels(girisSeviyeleri(bilesenler, tanim.pinler, basiliIdler))
    }
  }, [bilesenler, basiliIdler, tanim.pinler])

  const kullanilanPinler = useMemo(() => {
    const sonuc = new Set<string>()
    const numaralar = new Set(ozet.kullanimlar.map((k) => k.pin))
    for (const p of tanim.pinler) {
      if (numaralar.has(p.numara)) sonuc.add(p.id)
    }
    // Deneyap gibi kart kimliği olmadan sayıya çözülemeyen adlar için kaynak taraması
    const { info, workspaceSketches, activeSketchPath, tabs } = state.sketch
    const aktif = (activeSketchPath ? workspaceSketches.find((s) => ayniDosyaMi(s.folderPath, activeSketchPath)) : null) ?? info
    const kod = aktif
      ? tabs
          .filter((t) => t.sketchFolderPath && ayniDosyaMi(t.sketchFolderPath, aktif.folderPath))
          .map((t) => t.content)
          .join('\n')
      : ''
    for (const id of koddaKullanilanPinler(kod, tanim)) sonuc.add(id)
    return sonuc
  }, [ozet.kullanimlar, tanim, state.sketch])

  // Görsel pin testi: buton bağlı pinler giriş seviyesini, diğerleri kullanıcının
  // tıklayarak açtığı çıkış seviyesini gösterir (ESP32/Deneyap için firmware çalıştırılmaz).
  const gorselSeviyeler = useMemo(() => {
    if (tanim.motor !== 'gorsel' || durum !== 'calisiyor') return null
    const giris = girisSeviyeleri(bilesenler, tanim.pinler, basiliIdler)
    const pinDurum: Record<string, boolean> = {}
    const parlak: Record<string, number> = {}
    for (const pin of tanim.pinler) {
      const butonlu = bilesenler.some((b) => b.tur === 'buton' && b.pin === pin.id)
      const deger = butonlu ? giris[pin.id] : Boolean(gorselCikislar[pin.id])
      pinDurum[pin.id] = deger
      parlak[pin.id] = deger ? 1 : 0
    }
    return { pinDurumlari: pinDurum, parlakliklar: parlak }
  }, [tanim.motor, tanim.pinler, durum, bilesenler, basiliIdler, gorselCikislar])

  const aktifSketch = useMemo(() => {
    const { info, workspaceSketches, activeSketchPath } = state.sketch
    return (activeSketchPath ? workspaceSketches.find((s) => ayniDosyaMi(s.folderPath, activeSketchPath)) : null) ?? info
  }, [state.sketch])

  const baslatSimulasyon = async (): Promise<void> => {
    if (durum === 'derleniyor' || durum === 'calisiyor') return
    if (tanim.motor === 'gorsel') {
      durdurSimulasyon(false)
      setHata(null)
      setPinDurumlari({})
      setParlakliklar({})
      setTxAktif(false)
      setGorselCikislar({})
      setDurum('calisiyor')
      return
    }
    const fqbn = state.arduinoCli.selectedFqbn
    if (!aktifSketch) {
      setHata(t('Önce bir sketch açın.'))
      setDurum('hata')
      return
    }
    if (!fqbn) {
      setHata(t('Önce bir kart seçin.'))
      setDurum('hata')
      return
    }
    durdurSimulasyon(false)
    setHata(null)
    setDurum('derleniyor')
    try {
      await saveAllTabs()
      const sonuc = await window.api.arduinoCli.compileHex(aktifSketch.folderPath, fqbn, crypto.randomUUID())
      if (!sonuc.success || !sonuc.hex) {
        setHata(sonuc.error || t('Derleme başarısız oldu; simülasyon başlatılamadı.'))
        setDurum('hata')
        return
      }
      const sim = new UnoSimulator(sonuc.hex)
      simRef.current = sim
      sim.setPinLevels(girisSeviyeleri(bilesenler, tanim.pinler, basiliIdler))
      parlaklikRef.current = Object.fromEntries(tanim.pinler.map((p) => [p.id, 0]))
      sonZamanRef.current = 0
      sonCizimRef.current = 0
      txOncekiRef.current = 0
      txZamanRef.current = -1000
      calisiyorRef.current = true
      setPinDurumlari({})
      setParlakliklar({})
      setTxAktif(false)
      setDurum('calisiyor')

      const calistir = (zaman: number): void => {
        if (!calisiyorRef.current || !simRef.current) return
        const simAnlik = simRef.current
        const gecen = sonZamanRef.current === 0 ? 16 : Math.min(50, Math.max(0, zaman - sonZamanRef.current))
        sonZamanRef.current = zaman
        let kalanCevrim = Math.round(gecen * 16000) // 16 MHz
        const bas = performance.now()
        while (kalanCevrim > 0) {
          const parca = Math.min(8000, kalanCevrim)
          try {
            simAnlik.runFor(parca)
          } catch (err) {
            calisiyorRef.current = false
            setDurum('hata')
            setHata(err instanceof Error ? err.message : t('Simülasyon çalışırken hata oluştu.'))
            return
          }
          kalanCevrim -= parca
          if (performance.now() - bas > 12) break
        }
        const yeniParlak: Record<string, number> = { ...parlaklikRef.current }
        const yuksekler: Record<string, boolean> = {}
        for (const pin of tanim.pinler) {
          const pd = simAnlik.pinDurumu(pin.id)
          yuksekler[pin.id] = pd.yuksek
          const eski = yeniParlak[pin.id] ?? 0
          yeniParlak[pin.id] = eski * 0.75 + (pd.yuksek ? 1 : 0) * 0.25
        }
        parlaklikRef.current = yeniParlak
        if (simAnlik.txSayisi !== txOncekiRef.current) {
          txOncekiRef.current = simAnlik.txSayisi
          txZamanRef.current = zaman
        }
        if (zaman - sonCizimRef.current >= 40) {
          sonCizimRef.current = zaman
          setPinDurumlari(yuksekler)
          setParlakliklar(yeniParlak)
          setTxAktif(zaman - txZamanRef.current < 90)
        }
        rafRef.current = requestAnimationFrame(calistir)
      }
      rafRef.current = requestAnimationFrame(calistir)
    } catch (err) {
      setHata(err instanceof Error ? err.message : t('Simülasyon başlatılamadı.'))
      setDurum('hata')
    }
  }

  const bilesenEkle = (tur: BilesenTuru): void => {
    if (!seciliPin) {
      toastGoster(t('Önce karttan bir pin seçin'), 'hata')
      return
    }
    const engel = bilesenEklenebilirMi(bilesenler, tur, seciliPin)
    if (engel) {
      toastGoster(t(engel), 'hata')
      return
    }
    setBilesenler((onceki) => [...onceki, yeniBilesen(onceki, tur, seciliPin)])
  }

  const bilesenSil = (id: string): void => {
    setBasiliIdler((onceki) => {
      if (!onceki.has(id)) return onceki
      const yeni = new Set(onceki)
      yeni.delete(id)
      return yeni
    })
    setBilesenler((onceki) => onceki.filter((b) => b.id !== id))
  }

  const butonBasla = (id: string): void => {
    setBasiliIdler((onceki) => {
      if (onceki.has(id)) return onceki
      const yeni = new Set(onceki)
      yeni.add(id)
      return yeni
    })
  }

  const butonBirak = (id: string): void => {
    setBasiliIdler((onceki) => {
      if (!onceki.has(id)) return onceki
      const yeni = new Set(onceki)
      yeni.delete(id)
      return yeni
    })
  }

  const gerilimDegistir = (id: string): void => {
    setBilesenler((onceki) =>
      onceki.map((b) => (b.id === id && b.tur === 'buton' ? { ...b, gerilim: b.gerilim === 'vcc' ? 'gnd' : 'vcc' } : b))
    )
  }

  const pinSec = (id: string): void => {
    setSeciliPin(id)
    if (durum === 'calisiyor' && tanim.motor === 'gorsel') {
      const butonlu = bilesenler.some((b) => b.tur === 'buton' && b.pin === id)
      if (!butonlu) {
        setGorselCikislar((onceki) => ({ ...onceki, [id]: !onceki[id] }))
      }
    }
  }

  const calisiyor = durum === 'calisiyor'
  const derleniyor = durum === 'derleniyor'
  const gosterilenPinDurumlari = gorselSeviyeler?.pinDurumlari ?? pinDurumlari
  const gosterilenParlakliklar = gorselSeviyeler?.parlakliklar ?? parlakliklar

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-hairline px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <CircuitBoard className="h-4 w-4 shrink-0 text-accent-text" />
          <div className="min-w-0">
            <div className="truncate text-[12.5px] font-semibold text-ink">{t('Kart Simülasyonu')}</div>
            <div className="truncate text-[10.5px] text-ink-muted">{tanim.ad}</div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {calisiyor ? (
            <button
              type="button"
              onClick={() => durdurSimulasyon()}
              className="flex h-7 items-center gap-1 rounded-control border border-strong bg-elevated px-2 text-[11px] font-medium text-ink hover:bg-hover"
              title={t('Simülasyonu durdur')}
            >
              <Square className="h-3 w-3" />
              {t('Durdur')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void baslatSimulasyon()}
              disabled={derleniyor}
              className={cn(
                'flex h-7 items-center gap-1 rounded-control border border-accent-border bg-accent-soft px-2 text-[11px] font-medium text-accent-text hover:bg-accent/20 disabled:opacity-60',
                derleniyor && 'cursor-wait'
              )}
              title={t('Kodu derle ve simülasyonu başlat')}
            >
              {derleniyor ? <RotateCcw className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
              {derleniyor ? t('Derleniyor…') : t('Başlat')}
            </button>
          )}
          {onKapat && (
            <button
              type="button"
              onClick={onKapat}
              aria-label={t('Kart panelini kapat')}
              title={t('Kart panelini kapat')}
              className="flex h-7 w-7 items-center justify-center rounded-control text-ink-muted hover:bg-hover hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-hairline px-3 py-2">
        <span className="text-[10.5px] text-ink-muted">
          {t('Pin')}:{' '}
          <span className={cn('font-mono font-semibold', seciliPin ? 'text-accent-text' : 'text-ink-muted')}>
            {seciliPin ?? t('seçilmedi')}
          </span>
        </span>
        {BILESEN_TURLERI.map((tur) => (
          <button
            key={tur}
            type="button"
            onClick={() => bilesenEkle(tur)}
            disabled={!seciliPin || bilesenler.length >= EN_FAZLA_BILESEN}
            title={seciliPin ? t(`${BILESEN_ADLARI[tur]} ekle`) : t('Önce karttan bir pin seçin')}
            className="flex h-6 items-center gap-1 rounded-control border border-hairline bg-elevated px-2 text-[10.5px] font-medium text-ink-secondary hover:border-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-3 w-3" />
            {t(BILESEN_ADLARI[tur])}
          </button>
        ))}
        {bilesenler.length > 0 && (
          <span className="ml-auto text-[10px] text-ink-muted">
            {bilesenler.length}/{EN_FAZLA_BILESEN}
          </span>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-2">
        {hata && (
          <div role="alert" className="mb-2 rounded-control border border-status-err/40 bg-status-err-soft px-2.5 py-1.5 text-[11px] leading-relaxed text-ink">
            <span className="font-semibold text-status-err">{t('Simülasyon hatası')}: </span>
            {hata}
          </div>
        )}
        <KartCizimi
          tanim={tanim}
          bilesenler={bilesenler}
          seciliPin={seciliPin}
          kullanilanPinler={kullanilanPinler}
          pinDurumlari={gosterilenPinDurumlari}
          parlakliklar={gosterilenParlakliklar}
          basiliIdler={basiliIdler}
          txAktif={tanim.motor === 'gorsel' ? false : txAktif}
          calisiyor={calisiyor}
          onPinSec={pinSec}
          onButonBasla={butonBasla}
          onButonBirak={butonBirak}
          onBilesenSil={bilesenSil}
          onGerilimDegistir={gerilimDegistir}
        />
        <div className="mt-2 rounded-control border border-hairline bg-inset px-2.5 py-2 text-[10.5px] leading-relaxed text-ink-muted">
          {tanim.motor === 'gorsel' ? (
            <>
              <p>
                {calisiyor
                  ? t('Görsel pin testi açık: pini tıklayarak çıkış seviyesini HIGH/LOW yap; buton GND ise boşta yüksek, basınca düşüktür.')
                  : t('Başlat: görsel pin testini açar. Bu kart için firmware emülasyonu yoktur; pin ve bileşen davranışı elle test edilir.')}
              </p>
              <p className="mt-1 opacity-80">
                {t('Kod çalıştırılmaz. Kodda kullanılan pinler turuncu çerçeveli; UART/I2C/SPI veri yolu pinleri simülasyonda nabız gibi yanıp söner.')}
              </p>
            </>
          ) : (
            <p>
              {calisiyor
                ? t('Simülasyon çalışıyor. Butonu basılı tutarak girişi değiştir; LED ve röle çıkışları koda göre yanar. Kod değiştiyse Durdur → Başlat yap.')
                : t('Başlat: kodu derler, ATmega328P üzerinde gerçek AVR simülasyonuyla çalıştırır (avr8js).')}
            </p>
          )}
          <p className="mt-1">
            {t('Buton varsayılanı GND (INPUT_PULLUP); kart üzerindeki GND ↔ VCC düğmesiyle değiştirilebilir. Turuncu çerçeveli pinler kodda kullanılıyor demektir.')}
          </p>
          <p className="mt-1 opacity-80">
            {tanim.motor === 'gorsel'
              ? t('Sınır: firmware çalıştırılmaz; pin, buton, LED ve röle görsel olarak test edilir. Gerçek kod davranışı için Wokwi/gerçek kart kullanılmalıdır.')
              : t('Sınır: dijital pinler, LED, buton, röle ve Seri TX göstergesi. analogRead, I2C/SPI ekran-sensör modelleri henüz yok; PWM LED parlaklığı yaklaşıktır.')}
          </p>
        </div>
      </div>
    </div>
  )
}

/** Sağ panelde seçili kart destekleniyorsa etkileşimli kart simülasyonunu gösterir */
function KartSimulasyonuPanel({ onKapat }: { onKapat?: () => void }): ReactElement | null {
  const { state } = useAppState()
  const fqbn = state.arduinoCli.selectedFqbn
  const tanim = useMemo(() => kartSimulasyonuTanimla(fqbn), [fqbn])
  if (!tanim) return null
  return <KartSimulasyonuIcerik key={tanim.tur} tanim={tanim} onKapat={onKapat} />
}

export default KartSimulasyonuPanel
