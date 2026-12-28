import { useEffect, useRef, useState, type ReactElement } from 'react'
import { Usb } from 'lucide-react'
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

/** Yeni bir USB kart takıldığında üstte çıkan öneri şeridi. */
function KartTanimaBandi(): ReactElement | null {
  const t = useT()
  const { toastGoster } = useToast()
  const { state, selectFqbn, selectPort } = useAppState()
  const { ports, selectedFqbn, selectedPort } = state.arduinoCli
  const [oneri, setOneri] = useState<Oneri | null>(null)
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

    void window.api.serial
      .listPorts()
      .then((liste) => {
        const bilgi = liste.find((x) => x.path === p.address)
        const cip = usbCipiBul(bilgi?.vendorId, bilgi?.productId)
        if (cip) setOneri({ port: p.address, cip })
      })
      .catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ports])

  useEffect(() => {
    if (!oneri) return
    const z = setTimeout(() => setOneri(null), 25_000)
    return () => clearTimeout(z)
  }, [oneri])

  if (!oneri) return null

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
            {selectedFqbn && ` ${t('Seçili kart farklı.')}`}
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
