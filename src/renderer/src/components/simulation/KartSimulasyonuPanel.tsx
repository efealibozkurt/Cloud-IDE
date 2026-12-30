import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { CircuitBoard, Cpu, PackagePlus, Play, Plus, RotateCcw, Square, X } from 'lucide-react'
import {
  BILESEN_ADLARI,
  BILESEN_TANIMLARI,
  BILESEN_TURLERI,
  EN_FAZLA_BILESEN,
  MODEL_BILESEN_TURLERI,
  analogGirisleri,
  analogKanalNo,
  basitKurallariCikar,
  bilesenEklenebilirMi,
  bilesenPinUygunMu,
  bilesenVarsayilanModu,
  bilesenPinHaritasi,
  bilesenPinleri,
  bilesenRolEtiketi,
  cokPinliMi,
  desteklenenBilesenler,
  girisSeviyeleri,
  kartSimulasyonuTanimla,
  koddaKullanilanPinler,
  kuralCikislariHesapla,
  varsayilanBilesenPinleri,
  yeniBilesen,
  zamanliDeseniCikar,
  type BilesenTuru,
  type KartSimulasyonTanimı,
  type PinModu,
  type PinSinyali,
  type PinYonu,
  VARSAYILAN_PIN_MODU,
  type SimBilesen,
  type SimulasyonKartTuru
} from '@shared/kartSimulasyonu'
const PIN_OZET_ETIKETI: Record<string, string> = { adc: 'ADC', dac: 'DAC', pwm: 'PWM', i2c: 'I2C', spi: 'SPI', uart: 'UART' }

import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { useSimulasyonModelleri } from '../../state/SimulasyonModelContext'
import { usePinSorunlari } from '../../hooks/usePinSorunlari'
import { useT } from '../../i18n'
import { temelFqbn } from '@shared/boardFqbn'
import { ayniDosyaMi } from '../../utils/paths'
import { cn } from '../../utils/cn'
import KartCizimi, { type BuzzerDurumu } from './KartCizimi'
import SimulasyonModelMerkezi from './SimulasyonModelMerkezi'
import { UnoSimulator, type LcdDurumu, type UnoSimulasyonAyari } from './UnoSimulator'
import type { SimulasyonModeli } from '@shared/simulasyonModelleri'
import { desteklenmeyenOzellikler } from '@shared/simulasyonUyarilari'

const DEPO_ONEKI = 'cloud_ide_sim_bilesen_'

/** Uno çevresel birim ayarını bileşen listesinden üretir (ADC, LCD, HC-SR04, I2C) */
function cevreAyariOlustur(bilesenler: readonly SimBilesen[]): UnoSimulasyonAyari {
  const lcdler: NonNullable<UnoSimulasyonAyari['lcdler']> = []
  const hcsr04ler: NonNullable<UnoSimulasyonAyari['hcsr04ler']> = []
  const bme280ler: NonNullable<UnoSimulasyonAyari['bme280ler']> = []
  const bmp280ler: NonNullable<UnoSimulasyonAyari['bmp280ler']> = []
  const mpu6050ler: NonNullable<UnoSimulasyonAyari['mpu6050ler']> = []
  const hmc5883ler: NonNullable<UnoSimulasyonAyari['hmc5883ler']> = []
  const qmc5883ler: NonNullable<UnoSimulasyonAyari['qmc5883ler']> = []
  const gpsler: NonNullable<UnoSimulasyonAyari['gpsler']> = []
  for (const b of bilesenler) {
    const harita = bilesenPinHaritasi(b)
    const d = b.modelDegerleri ?? {}
    if (b.tur === 'lcd16x2') {
      if (harita.rs && harita.e && harita.d4 && harita.d5 && harita.d6 && harita.d7) {
        lcdler.push({ id: b.id, pinler: { ...harita } })
      }
    } else if (b.tur === 'hc-sr04' && harita.trig && harita.echo) {
      hcsr04ler.push({ id: b.id, trigPin: harita.trig, echoPin: harita.echo, mesafeCm: b.deger ?? 100 })
    } else if (b.tur === 'bme280') {
      bme280ler.push({ id: b.id, sicaklik: d.sicaklik ?? 24, nem: d.nem ?? 50, basinc: d.basinc ?? 1013 })
    } else if (b.tur === 'bmp280') {
      bmp280ler.push({ id: b.id, sicaklik: d.sicaklik ?? 24, basinc: d.basinc ?? 1013 })
    } else if (b.tur === 'mpu6050') {
      mpu6050ler.push({ id: b.id, ivmeX: d.ivmeX ?? 0, ivmeY: d.ivmeY ?? 0, ivmeZ: d.ivmeZ ?? 1 })
    } else if (b.tur === 'hmc5883l') {
      hmc5883ler.push({ id: b.id, manyetikX: d.manyetikX ?? 30, manyetikY: d.manyetikY ?? 10, manyetikZ: d.manyetikZ ?? -40 })
    } else if (b.tur === 'qmc5883l') {
      qmc5883ler.push({ id: b.id, manyetikX: d.manyetikX ?? 30, manyetikY: d.manyetikY ?? 10, manyetikZ: d.manyetikZ ?? -40 })
    } else if (b.tur === 'gps') {
      gpsler.push({ id: b.id, enlem: d.enlem ?? 41.01, boylam: d.boylam ?? 29.01, hizKmS: d.hiz ?? 0 })
    }
  }
  return { analoglar: analogGirisleri(bilesenler), lcdler, hcsr04ler, bme280ler, bmp280ler, mpu6050ler, hmc5883ler, qmc5883ler, gpsler }
}

function kayitliBilesenler(tur: SimulasyonKartTuru): SimBilesen[] {
  try {
    const ham = localStorage.getItem(`${DEPO_ONEKI}${tur}`)
    if (!ham) return []
    const dizi = JSON.parse(ham) as unknown
    if (!Array.isArray(dizi)) return []
    const gecerliTurler = new Set<string>([...BILESEN_TURLERI, ...MODEL_BILESEN_TURLERI])
    return dizi
      .filter((x): x is SimBilesen => {
        if (!x || typeof x !== 'object') return false
        const b = x as Record<string, unknown>
        return (
          typeof b.id === 'string' &&
          typeof b.tur === 'string' &&
          gecerliTurler.has(b.tur) &&
          typeof b.pin === 'string' &&
          typeof b.etiket === 'string' &&
          (!(MODEL_BILESEN_TURLERI as readonly string[]).includes(b.tur) || typeof b.modelId === 'string')
        )
      })
      .slice(0, EN_FAZLA_BILESEN)
  } catch {
    return []
  }
}

type SimDurumu = 'bosta' | 'derleniyor' | 'calisiyor' | 'hata'

interface SeriDurum {
  baud: number
  tx: number
  rx: number
}

const BOS_SERI_DURUMU: SeriDurum = { baud: 0, tx: 0, rx: 0 }

function KartSimulasyonuIcerik({ tanim, onKapat }: { tanim: KartSimulasyonTanimı; onKapat?: () => void }): ReactElement {
  const t = useT()
  const { state, saveAllTabs } = useAppState()
  const { toastGoster } = useToast()
  const { ozet } = usePinSorunlari()
  const { kuruluModeller } = useSimulasyonModelleri()

  const [bilesenler, setBilesenler] = useState<SimBilesen[]>(() => kayitliBilesenler(tanim.tur))
  const [seciliPin, setSeciliPin] = useState<string | null>(null)
  const [durum, setDurum] = useState<SimDurumu>('bosta')
  const [hata, setHata] = useState<string | null>(null)
  const [pinDurumlari, setPinDurumlari] = useState<Record<string, boolean>>({})
  const [parlakliklar, setParlakliklar] = useState<Record<string, number>>({})
  const [lcdDurumlari, setLcdDurumlari] = useState<Record<string, LcdDurumu | null>>({})
  const [servoAcilari, setServoAcilari] = useState<Record<string, number | null>>({})
  const [buzzerDurumlari, setBuzzerDurumlari] = useState<Record<string, BuzzerDurumu>>({})
  const [seriDurum, setSeriDurum] = useState<SeriDurum>(BOS_SERI_DURUMU)
  const [serialCikti, setSerialCikti] = useState('')
  const [serialGirdi, setSerialGirdi] = useState('')
  const [txAktif, setTxAktif] = useState(false)
  const [basiliIdler, setBasiliIdler] = useState<Set<string>>(() => new Set())
  const [gorselCikislar, setGorselCikislar] = useState<Record<string, boolean>>({})
  const [sabitButonlar, setSabitButonlar] = useState<{ PA0: boolean; NRST: boolean }>({ PA0: false, NRST: false })
  const [zamanliSeviyeler, setZamanliSeviyeler] = useState<Record<string, boolean>>({})
  const [resetSayaci, setResetSayaci] = useState(0)
  const [pinModlari, setPinModlari] = useState<Record<string, PinModu>>({})
  const baslatRef = useRef<() => Promise<void>>(async () => {})
  const [modelMerkeziAcik, setModelMerkeziAcik] = useState(false)

  const simRef = useRef<UnoSimulator | null>(null)
  const rafRef = useRef<number | null>(null)
  const calisiyorRef = useRef(false)
  const bilesenlerRef = useRef(bilesenler)
  const sonZamanRef = useRef(0)
  const sonCizimRef = useRef(0)
  const parlaklikRef = useRef<Record<string, number>>({})
  const txOncekiRef = useRef(0)
  const txZamanRef = useRef(-1000)
  const serialBekleyenRef = useRef('')
  const serialCiktiRef = useRef<HTMLPreElement | null>(null)
  const monteRef = useRef(true)
  const baslatmaRef = useRef(0)

  useEffect(() => {
    bilesenlerRef.current = bilesenler
  }, [bilesenler])

  useEffect(() => {
    try {
      localStorage.setItem(`${DEPO_ONEKI}${tanim.tur}`, JSON.stringify(bilesenler))
    } catch {
      // depolama yoksa yalnızca bu oturumda geçerli olur
    }
  }, [bilesenler, tanim.tur])

  useEffect(() => {
    const el = serialCiktiRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [serialCikti])

  const durdurSimulasyon = useCallback((sifirla = true): void => {
    baslatmaRef.current++
    calisiyorRef.current = false
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    simRef.current = null
    if (sifirla) {
      serialBekleyenRef.current = ''
      setDurum('bosta')
      setHata(null)
      setPinDurumlari({})
      setParlakliklar({})
      setLcdDurumlari({})
      setServoAcilari({})
      setBuzzerDurumlari({})
      setSeriDurum(BOS_SERI_DURUMU)
      setSerialCikti('')
      setTxAktif(false)
      setGorselCikislar({})
    }
  }, [])

  useEffect(() => {
    monteRef.current = true
    return () => {
      monteRef.current = false
      calisiyorRef.current = false
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      simRef.current = null
    }
  }, [])

  // Buton basılı durumları veya bileşenler değişince simülatör girişlerini güncelle
  useEffect(() => {
    const sim = simRef.current
    if (!sim || !calisiyorRef.current) return
    sim.setPinLevels(girisSeviyeleri(bilesenler, tanim.pinler, basiliIdler))
  }, [bilesenler, basiliIdler, tanim.pinler])

  // Bileşen değerleri / pin atamaları değişince ADC, LCD ve HC-SR04 ayarlarını tazele
  useEffect(() => {
    const sim = simRef.current
    if (!sim || !calisiyorRef.current) return
    if (tanim.motor !== 'avr') return
    sim.cevreAyarla(cevreAyariOlustur(bilesenler))
  }, [bilesenler, tanim.motor])

  const kaynakKod = useMemo(() => {
    const { info, workspaceSketches, activeSketchPath, tabs } = state.sketch
    const aktif = (activeSketchPath ? workspaceSketches.find((s) => ayniDosyaMi(s.folderPath, activeSketchPath)) : null) ?? info
    return aktif
      ? tabs
          .filter((t) => t.sketchFolderPath && ayniDosyaMi(t.sketchFolderPath, aktif.folderPath))
          .map((t) => t.content)
          .join('\n')
      : ''
  }, [state.sketch])

  const basitKurallar = useMemo(
    () => (tanim.motor === 'gorsel' ? basitKurallariCikar(kaynakKod, tanim) : []),
    [kaynakKod, tanim]
  )

  const zamanliDesen = useMemo(
    () => (tanim.motor === 'gorsel' ? zamanliDeseniCikar(kaynakKod, tanim) : null),
    [kaynakKod, tanim]
  )

  const desteklenmeyenler = useMemo(
    () => (tanim.motor === 'avr' ? desteklenmeyenOzellikler(kaynakKod) : []),
    [tanim.motor, kaynakKod]
  )

  const kullanilanPinler = useMemo(() => {
    const sonuc = new Set<string>()
    const numaralar = new Set(ozet.kullanimlar.map((k) => k.pin))
    for (const p of tanim.pinler) {
      if (numaralar.has(p.numara)) sonuc.add(p.id)
    }
    // Deneyap gibi kart kimliği olmadan sayıya çözülemeyen adlar için kaynak taraması
    for (const id of koddaKullanilanPinler(kaynakKod, tanim)) sonuc.add(id)
    return sonuc
  }, [ozet.kullanimlar, tanim, kaynakKod])

  // Görsel pin testi: buton bağlı pinler giriş seviyesini, diğerleri kullanıcının
  // tıklayarak açtığı çıkış seviyesini gösterir (ESP32/Deneyap için firmware çalıştırılmaz).
  const gorselSeviyeler = useMemo(() => {
    if (tanim.motor !== 'gorsel' || durum !== 'calisiyor') return null
    const giris = girisSeviyeleri(bilesenler, tanim.pinler, basiliIdler)
    // Kart üstü sabit B1 kullanıcı butonu (PA0): basılıyken giriş HIGH
    if (sabitButonlar.PA0) giris.PA0 = true
    for (const b of bilesenler) {
      if (b.tur === 'potansiyometre') giris[b.pin] = (b.deger ?? 0) >= 50
    }
    const kuralCikis = basitKurallar.length > 0 ? kuralCikislariHesapla(basitKurallar, giris) : {}
    const pinDurum: Record<string, boolean> = {}
    const parlak: Record<string, number> = {}
    for (const pin of tanim.pinler) {
      const butonlu = bilesenler.some((b) => b.tur === 'buton' && b.pin === pin.id)
      const potansiyometre = bilesenler.find((b) => b.tur === 'potansiyometre' && b.pin === pin.id)
      const servo = bilesenler.find((b) => b.tur === 'servo' && b.pin === pin.id)
      let deger: boolean
      if (pin.id in zamanliSeviyeler) deger = Boolean(zamanliSeviyeler[pin.id])
      else if (potansiyometre) deger = (potansiyometre.deger ?? 0) >= 50
      else if (servo) deger = (servo.deger ?? 0) > 0
      else if (butonlu) deger = giris[pin.id]
      else if (pin.id in kuralCikis) deger = kuralCikis[pin.id]
      else if (pin.id === 'PA0' && sabitButonlar.PA0) deger = true
      else deger = Boolean(gorselCikislar[pin.id])
      pinDurum[pin.id] = deger
      parlak[pin.id] = potansiyometre
        ? Math.max(0, Math.min(100, potansiyometre.deger ?? 0)) / 100
        : servo
          ? Math.max(0, Math.min(180, servo.deger ?? 0)) / 180
          : deger
            ? 1
            : 0
    }
    return { pinDurumlari: pinDurum, parlakliklar: parlak }
  }, [tanim.motor, tanim.pinler, durum, bilesenler, basiliIdler, gorselCikislar, basitKurallar, sabitButonlar, zamanliSeviyeler])

  // Görsel motorda delay() içeren loop() desenlerini (ör. polis flaşörü) gerçek zamanlı oynat
  useEffect(() => {
    if (tanim.motor !== 'gorsel' || durum !== 'calisiyor' || !zamanliDesen || zamanliDesen.adimlar.length === 0) {
      setZamanliSeviyeler({})
      return
    }
    let iptal = false
    let zamanlayici: ReturnType<typeof setTimeout> | null = null
    let indeks = 0
    let seviyeler: Record<string, boolean> = {}
    const adimUygula = (): void => {
      if (iptal || !zamanliDesen) return
      const adim = zamanliDesen.adimlar[indeks]
      const yeni = { ...seviyeler }
      for (const y of adim.yazimlar) yeni[y.pin] = y.seviye === 'HIGH'
      seviyeler = yeni
      setZamanliSeviyeler(yeni)
      indeks = (indeks + 1) % zamanliDesen.adimlar.length
      zamanlayici = setTimeout(adimUygula, Math.max(10, adim.gecikmeMs))
    }
    // Reset/başlatma sonrası kısa sönük dönem: resetin etkisi görünür olsun
    zamanlayici = setTimeout(adimUygula, 250)
    return () => {
      iptal = true
      if (zamanlayici) clearTimeout(zamanlayici)
      setZamanliSeviyeler({})
    }
  }, [tanim.motor, durum, zamanliDesen, resetSayaci])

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
    const baslatmaNo = ++baslatmaRef.current
    setHata(null)
    setDurum('derleniyor')
    try {
      await saveAllTabs()
      // Panel bu arada kapatıldıysa/başka başlatma yapıldıysa derlemeye devam etmeyiz
      if (!monteRef.current || baslatmaNo !== baslatmaRef.current) return
      const sonuc = await window.api.arduinoCli.compileHex(aktifSketch.folderPath, fqbn, crypto.randomUUID())
      // compileHex beklenirken panel kapatılmış olabilir; döngüyü başlatma!
      if (!monteRef.current || baslatmaNo !== baslatmaRef.current) return
      if (!sonuc.success || !sonuc.hex) {
        setHata(sonuc.error || t('Derleme başarısız oldu; simülasyon başlatılamadı.'))
        setDurum('hata')
        return
      }
      const sim = new UnoSimulator(sonuc.hex)
      simRef.current = sim
      sim.setPinLevels(girisSeviyeleri(bilesenler, tanim.pinler, basiliIdler))
      sim.cevreAyarla(cevreAyariOlustur(bilesenler))
      parlaklikRef.current = Object.fromEntries(tanim.pinler.map((p) => [p.id, 0]))
      sonZamanRef.current = 0
      sonCizimRef.current = 0
      txOncekiRef.current = 0
      txZamanRef.current = -1000
      serialBekleyenRef.current = ''
      calisiyorRef.current = true
      setPinDurumlari({})
      setParlakliklar({})
      setLcdDurumlari({})
      setServoAcilari({})
      setBuzzerDurumlari({})
      setSeriDurum(BOS_SERI_DURUMU)
      setSerialCikti('')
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

        const yeniTx = simAnlik.txAl()
        if (yeniTx) {
          serialBekleyenRef.current = (serialBekleyenRef.current + yeniTx).slice(-20000)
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

          const lcdYeni: Record<string, LcdDurumu | null> = {}
          const servoYeni: Record<string, number | null> = {}
          const buzzerYeni: Record<string, BuzzerDurumu> = {}
          for (const b of bilesenlerRef.current) {
            if (b.tur === 'lcd16x2') {
              lcdYeni[b.id] = simAnlik.lcdMetni(b.id)
            } else if (b.tur === 'servo') {
              servoYeni[b.id] = simAnlik.servoAcisi(bilesenPinHaritasi(b).ana ?? b.pin)
            } else if (b.tur === 'buzzer') {
              buzzerYeni[b.id] = simAnlik.buzzerDurumu(bilesenPinHaritasi(b).ana ?? b.pin)
            }
          }
          setLcdDurumlari(lcdYeni)
          setServoAcilari(servoYeni)
          setBuzzerDurumlari(buzzerYeni)

          const bekleyen = serialBekleyenRef.current
          if (bekleyen) {
            serialBekleyenRef.current = ''
            setSerialCikti((onceki) => (onceki + bekleyen).slice(-20000))
          }
          const yeniSeri: SeriDurum = {
            baud: simAnlik.baudHizi(),
            tx: simAnlik.txSayisi,
            rx: simAnlik.rxSayisi
          }
          setSeriDurum((onceki) =>
            onceki.baud === yeniSeri.baud && onceki.tx === yeniSeri.tx && onceki.rx === yeniSeri.rx ? onceki : yeniSeri
          )
        }
        rafRef.current = requestAnimationFrame(calistir)
      }
      rafRef.current = requestAnimationFrame(calistir)
    } catch (err) {
      if (!monteRef.current || baslatmaNo !== baslatmaRef.current) return
      setHata(err instanceof Error ? err.message : t('Simülasyon başlatılamadı.'))
      setDurum('hata')
    }
  }

  baslatRef.current = baslatSimulasyon

  const bilesenEkle = (tur: BilesenTuru): void => {
    if (!seciliPin) {
      toastGoster(t('Önce karttan bir pin seçin'), 'hata')
      return
    }
    if (!desteklenenBilesenler(tanim).includes(tur)) {
      toastGoster(t('Bu bileşen şimdilik yalnız Arduino Uno simülasyonunda kullanılabilir.'), 'hata')
      return
    }
    if (cokPinliMi(tur)) {
      if (tanim.motor !== 'avr') {
        toastGoster(t('Bu bileşen şimdilik yalnız Arduino Uno simülasyonunda kullanılabilir.'), 'hata')
        return
      }
      const varsayilan = varsayilanBilesenPinleri(tur)
      if (!varsayilan) {
        toastGoster(t('Bu bileşen için varsayılan pinler tanımlı değil.'), 'hata')
        return
      }
      const engel = bilesenEklenebilirMi(bilesenler, tur, Object.values(varsayilan)[0] ?? seciliPin)
      if (engel) {
        toastGoster(t(engel), 'hata')
        return
      }
      setBilesenler((onceki) => [
        ...onceki,
        yeniBilesen(onceki, tur, Object.values(varsayilan)[0] ?? seciliPin, varsayilan)
      ])
      toastGoster(t('Pinler otomatik atandı; "Bileşen pinleri" bölümünden değiştirebilirsin.'), 'bilgi')
      return
    }
    if ((tur === 'potansiyometre' || tur === 'ldr') && tanim.motor === 'avr' && analogKanalNo(seciliPin) === null) {
      toastGoster(t('Potansiyometre ve LDR yalnız analog pinlere (A0–A5) bağlanır.'), 'hata')
      return
    }
    if (tanim.tur === 'stm32f407') {
      const pin = tanim.pinler.find((p) => p.id === seciliPin)
      const pinHata = pin ? bilesenPinUygunMu(tur, pin, bilesenVarsayilanModu(tur)) : 'Pin bulunamadı.'
      if (pinHata) {
        toastGoster(t(pinHata), 'hata')
        return
      }
    }
    const engel = bilesenEklenebilirMi(bilesenler, tur, seciliPin)
    if (engel) {
      toastGoster(t(engel), 'hata')
      return
    }
    setBilesenler((onceki) => [...onceki, yeniBilesen(onceki, tur, seciliPin)])
    if (tanim.tur === 'stm32f407') {
      const mod = bilesenVarsayilanModu(tur)
      setPinModlari((o) => ({ ...o, [seciliPin]: mod }))
    }
  }

  const pinModuDegistir = (yon: PinYonu, sinyali: PinSinyali): void => {
    if (!seciliPin || tanim.tur !== 'stm32f407') return
    const pin = tanim.pinler.find((p) => p.id === seciliPin)
    if (!pin) return
    const oz = pin.ozellikler
    let yeniSinyal: PinSinyali = sinyali
    if (yeniSinyal === 'analog' && !(yon === 'in' ? oz.includes('adc') : oz.includes('dac'))) yeniSinyal = 'dijital'
    if (yeniSinyal === 'pwm' && (yon !== 'out' || !oz.includes('pwm'))) yeniSinyal = 'dijital'
    const yeni: PinModu = { yon, sinyali: yeniSinyal }
    for (const b of bilesenler) {
      if (b.pin !== seciliPin) continue
      const hata = bilesenPinUygunMu(b.tur, pin, yeni)
      if (hata) {
        toastGoster(t(hata), 'hata')
        return
      }
    }
    setPinModlari((o) => ({ ...o, [seciliPin]: yeni }))
  }

  const modelBileseniEkle = (model: SimulasyonModeli): void => {
    if (bilesenler.length >= EN_FAZLA_BILESEN) {
      toastGoster(t('En fazla {n} bileşen eklenebilir', { n: EN_FAZLA_BILESEN }), 'hata')
      return
    }
    const ayniModel = bilesenler.filter((b) => b.modelId === model.id).length
    const etiket = ayniModel === 0 ? model.ad : `${model.ad} ${ayniModel + 1}`
    if (model.bilesenTuru === 'analog-sensor') {
      if (!seciliPin) {
        toastGoster(t('Önce A0–A5 arasından bir analog pin seçin'), 'hata')
        return
      }
      if (analogKanalNo(seciliPin) === null) {
        toastGoster(t('Analog sensörler yalnız A0–A5 pinlerine bağlanır'), 'hata')
        return
      }
      const engel = bilesenEklenebilirMi(bilesenler, 'analog-sensor', seciliPin)
      if (engel) {
        toastGoster(t(engel), 'hata')
        return
      }
      const a = model.analog
      const yuzde = a && a.max !== a.min ? ((a.varsayilan - a.min) / (a.max - a.min)) * 100 : 50
      setBilesenler((onceki) => [
        ...onceki,
        {
          id: crypto.randomUUID(),
          tur: 'analog-sensor',
          modelId: model.id,
          pin: seciliPin,
          etiket,
          deger: Math.max(0, Math.min(100, yuzde))
        }
      ])
      return
    }
    if (model.bilesenTuru === 'dijital-sensor') {
      if (!seciliPin) {
        toastGoster(t('Önce bir dijital pin seçin'), 'hata')
        return
      }
      const engel = bilesenEklenebilirMi(bilesenler, 'dijital-sensor', seciliPin)
      if (engel) {
        toastGoster(t(engel), 'hata')
        return
      }
      setBilesenler((onceki) => [
        ...onceki,
        { id: crypto.randomUUID(), tur: 'dijital-sensor', modelId: model.id, pin: seciliPin, etiket, deger: 0 }
      ])
      return
    }
    if (model.bilesenTuru === 'gps') {
      const pinler = model.varsayilanPinler ?? { rx: 'D0', tx: 'D1' }
      const engel = bilesenEklenebilirMi(bilesenler, 'gps', pinler.rx ?? 'D0')
      if (engel) {
        toastGoster(t(engel), 'hata')
        return
      }
      const degerler: Record<string, number> = {}
      for (const alan of model.degerAlanlari ?? []) degerler[alan.anahtar] = alan.varsayilan
      setBilesenler((onceki) => [
        ...onceki,
        {
          id: crypto.randomUUID(),
          tur: 'gps',
          modelId: model.id,
          pin: pinler.rx ?? 'D0',
          pinler: { ...pinler },
          etiket,
          modelDegerleri: degerler
        }
      ])
      return
    }
    // I2C modeli (BME280, BMP280, MPU6050, HMC5883L, QMC5883L): A4 SDA / A5 SCL sabit
    if (
      (model.bilesenTuru === 'bme280' || model.bilesenTuru === 'bmp280') &&
      bilesenler.some((b) => b.tur === 'bme280' || b.tur === 'bmp280')
    ) {
      toastGoster(t('BME280 ve BMP280 aynı I2C adresini kullanır; ikisini birlikte ekleyemezsin.'), 'hata')
      return
    }
    const pinler = model.varsayilanPinler ?? { sda: 'A4', scl: 'A5' }
    const engel = bilesenEklenebilirMi(bilesenler, model.bilesenTuru, pinler.sda ?? 'A4')
    if (engel) {
      toastGoster(t(engel), 'hata')
      return
    }
    const degerler: Record<string, number> = {}
    for (const alan of model.degerAlanlari ?? []) degerler[alan.anahtar] = alan.varsayilan
    setBilesenler((onceki) => [
      ...onceki,
      {
        id: crypto.randomUUID(),
        tur: model.bilesenTuru,
        modelId: model.id,
        pin: pinler.sda ?? 'A4',
        pinler: { ...pinler },
        etiket,
        modelDegerleri: degerler
      }
    ])
  }

  const modelDegerDegistir = (id: string, anahtar: string, deger: number): void => {
    setBilesenler((onceki) =>
      onceki.map((b) =>
        b.id === id ? { ...b, modelDegerleri: { ...(b.modelDegerleri ?? {}), [anahtar]: deger } } : b
      )
    )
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

  const pinDegistir = (id: string, rol: string, yeniPin: string): void => {
    setBilesenler((onceki) =>
      onceki.map((b) => {
        if (b.id !== id) return b
        const yeniHarita = { ...bilesenPinHaritasi(b), [rol]: yeniPin }
        const ilkRol = BILESEN_TANIMLARI[b.tur].pinRolleri[0]?.rol ?? 'ana'
        return { ...b, pinler: yeniHarita, pin: yeniHarita[ilkRol] ?? b.pin }
      })
    )
  }

  const degerDegistir = (id: string, deger: number): void => {
    setBilesenler((onceki) => onceki.map((b) => (b.id === id ? { ...b, deger } : b)))
  }

  const butonBasla = (id: string): void => {
    const mandalli = bilesenler.find((b) => b.id === id)?.davranis === 'mandalli'
    setBasiliIdler((onceki) => {
      const yeni = new Set(onceki)
      if (mandalli) {
        // Mandallı buton: her basışta aç/kapa (basılı kaldıkça tekrar tetiklenmez)
        if (yeni.has(id)) yeni.delete(id)
        else yeni.add(id)
        return yeni
      }
      if (onceki.has(id)) return onceki
      yeni.add(id)
      return yeni
    })
  }

  const butonBirak = (id: string): void => {
    if (bilesenler.find((b) => b.id === id)?.davranis === 'mandalli') return
    setBasiliIdler((onceki) => {
      if (!onceki.has(id)) return onceki
      const yeni = new Set(onceki)
      yeni.delete(id)
      return yeni
    })
  }

  // Canlı kart Reset düğmesi: simülasyondaki zamanlı deseni/pinleri de sıfırla ve gerekirse başlat
  useEffect(() => {
    const dinle = (): void => {
      setResetSayaci((x) => x + 1)
      setGorselCikislar({})
      setPinDurumlari({})
      setBasiliIdler(new Set())
      if (tanim.motor === 'gorsel' && durum !== 'calisiyor') void baslatRef.current()
    }
    window.addEventListener('cloudide:kart-reset', dinle)
    return () => window.removeEventListener('cloudide:kart-reset', dinle)
  }, [tanim.motor, durum])

  const sabitButonBasla = (ad: string): void => {
    setSabitButonlar((o) => ({ ...o, [ad]: true }))
    if (ad === 'PA0') setGorselCikislar((o) => ({ ...o, PA0: true }))
    if (ad === 'NRST') {
      // Reset: çıkışları ve basılı bileşen butonlarını sıfırla; canlı kartı da resetle
      setGorselCikislar({})
      setPinDurumlari({})
      setBasiliIdler(new Set())
      setResetSayaci((x) => x + 1)
      if (tanim.tur === 'stm32f407') void window.api.arduinoCli.resetTarget().catch(() => {})
      if (tanim.motor === 'gorsel' && durum !== 'calisiyor') void baslatRef.current()
    }
  }

  const sabitButonBirak = (ad: string): void => {
    setSabitButonlar((o) => ({ ...o, [ad]: false }))
    if (ad === 'PA0') {
      setGorselCikislar((o) => {
        if (!o.PA0) return o
        const yeni = { ...o }
        delete yeni.PA0
        return yeni
      })
    }
  }

  const butonDavranisDegistir = (id: string): void => {
    setBasiliIdler((onceki) => {
      if (!onceki.has(id)) return onceki
      const yeni = new Set(onceki)
      yeni.delete(id)
      return yeni
    })
    setBilesenler((onceki) =>
      onceki.map((b) =>
        b.id === id && b.tur === 'buton' ? { ...b, davranis: b.davranis === 'mandalli' ? 'anlik' : 'mandalli' } : b
      )
    )
  }

  const gerilimDegistir = (id: string): void => {
    setBilesenler((onceki) =>
      onceki.map((b) => (b.id === id && b.tur === 'buton' ? { ...b, gerilim: b.gerilim === 'vcc' ? 'gnd' : 'vcc' } : b))
    )
  }

  const serialGonder = (): void => {
    const sim = simRef.current
    if (!sim || !calisiyorRef.current || serialGirdi.length === 0) return
    sim.serialGonder(`${serialGirdi}\n`)
    setSerialGirdi('')
  }

  const serialTemizle = (): void => {
    serialBekleyenRef.current = ''
    setSerialCikti('')
  }

  const pinSec = (id: string): void => {
    setSeciliPin(id)
    if (durum === 'calisiyor' && tanim.motor === 'gorsel') {
      const butonlu = bilesenler.some((b) => b.tur === 'buton' && b.pin === id)
      const kuralKontrollu = basitKurallar.some(
        (k) =>
          k.evetYazimlar.some((y) => y.pin === id) ||
          k.hayirYazimlar.some((y) => y.pin === id) ||
          k.girisPin === id
      )
      if (!butonlu && !kuralKontrollu) {
        setGorselCikislar((onceki) => ({ ...onceki, [id]: !onceki[id] }))
      }
    }
  }

  const calisiyor = durum === 'calisiyor'
  const derleniyor = durum === 'derleniyor'
  const gosterilenPinDurumlari = gorselSeviyeler?.pinDurumlari ?? pinDurumlari
  const gosterilenParlakliklar = gorselSeviyeler?.parlakliklar ?? parlakliklar
  const desteklenen = desteklenenBilesenler(tanim)
  const cokPinliBilesenler = bilesenler.filter(
    (b) => cokPinliMi(b.tur) && !(MODEL_BILESEN_TURLERI as readonly string[]).includes(b.tur)
  )
  const seriPinCakismasi =
    tanim.motor === 'avr' && bilesenler.some((b) => bilesenPinleri(b).some((p) => p === 'D0' || p === 'D1'))
  const seriEtiket =
    seriDurum.baud > 0 ? `${seriDurum.baud} baud` : calisiyor ? t('Serial.begin bekleniyor') : t('durduruldu')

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
        {tanim.tur === 'stm32f407' && seciliPin && (() => {
          const pin = tanim.pinler.find((p) => p.id === seciliPin)
          if (!pin) return null
          const mod = pinModlari[seciliPin] ?? VARSAYILAN_PIN_MODU
          const adcVar = pin.ozellikler.includes('adc')
          const dacVar = pin.ozellikler.includes('dac')
          const pwmVar = pin.ozellikler.includes('pwm')
          const analogVar = mod.yon === 'in' ? adcVar : dacVar
          const dugmeSinifi = (aktif: boolean): string =>
            cn(
              'h-5 rounded border px-1.5 text-[10px] transition-colors',
              aktif
                ? 'border-accent-border bg-accent-soft text-accent-text'
                : 'border-hairline bg-elevated text-ink-secondary hover:border-strong',
              'disabled:cursor-not-allowed disabled:opacity-40'
            )
          return (
            <span className="inline-flex flex-wrap items-center gap-1" title={pin.not}>
              {pin.ozellikler
                .filter((o) => o in PIN_OZET_ETIKETI)
                .map((o) => (
                  <span
                    key={o}
                    className="rounded border border-hairline bg-inset px-1 font-mono text-[9px] font-semibold uppercase text-ink-muted"
                  >
                    {PIN_OZET_ETIKETI[o]}
                  </span>
                ))}
              <span className="mx-0.5 h-4 w-px bg-hairline" aria-hidden="true" />
              <button
                type="button"
                onClick={() => pinModuDegistir('in', mod.sinyali)}
                className={dugmeSinifi(mod.yon === 'in')}
                title={t('Giriş (IN)')}
              >
                {t('Giriş')}
              </button>
              <button
                type="button"
                onClick={() => pinModuDegistir('out', mod.sinyali)}
                className={dugmeSinifi(mod.yon === 'out')}
                title={t('Çıkış (OUT)')}
              >
                {t('Çıkış')}
              </button>
              <button
                type="button"
                onClick={() => pinModuDegistir(mod.yon, 'dijital')}
                className={dugmeSinifi(mod.sinyali === 'dijital')}
              >
                {t('Dijital')}
              </button>
              <button
                type="button"
                disabled={!analogVar}
                onClick={() => pinModuDegistir(mod.yon, 'analog')}
                className={dugmeSinifi(mod.sinyali === 'analog')}
                title={mod.yon === 'in' ? t('Analog giriş (ADC)') : t('Analog çıkış (DAC)')}
              >
                {mod.yon === 'in' ? t('Analog (ADC)') : t('Analog (DAC)')}
              </button>
              <button
                type="button"
                disabled={mod.yon !== 'out' || !pwmVar}
                onClick={() => pinModuDegistir(mod.yon, 'pwm')}
                className={dugmeSinifi(mod.sinyali === 'pwm')}
                title={t('PWM çıkışı')}
              >
                PWM
              </button>
            </span>
          )
        })()}
        {desteklenen.map((tur) => {
          const pinNesnesi = tanim.tur === 'stm32f407' && seciliPin ? tanim.pinler.find((p) => p.id === seciliPin) : undefined
          const pinEngel = pinNesnesi ? bilesenPinUygunMu(tur, pinNesnesi, bilesenVarsayilanModu(tur)) : null
          return (
          <button
            key={tur}
            type="button"
            onClick={() => bilesenEkle(tur)}
            disabled={!seciliPin || bilesenler.length >= EN_FAZLA_BILESEN || Boolean(pinEngel)}
            title={
              !seciliPin
                ? t('Önce karttan bir pin seçin')
                : pinEngel
                  ? t(pinEngel)
                  : cokPinliMi(tur)
                    ? `${t(BILESEN_ADLARI[tur])} — ${t('pinler otomatik atanır')}`
                    : t(`${BILESEN_ADLARI[tur]} ekle`)
            }
            className="flex h-6 items-center gap-1 rounded-control border border-hairline bg-elevated px-2 text-[10.5px] font-medium text-ink-secondary hover:border-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-3 w-3" />
            {t(BILESEN_ADLARI[tur])}
          </button>
          )
        })}
        {tanim.motor === 'avr' &&
          kuruluModeller.map((model) => {
            const pinGerekli = model.bilesenTuru === 'analog-sensor' || model.bilesenTuru === 'dijital-sensor'
            const pinYok = pinGerekli && !seciliPin
            return (
              <button
                key={model.id}
                type="button"
                onClick={() => modelBileseniEkle(model)}
                disabled={bilesenler.length >= EN_FAZLA_BILESEN || pinYok}
                title={
                  bilesenler.length >= EN_FAZLA_BILESEN
                    ? t('En fazla {n} bileşen eklenebilir', { n: EN_FAZLA_BILESEN })
                    : pinYok
                      ? t('Önce karttan bir pin seçin')
                      : `${model.ad} ${t('ekle')}`
                }
                className="flex h-6 items-center gap-1 rounded-control border border-accent-border bg-accent-soft px-2 text-[10.5px] font-medium text-accent-text hover:border-accent disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Cpu className="h-3 w-3" />
                {model.ad}
              </button>
            )
          })}
        {tanim.motor === 'avr' && (
          <button
            type="button"
            onClick={() => setModelMerkeziAcik(true)}
            title={t('Simülatör modellerini indir / yönet')}
            className="flex h-6 items-center gap-1 rounded-control border border-accent-border bg-accent-soft px-2 text-[10.5px] font-medium text-accent-text hover:border-accent"
          >
            <PackagePlus className="h-3 w-3" />
            {t('Model Ekle')}
          </button>
        )}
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
        {desteklenmeyenler.length > 0 && (
          <div role="status" className="mb-2 rounded-control border border-status-warn/40 bg-status-warn-soft px-2.5 py-1.5 text-[11px] leading-relaxed text-ink">
            <p className="font-semibold text-status-warn">
              {t('Bu sketch simülasyonda desteklenmeyen özellik kullanıyor: {liste}', { liste: desteklenmeyenler.join(', ') })}
            </p>
            <p className="mt-0.5 text-ink-muted">
              {t('Bu bölümler çalışmayabilir veya simülasyon donabilir. EEPROM, Wire/I2C, analogRead, Serial, Servo, LiquidCrystal, tone ve pulseIn desteklenir.')}
            </p>
          </div>
        )}

        {cokPinliBilesenler.length > 0 && (
          <div className="mb-2 rounded-control border border-hairline bg-inset px-2.5 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">{t('Bileşen pinleri')}</div>
            {cokPinliBilesenler.map((b) => {
              const harita = bilesenPinHaritasi(b)
              return (
                <div key={b.id} className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="min-w-[74px] text-[10px] font-semibold text-ink-secondary">{b.etiket}</span>
                  {BILESEN_TANIMLARI[b.tur].pinRolleri.map((rol) => (
                    <label key={rol.rol} className="flex items-center gap-1 text-[9.5px] text-ink-muted">
                      <span>{t(bilesenRolEtiketi(b.tur, rol.rol))}</span>
                      <select
                        aria-label={`${b.etiket} ${bilesenRolEtiketi(b.tur, rol.rol)} pini`}
                        value={harita[rol.rol] ?? ''}
                        onChange={(e) => pinDegistir(b.id, rol.rol, e.target.value)}
                        className="rounded border border-hairline bg-elevated px-1 py-0.5 font-mono text-[10px] text-ink"
                      >
                        {tanim.pinler.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.id}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              )
            })}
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
          lcdDurumlari={lcdDurumlari}
          servoAcilari={servoAcilari}
          buzzerDurumlari={buzzerDurumlari}
          txAktif={tanim.motor === 'gorsel' ? false : txAktif}
          calisiyor={calisiyor}
          onPinSec={pinSec}
          onButonBasla={butonBasla}
          onButonBirak={butonBirak}
          onBilesenSil={bilesenSil}
          onGerilimDegistir={gerilimDegistir}
          onDavranisDegistir={butonDavranisDegistir}
          onDegerDegistir={degerDegistir}
          onModelDegerDegistir={modelDegerDegistir}
          pinModlari={pinModlari}
          sabitButonlar={sabitButonlar}
          onSabitButonBasla={sabitButonBasla}
          onSabitButonBirak={sabitButonBirak}
        />

        <div className="mt-2 rounded-control border border-hairline bg-inset px-2.5 py-2 text-[10.5px] leading-relaxed text-ink-muted">
          {tanim.motor === 'gorsel' ? (
            <>
              <p>
                {calisiyor
                  ? t('Görsel pin testi açık: pini tıklayarak çıkış seviyesini HIGH/LOW yap; buton GND ise boşta yüksek, basınca düşüktür.')
                  : t('Başlat: görsel pin testini açar. Bu kart için firmware emülasyonu yoktur; pin ve bileşen davranışı elle test edilir.')}
              </p>
              {tanim.tur === 'stm32f407' && (
                <>
                  <p className="mt-1 text-ink-secondary">
                    {t('STM32F407: STM32F407VGT6, Cortex-M4F, 168 MHz, 1 MB Flash, 192 KB SRAM; 82 GPIO, 3×12-bit ADC, 3× I2C, 6× SPI, 4 UART, 2× CAN, USB OTG, SWD.')}
                  </p>
                  <p className="mt-1">{t('STM32F407 görsel test bileşenleri: LED, buton, röle ve buzzer.')}</p>
                  <p className="mt-1 text-ink-muted">
                    {t('Kart üstü sabit LED’ler: LD3 PD12 (yeşil) · LD4 PD13 (turuncu) · LD5 PD14 (kırmızı) · LD6 PD15 (mavi) — pin HIGH olunca yanar.')}
                  </p>
                  <p className="mt-1 text-ink-muted">
                    {t('Kart üstü sabit butonlar: B1 kullanıcı butonu → PA0 (basılıyken HIGH) · B2 → NRST (reset).')}
                  </p>
                </>
              )}
              {tanim.tur === 'mega' && (
                <>
                  <p className="mt-1 text-ink-secondary">
                    {t('Arduino Mega 2560: ATmega2560, 16 MHz, 256 KB Flash, 8 KB SRAM, 4 KB EEPROM; 54 dijital, 16 analog, 4 UART, I2C (D20/D21), SPI (D50–D53), 15 PWM (D2–D13, D44–D46).')}
                  </p>
                  <p className="mt-1">{t('Mega 2560 görsel test bileşenleri: LED, buton, röle ve buzzer.')}</p>
                </>
              )}
              {basitKurallar.length > 0 && (
                <p className="mt-1 text-accent-text">
                  {t('Koddaki basit digitalRead/digitalWrite kuralları uygulanıyor')} ({basitKurallar.length})
                </p>
              )}
              <p className="mt-1 opacity-80">
                {t('Kod çalıştırılmaz. Kodda kullanılan pinler turuncu çerçeveli; UART/I2C/SPI veri yolu pinleri simülasyonda nabız gibi yanıp söner.')}
              </p>
            </>
          ) : (
            <>
              <p>
                {calisiyor
                  ? t('Simülasyon çalışıyor. Butonu basılı tutarak girişi değiştir; LED, röle, buzzer, servo ve LCD koda göre canlanır. Kod değiştiyse Durdur → Başlat yap.')
                  : t('Başlat: kodu derler, ATmega328P üzerinde gerçek AVR simülasyonuyla çalıştırır (avr8js).')}
              </p>
              <p className="mt-1">
                {t('Bileşenler: LED, buton, röle, buzzer, potansiyometre, LDR, servo, RGB LED, HC-SR04 ve LCD 16×2.')}
              </p>
              <p className="mt-1">
                {t('Ek sensörler için “Model Ekle” ile model indirebilir veya kütüphane kurarken modeli de kurabilirsin.')}
              </p>
            </>
          )}
          <p className="mt-1">
            {t('Buton varsayılanı GND (INPUT_PULLUP); kart üzerindeki GND ↔ VCC düğmesiyle değiştirilebilir. Turuncu çerçeveli pinler kodda kullanılıyor demektir.')}
          </p>
          {seriPinCakismasi && (
            <p className="mt-1 text-amber-300">
              {t('D0/D1 pinleri USB seri portuyla paylaşılır; gerçek kartta yükleme sırasında bu pinlerdeki bağlantıları sökün.')}
            </p>
          )}
          <p className="mt-1 opacity-80">
            {tanim.motor === 'gorsel'
              ? tanim.tur === 'mega'
                ? t('Sınır: Mega 2560 için firmware emülasyonu yoktur; pinler, LED, buton, röle ve buzzer görsel test edilir; koddaki basit digitalRead/digitalWrite kuralları uygulanır. Diğer çevre birimleri için gerçek kart kullanılmalıdır.')
                : tanim.tur === 'stm32f407'
                  ? t('Sınır: STM32F407 için firmware emülasyonu yoktur; pinler, LED, buton, röle ve buzzer görsel test edilir; koddaki basit digitalRead/digitalWrite kuralları uygulanır. Programlama ST-Link ile Derle/Yükle üzerinden yapılır.')
                : t('Sınır: firmware çalıştırılmaz; pin, buton, LED ve röle görsel olarak test edilir. Gerçek kod davranışı için Wokwi/gerçek kart kullanılmalıdır.')
              : t('Sınır: dijital/analog pinler, Serial, EEPROM, Wire (I2C), Servo, LiquidCrystal, tone/buzzer, pulseIn/HC-SR04, PWM ve indirilebilir I2C/GPS modelleri desteklenir. SPI, SoftwareSerial, OLED/LoRa/SD/NeoPixel, DHT/OneWire ve Wi-Fi yoktur; desteklenmeyen bir şey kullanılırsa panel uyarı gösterir.')}
          </p>
        </div>
      </div>

      {tanim.motor === 'avr' && (
        <div className="shrink-0 border-t border-hairline bg-inset px-2.5 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold text-ink-secondary">{t('Seri Monitör (simülasyon)')}</span>
            <span className="font-mono text-[9.5px] text-ink-muted">
              {seriEtiket} · TX {seriDurum.tx} · RX {seriDurum.rx}
            </span>
          </div>
          <pre
            ref={serialCiktiRef}
            aria-label={t('Seri çıktı')}
            className="mt-1.5 h-24 overflow-auto whitespace-pre-wrap break-words rounded border border-hairline bg-[#0b1220] px-2 py-1.5 font-mono text-[10.5px] leading-relaxed text-emerald-200"
          >
            {serialCikti ? (
              serialCikti
            ) : (
              <span className="text-slate-500">
                {t('Seri çıktı burada görünür. Başlat’a basınca Arduino’nun Serial yazıları buraya gelir.')}
              </span>
            )}
          </pre>
          <div className="mt-1.5 flex items-center gap-1.5">
            <input
              type="text"
              value={serialGirdi}
              onChange={(e) => setSerialGirdi(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  serialGonder()
                }
              }}
              disabled={!calisiyor}
              placeholder={calisiyor ? t('Arduino’ya metin gönder…') : t('Önce simülasyonu başlat')}
              aria-label={t('Seri porta gönderilecek metin')}
              className="h-7 min-w-0 flex-1 rounded-control border border-hairline bg-elevated px-2 font-mono text-[10.5px] text-ink placeholder:text-ink-muted disabled:opacity-50"
            />
            <button
              type="button"
              onClick={serialGonder}
              disabled={!calisiyor || serialGirdi.length === 0}
              className="h-7 shrink-0 rounded-control border border-strong bg-elevated px-2 text-[10.5px] font-medium text-ink hover:bg-hover disabled:opacity-45"
            >
              {t('Gönder')}
            </button>
            <button
              type="button"
              onClick={serialTemizle}
              disabled={!serialCikti}
              className="h-7 shrink-0 rounded-control border border-hairline px-2 text-[10.5px] text-ink-muted hover:bg-hover disabled:opacity-45"
            >
              {t('Temizle')}
            </button>
          </div>
          <p className="mt-1 text-[9.5px] leading-relaxed text-ink-muted">
            {t('Gönderilen metnin sonuna otomatik satır sonu eklenir. Baud hızı koddaki Serial.begin değerinden gelir.')}
          </p>
        </div>
      )}
      {modelMerkeziAcik && <SimulasyonModelMerkezi onKapat={() => setModelMerkeziAcik(false)} />}
    </div>
  )
}

/** Sağ panelde seçili kart destekleniyorsa etkileşimli kart simülasyonunu gösterir */
function KartSimulasyonuPanel({ onKapat }: { onKapat?: () => void }): ReactElement | null {
  const { state } = useAppState()
  const fqbn = state.arduinoCli.selectedFqbn
  const pnum = fqbn ? (state.settings?.boardOptions?.[temelFqbn(fqbn)]?.pnum ?? null) : null
  const tanim = useMemo(() => kartSimulasyonuTanimla(fqbn, pnum), [fqbn, pnum])
  if (!tanim) return null
  return <KartSimulasyonuIcerik key={tanim.tur} tanim={tanim} onKapat={onKapat} />
}

export default KartSimulasyonuPanel
