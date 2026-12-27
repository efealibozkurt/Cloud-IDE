import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import { Loader2, Usb } from 'lucide-react'
import { temelFqbn } from '@shared/boardFqbn'
import { usbCipiBul } from '@shared/usbCipleri'
import { portTuru } from '@shared/portTanima'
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
 * Yeni bir USB kart takıldığında (ya da "Kartı tanı" düğmesine basıldığında) çıkan öneri şeridi.
 * Bilinen USB kimliği yoksa AVR bootloader imzası okunur; ör. CH340 klon Mega 2560
 * ATmega2560 imzasıyla tanınıp "Bu kartı kullan" önerisiyle gelir.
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
  const denenen = useRef<Set<string>>(new Set())
  const seciliFqbnRef = useRef(selectedFqbn)
  const seciliPortRef = useRef(selectedPort)
  seciliFqbnRef.current = selectedFqbn
  seciliPortRef.current = selectedPort

  const chipOnerisi = useCallback(async (port: string): Promise<Oneri | null> => {
    try {
      const liste = await window.api.serial.listPorts()
      const bilgi = liste.find((x) => x.path === port)
      const cip = usbCipiBul(bilgi?.vendorId, bilgi?.productId)
      return cip ? { port, cip } : null
    } catch {
      return null
    }
  }, [])

  const tani = useCallback(
    async (port: string, secenek?: { zorla?: boolean; sessiz?: boolean }): Promise<void> => {
      const zorla = secenek?.zorla === true
      const sessiz = secenek?.sessiz === true
      if (!zorla && denenen.current.has(port)) return
      denenen.current.add(port)
      const seriAcik = await window.api.serial.isOpen().catch(() => false)
      if (seriAcik) {
        if (zorla) toastGoster(t('Seri monitör açıkken kart tanınamaz; önce bağlantıyı kesin.'), 'hata')
        return
      }
      if (!sessiz) setTaniyor(true)
      try {
        const sonuc = await window.api.arduinoCli.probeBoard(port).catch(() => null)
        if (sonuc) {
          const ayni =
            Boolean(seciliFqbnRef.current) &&
            temelFqbn(seciliFqbnRef.current as string) === temelFqbn(sonuc.fqbn) &&
            seciliPortRef.current === port
          if (!ayni) setOneri({ port, kart: { name: sonuc.ad, fqbn: sonuc.fqbn } })
          else if (zorla) toastGoster(t('Kart: {ad} (zaten seçili)', { ad: sonuc.ad }), 'bilgi')
          return
        }
        if (sessiz) return
        const cip = await chipOnerisi(port)
        if (cip) {
          setOneri(cip)
          if (zorla && cip.cip) {
            toastGoster(t('Kart bootloader imzasına cevap vermedi. USB çipi: {cip}', { cip: cip.cip.ad }), 'bilgi')
          }
        } else if (zorla) {
          toastGoster(t('Seri porttaki kart tanınamadı (bootloader yanıt vermedi).'), 'hata')
        }
      } finally {
        if (!sessiz) setTaniyor(false)
      }
    },
    [chipOnerisi, toastGoster, t]
  )

  useEffect(() => {
    const simdiki = new Set(ports.map((p) => p.address))
    const ilk = oncekiPortlar.current === null
    const onceki = oncekiPortlar.current
    oncekiPortlar.current = simdiki

    const kartPortlari = ports.filter((p) => portTuru(p) === 'kart')
    const gelen = kartPortlari.find((p) => !onceki?.has(p.address))
    if (gelen && !kartPortlari.some((p) => p.address === selectedPort)) {
      selectPort(gelen.address)
      toastGoster(t('Kartınız {port} portunda bulundu ve seçildi.', { port: gelen.address }), 'bilgi')
    }

    const adaylar = kartPortlari.filter((p) => p.protocol === 'serial' && !reddedilen.current.has(p.address))

    // USB kimliğiyle tanınan kartlar (orijinal Arduino vb.)
    for (const p of adaylar) {
      const eslesen = p.matchingBoards.find((b) => b.fqbn)
      if (!eslesen) continue
      const yeniMi = ilk ? !selectedFqbn : !onceki?.has(p.address)
      if (!yeniMi) continue
      if (selectedFqbn && p.matchingBoards.some((b) => b.fqbn && temelFqbn(b.fqbn) === temelFqbn(selectedFqbn))) continue
      setOneri({ port: p.address, kart: { name: eslesen.name, fqbn: eslesen.fqbn as string } })
    }

    // Bilinmeyen USB-seri köprüleri (ör. CH340): bootloader imzasıyla tanı
    for (const p of adaylar) {
      if (p.matchingBoards.some((b) => b.fqbn)) continue
      const yeniMi = !ilk && !onceki?.has(p.address)
      if (yeniMi) {
        void tani(p.address, { sessiz: false })
      } else if (ilk && !denenen.current.has(p.address)) {
        // Açılışta zaten takılı olan portu sessizce yokla; yalnız seçili karttan farklı bir kart bulunursa şerit çıkar
        void tani(p.address, { sessiz: true })
      }
    }
  }, [ports, selectedFqbn, selectedPort, selectPort, tani, toastGoster, t])

  useEffect(() => {
    const dinle = (): void => {
      const seriKartlar = ports.filter((p) => p.protocol === 'serial' && portTuru(p) === 'kart')
      const hedef = seriKartlar.find((p) => p.address === selectedPort) ?? seriKartlar[0]
      if (!hedef) {
        toastGoster(t('Takılı USB seri kart bulunamadı.'), 'hata')
        return
      }
      reddedilen.current.delete(hedef.address)
      denenen.current.delete(hedef.address)
      void tani(hedef.address, { zorla: true })
    }
    window.addEventListener(KART_TANI_EVENT, dinle)
    return () => window.removeEventListener(KART_TANI_EVENT, dinle)
  }, [ports, selectedPort, tani, toastGoster, t])

  useEffect(() => {
    if (!oneri) return
    const z = setTimeout(() => setOneri(null), 25_000)
    return () => clearTimeout(z)
  }, [oneri])

  if (!oneri && !taniyor) return null

  const kapat = (): void => {
    if (oneri) reddedilen.current.add(oneri.port)
    setOneri(null)
  }

  if (taniyor && !oneri) {
    return (
      <div role="status" className="flex shrink-0 items-center gap-3 border-b border-accent-border bg-accent-soft px-3.5 py-1.5 text-[12px] text-ink-secondary">
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent-text" aria-hidden="true" />
        {t('Kart taranıyor…')}
      </div>
    )
  }
  if (!oneri) return null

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
