import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import { Loader2, Usb } from 'lucide-react'
import { temelFqbn } from '@shared/boardFqbn'
import { usbCipiBul } from '@shared/usbCipleri'
import { portTuru } from '@shared/portTanima'
import { hedefAnahtari, portuCoz } from '@shared/sketchHedefi'
import { stlinkMi, usbCihaziAnahtari, usbCihaziGorunenAd, type UsbCihazi } from '@shared/usbCihazlari'
import { stlinkHedefMetni, type StlinkHedefSonucu } from '@shared/stlinkHedefi'
import { stm32ProfilChipId, type Stm32Profil } from '@shared/stm32'
import { useToast } from '../../state/ToastContext'
import { useAppState } from '../../state/AppStateContext'
import { Tus } from './Tus'
import { useT } from '../../i18n'

interface Oneri {
  port: string
  kart?: { name: string; fqbn: string }
  cip?: { ad: string; aciklama: string }
}

const KART_TANI_EVENT = 'cloudide:kart-tani'

async function cipOnerisi(port: string): Promise<Oneri | null> {
  try {
    const liste = await window.api.serial.listPorts()
    const bilgi = liste.find((x) => x.path === port)
    const cip = usbCipiBul(bilgi?.vendorId, bilgi?.productId)
    return cip ? { port, cip } : null
  } catch {
    return null
  }
}

function Yerlestir(metin: string, degerler: Record<string, string>): ReactElement {
  const parcalar = metin.split(/(\{\w+\})/)
  return (
    <>
      {parcalar.map((p, i) => {
        const m = /^\{(\w+)\}$/.exec(p)
        return m && m[1] in degerler ? (
          <span key={i} className="font-semibold text-ink">
            {degerler[m[1]]}
          </span>
        ) : (
          <span key={i}>{p}</span>
        )
      })}
    </>
  )
}

/**
 * Yeni bir USB kart takıldığında üstte çıkan öneri şeridi.
 * "Kartı tanı" düğmesine basılınca AVR bootloader imzası da okunur (ör. CH340 klon Mega 2560).
 * İmza okumak kartı yeniden başlattığı için yalnız kullanıcı isteyince yapılır.
 */
function KartTanimaBandi(): ReactElement | null {
  const t = useT()
  const { toastGoster } = useToast()
  const { state, selectFqbn, selectPort, setBoardOption } = useAppState()
  const { ports, selectedFqbn, selectedPort } = state.arduinoCli
  const [oneri, setOneri] = useState<Oneri | null>(null)
  const [taniyor, setTaniyor] = useState(false)
  const [usbBulgu, setUsbBulgu] = useState<UsbCihazi | null>(null)
  const [stlinkSonuc, setStlinkSonuc] = useState<StlinkHedefSonucu | null>(null)
  const oncekiPortlar = useRef<Set<string> | null>(null)
  const reddedilen = useRef<Set<string>>(new Set())
  const kapatilanUsb = useRef<Set<string>>(new Set())
  const otomatikUsbRef = useRef<string | null>(null)

  useEffect(() => {
    const simdiki = new Set(ports.map((p) => p.address))
    const onceki = oncekiPortlar.current
    oncekiPortlar.current = simdiki

    // Açık bir sketch'e ait olduğu bilinen kart için ne kendiliğinden seçim yapılır ne öneri çıkar
    const hedefler = state.settings?.sketchTargets ?? {}
    const { activeSketchPath, workspaceSketches } = state.sketch
    const aktifHedef = activeSketchPath ? hedefler[hedefAnahtari(activeSketchPath)] : undefined
    const sahipli = new Set(workspaceSketches.map((s) => portuCoz(hedefler[hedefAnahtari(s.folderPath)], ports)))

    const kartPortlari = ports.filter((p) => portTuru(p) === 'kart')
    const gelen = kartPortlari.find((p) => !onceki?.has(p.address) && !sahipli.has(p.address))
    // Sketch'in kendi portu varsa, o kart takılı değilken de başka karta geçilmez
    // Seçili port (ör. kullanıcının seçtiği ST-Link) port listesinde hâlâ duruyorsa otomatik seçim onu ezmez
    if (gelen && !aktifHedef?.port && !ports.some((p) => p.address === selectedPort)) {
      selectPort(gelen.address, false)
      toastGoster(t('Kartınız {port} portunda bulundu ve seçildi.', { port: gelen.address }), 'bilgi')
    }

    const yeni = kartPortlari.filter(
      (p) =>
        p.protocol === 'serial' &&
        (onceki ? !onceki.has(p.address) : !selectedFqbn) &&
        !reddedilen.current.has(p.address) &&
        !sahipli.has(p.address)
    )
    if (yeni.length === 0) {
      setOneri((o) => (o && !simdiki.has(o.port) ? null : o))
      return
    }
    const p = yeni[0]
    const eslesen = p.matchingBoards.find((b) => b.fqbn)

    if (eslesen) {
      if (selectedFqbn && p.matchingBoards.some((b) => b.fqbn && temelFqbn(b.fqbn) === temelFqbn(selectedFqbn))) return
      setOneri({ port: p.address, kart: { name: eslesen.name, fqbn: eslesen.fqbn as string } })
      return
    }

    void cipOnerisi(p.address).then((o) => {
      if (o) setOneri(o)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ports])

  const usbTara = useCallback(async (): Promise<UsbCihazi | null> => {
    try {
      const cihazlar = await window.api.serial.listUsbDevices()
      const taninanlar = cihazlar.filter((c) => c.tanim !== null)
      const mevcutAnahtarlar = new Set(taninanlar.map(usbCihaziAnahtari))
      // Cihaz USB'den çıktıysa otomatik seçim ve "Kapat" hatırasını sıfırla;
      // aynı cihaz yeniden takılınca tekrar otomatik algılanır/seçilir.
      for (const anahtar of [...kapatilanUsb.current]) {
        if (!mevcutAnahtarlar.has(anahtar)) kapatilanUsb.current.delete(anahtar)
      }
      if (otomatikUsbRef.current && !mevcutAnahtarlar.has(otomatikUsbRef.current)) {
        otomatikUsbRef.current = null
      }
      return taninanlar.find((c) => !kapatilanUsb.current.has(usbCihaziAnahtari(c))) ?? null
    } catch {
      return null
    }
  }, [])

  const tani = useCallback(
    async (port: string): Promise<void> => {
      setTaniyor(true)
      try {
        const sonuc = await window.api.arduinoCli.probeBoard(port).catch(() => null)
        if (sonuc) {
          const ayni =
            Boolean(selectedFqbn) && temelFqbn(selectedFqbn as string) === temelFqbn(sonuc.fqbn) && selectedPort === port
          if (ayni) toastGoster(t('Kart: {ad} (zaten seçili)', { ad: sonuc.ad }), 'bilgi')
          else setOneri({ port, kart: { name: sonuc.ad, fqbn: sonuc.fqbn } })
          setUsbBulgu(null)
          return
        }
        const o = await cipOnerisi(port)
        if (o?.cip) {
          setOneri(o)
          toastGoster(t('Kart bootloader imzasına cevap vermedi. USB çipi: {cip}', { cip: o.cip.ad }), 'bilgi')
        } else {
          const usb = await usbTara()
          if (usb) {
            kapatilanUsb.current.delete(usbCihaziAnahtari(usb))
            setUsbBulgu(usb)
            toastGoster(t('Seri porttaki kart tanınamadı; USB’de {ad} bulundu.', { ad: usbCihaziGorunenAd(usb) }), 'bilgi')
          } else {
            toastGoster(t('Seri porttaki kart tanınamadı (bootloader yanıt vermedi).'), 'hata')
          }
        }
      } finally {
        setTaniyor(false)
      }
    },
    [selectedFqbn, selectedPort, toastGoster, t, usbTara]
  )

  // ST-Link bulunduğunda hedef MCU'yu SWD üzerinden sorgula (st-info --probe).
  // usbBulgu her "Kartı tanı"da yeni referansla geldiği için hedef de yeniden okunur.
  useEffect(() => {
    if (!usbBulgu || !stlinkMi(usbBulgu)) {
      setStlinkSonuc(null)
      return
    }
    let iptal = false
    setStlinkSonuc(null)
    window.api.serial
      .stlinkHedef()
      .then((sonuc) => {
        if (!iptal) setStlinkSonuc(sonuc)
      })
      .catch(() => {
        if (!iptal) setStlinkSonuc({ durum: 'yanit-yok' })
      })
    return () => {
      iptal = true
    }
  }, [usbBulgu])

  // Seri port oluşturmayan USB programlayıcı/debugger'ları (ör. ST-Link V2) düzenli yokla.
  // Bu cihazlar takıldığında port listesi değişmediği için ayrıca USB taranması gerekir.
  useEffect(() => {
    let iptal = false
    const tara = async (): Promise<void> => {
      const bulgu = await usbTara()
      if (iptal) return
      setUsbBulgu((onceki) => {
        const yeniAnahtar = bulgu ? usbCihaziAnahtari(bulgu) : null
        const eskiAnahtar = onceki ? usbCihaziAnahtari(onceki) : null
        return yeniAnahtar === eskiAnahtar ? onceki : bulgu
      })
    }
    void tara()
    const zaman = setInterval(() => {
      // Pencere arka planda/minimize iken boşuna donanım taramayalım; görünür olunca hemen tarar
      if (!document.hidden) void tara()
    }, 3000)
    const gorunurluk = (): void => {
      if (!document.hidden) void tara()
    }
    document.addEventListener('visibilitychange', gorunurluk)
    window.addEventListener('focus', gorunurluk)
    return () => {
      iptal = true
      clearInterval(zaman)
      document.removeEventListener('visibilitychange', gorunurluk)
      window.removeEventListener('focus', gorunurluk)
    }
  }, [usbTara])

  useEffect(() => {
    const dinle = (): void => {
      // Elle "Kartı tanı" daha önce kapatılmış USB bulgularını da yeniden gösterir
      kapatilanUsb.current.clear()
      const seriKartlar = ports.filter((p) => p.protocol === 'serial' && portTuru(p) === 'kart')
      const hedef = seriKartlar.find((p) => p.address === selectedPort) ?? seriKartlar[0]
      if (!hedef) {
        void (async () => {
          const usb = await usbTara()
          if (usb) {
            kapatilanUsb.current.delete(usbCihaziAnahtari(usb))
            setUsbBulgu(usb)
            toastGoster(t('Seri port yok; USB’de {ad} bulundu.', { ad: usbCihaziGorunenAd(usb) }), 'bilgi')
          } else {
            toastGoster(t('Takılı USB seri kart bulunamadı.'), 'hata')
          }
        })()
        return
      }
      setUsbBulgu(null)
      reddedilen.current.delete(hedef.address)
      void tani(hedef.address)
    }
    window.addEventListener(KART_TANI_EVENT, dinle)
    return () => window.removeEventListener(KART_TANI_EVENT, dinle)
  }, [ports, selectedPort, tani, toastGoster, t, usbTara])

  useEffect(() => {
    if (!oneri) return
    const z = setTimeout(() => setOneri(null), 25_000)
    return () => clearTimeout(z)
  }, [oneri])

  const stm32KartiniUygula = useCallback(
    (bulgu: UsbCihazi, otomatik: boolean, profil: Stm32Profil): void => {
      void setBoardOption(profil.fqbn, 'pnum', profil.pnum)
      selectFqbn(profil.fqbn, !otomatik)
      // Port listesi henüz taranmamış olabilir; ST-Link adresi USB bulgusundan doğrudan türetilir
      const stlinkAdres =
        stlinkMi(bulgu) ? `stlink:${bulgu.yol}` : ports.find((p) => p.protocol === 'stlink')?.address
      if (stlinkAdres) selectPort(stlinkAdres, !otomatik)
      kapatilanUsb.current.add(usbCihaziAnahtari(bulgu))
      setUsbBulgu(null)
      toastGoster(
        otomatik
          ? t('ST-Link bulundu: {kart} seçildi.', { kart: profil.kisaAd })
          : t('{kart} kartı seçildi (ST-Link).', { kart: profil.kisaAd }),
        'bilgi'
      )
    },
    [ports, selectFqbn, selectPort, setBoardOption, t, toastGoster]
  )

  useEffect(() => {
    const anahtar = usbBulgu ? usbCihaziAnahtari(usbBulgu) : null
    if (!anahtar || !usbBulgu || !stlinkMi(usbBulgu)) return
    const profil = stlinkSonuc?.durum === 'hedef' ? stm32ProfilChipId(stlinkSonuc.hedef.chipId) : null
    if (!profil) return
    if (otomatikUsbRef.current === anahtar) return
    const aktifHedef =
      state.sketch.activeSketchPath && state.settings?.sketchTargets
        ? state.settings.sketchTargets[hedefAnahtari(state.sketch.activeSketchPath)]
        : undefined
    if (aktifHedef?.port || aktifHedef?.fqbn) return
    otomatikUsbRef.current = anahtar
    stm32KartiniUygula(usbBulgu, true, profil)
  }, [usbBulgu, stlinkSonuc, state.sketch.activeSketchPath, state.settings?.sketchTargets, stm32KartiniUygula])

  if (!oneri && !taniyor && !usbBulgu) return null

  const kapat = (): void => {
    if (oneri) reddedilen.current.add(oneri.port)
    setOneri(null)
  }

  const usbKapat = (): void => {
    if (usbBulgu) kapatilanUsb.current.add(usbCihaziAnahtari(usbBulgu))
    setUsbBulgu(null)
  }

  const hedefProfil = stlinkSonuc?.durum === 'hedef' ? stm32ProfilChipId(stlinkSonuc.hedef.chipId) : null

  const stm32KartiniKullan = (): void => {
    if (usbBulgu && hedefProfil) stm32KartiniUygula(usbBulgu, false, hedefProfil)
  }

  // ST-Link + STM32F407 (SWD IDCODE 0x413) algılanınca kartı ve simülasyonu otomatik hazırla.
  // Açılışta takılıysa ilk USB taramasında, sonradan takılırsa cihaz görünür görünmez çalışır.
  // Kullanıcının açık bir sketch hedefi varsa ona dokunulmaz; elle "STM32F407 olarak kullan" kalır.


  if (taniyor && !oneri) {
    return (
      <div role="status" className="flex shrink-0 items-center gap-3 border-b border-accent-border bg-accent-soft px-3.5 py-1.5 text-[12px] text-ink-secondary">
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent-text" aria-hidden="true" />
        {t('Kart taranıyor…')}
      </div>
    )
  }
  if (!oneri) {
    if (!usbBulgu) return null
    const usbYol = usbBulgu.bus !== null ? `${usbBulgu.yol} (bus ${usbBulgu.bus})` : usbBulgu.yol
    return (
      <div role="status" className="flex shrink-0 items-center gap-3 border-b border-accent-border bg-accent-soft px-3.5 py-1.5 text-[12px]">
        <Usb className="h-3.5 w-3.5 shrink-0 text-accent-text" aria-hidden="true" />
        <div className="min-w-0 flex-1 text-ink-secondary">
          <div>
            {Yerlestir(t('USB {yol} yolunda {ad} bulundu.'), { yol: usbYol, ad: usbCihaziGorunenAd(usbBulgu) })}{' '}
            <span className="text-ink-muted">
              {t('Seri port oluşturmaz; programlayıcı/hata ayıklayıcı olarak bağlıdır.')}
            </span>
          </div>
          {stlinkMi(usbBulgu) && (
            <div className="mt-0.5 text-ink-muted">
              {stlinkSonuc === null
                ? t('Hedef MCU sorgulanıyor…')
                : stlinkSonuc.durum === 'hedef'
                  ? t('Hedef: {bilgi}', { bilgi: stlinkHedefMetni(stlinkSonuc.hedef) })
                  : stlinkSonuc.durum === 'arac-yok'
                    ? t('Hedef MCU için stlink aracı (st-info) kurulu değil.')
                    : t('Hedef MCU yanıt vermiyor (SWD hattı veya bağlantı yok).')}
            </div>
          )}
        </div>
        {stlinkMi(usbBulgu) && hedefProfil && (
          <Tus tur="birincil" onClick={stm32KartiniKullan}>
            {t('{kart} olarak kullan', { kart: hedefProfil.kisaAd })}
          </Tus>
        )}
        <Tus tur="hayalet" onClick={usbKapat}>
          {t('Kapat')}
        </Tus>
      </div>
    )
  }

  return (
    <div role="status" className="flex shrink-0 items-center gap-3 border-b border-accent-border bg-accent-soft px-3.5 py-1.5 text-[12px]">
      <Usb className="h-3.5 w-3.5 shrink-0 text-accent-text" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-ink-secondary">
        {oneri.kart ? (
          <>
            {Yerlestir(t('{port} portunda {kart} bulundu.'), { port: oneri.port, kart: oneri.kart.name })}
            {selectedFqbn && temelFqbn(selectedFqbn) !== temelFqbn(oneri.kart.fqbn) && ` ${t('Seçili kart farklı.')}`}
          </>
        ) : (
          <>
            {Yerlestir(t('{port} portuna {cip} olan bir kart bağlandı.'), { port: oneri.port, cip: oneri.cip?.ad ?? '' })}{' '}
            <span className="text-ink-muted">{oneri.cip?.aciklama}</span>
          </>
        )}
      </div>
      {oneri.kart && (
        <Tus
          tur="birincil"
          onClick={() => {
            selectFqbn(oneri.kart!.fqbn)
            selectPort(oneri.port)
            setOneri(null)
          }}
        >
          {t('Bu kartı kullan')}
        </Tus>
      )}
      <Tus tur="hayalet" onClick={kapat}>
        {t('Kapat')}
      </Tus>
    </div>
  )
}

export default KartTanimaBandi
