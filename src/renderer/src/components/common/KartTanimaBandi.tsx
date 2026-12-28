import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import { Loader2, Usb } from 'lucide-react'
import { temelFqbn } from '@shared/boardFqbn'
import { usbCipiBul } from '@shared/usbCipleri'
import { portTuru } from '@shared/portTanima'
import { hedefAnahtari, portuCoz } from '@shared/sketchHedefi'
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
  const { state, selectFqbn, selectPort } = useAppState()
  const { ports, selectedFqbn, selectedPort } = state.arduinoCli
  const [oneri, setOneri] = useState<Oneri | null>(null)
  const [taniyor, setTaniyor] = useState(false)
  const oncekiPortlar = useRef<Set<string> | null>(null)
  const reddedilen = useRef<Set<string>>(new Set())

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
    if (gelen && !aktifHedef?.port && !kartPortlari.some((p) => p.address === selectedPort)) {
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
          return
        }
        const o = await cipOnerisi(port)
        if (o?.cip) {
          setOneri(o)
          toastGoster(t('Kart bootloader imzasına cevap vermedi. USB çipi: {cip}', { cip: o.cip.ad }), 'bilgi')
        } else {
          toastGoster(t('Seri porttaki kart tanınamadı (bootloader yanıt vermedi).'), 'hata')
        }
      } finally {
        setTaniyor(false)
      }
    },
    [selectedFqbn, selectedPort, toastGoster, t]
  )

  useEffect(() => {
    const dinle = (): void => {
      const seriKartlar = ports.filter((p) => p.protocol === 'serial' && portTuru(p) === 'kart')
      const hedef = seriKartlar.find((p) => p.address === selectedPort) ?? seriKartlar[0]
      if (!hedef) {
        toastGoster(t('Takılı USB seri kart bulunamadı.'), 'hata')
        return
      }
      reddedilen.current.delete(hedef.address)
      void tani(hedef.address)
    }
    window.addEventListener(KART_TANI_EVENT, dinle)
    return () => window.removeEventListener(KART_TANI_EVENT, dinle)
  }, [ports, selectedPort, tani, toastGoster, t])

  useEffect(() => {
    if (!oneri) return
    const z = setTimeout(() => setOneri(null), 25_000)
    return () => clearTimeout(z)
  }, [oneri])

  if (!oneri) {
    return taniyor ? (
      <div role="status" className="flex shrink-0 items-center gap-3 border-b border-accent-border bg-accent-soft px-3.5 py-1.5 text-[12px] text-ink-secondary">
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent-text" aria-hidden="true" />
        {t('Kart taranıyor…')}
      </div>
    ) : null
  }

  const kapat = (): void => {
    reddedilen.current.add(oneri.port)
    setOneri(null)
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
