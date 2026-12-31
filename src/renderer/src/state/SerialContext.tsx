import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode
} from 'react'
import { koddanBaudBul } from '@shared/seriBaud'
import type { LineEnding, SerialStatus } from '@shared/types'
import { cevir } from '../i18n'
import { useAppState } from './AppStateContext'
import { useToast } from './ToastContext'

export interface SeriSatir {
  id: number
  text: string
  timestamp: number
  /** Satırın geldiği seri port */
  port: string
}

const SERI_TAMPON_LIMIT = 5000

const BOS_DURUM: SerialStatus = {
  open: false,
  port: null,
  baud: null,
  portlar: [],
  temporarilyClosedForUpload: false
}

interface SerialStatusContextValue {
  status: SerialStatus
  connectSerial: (port?: string) => Promise<void>
  disconnectSerial: (port?: string) => Promise<void>
  writeSerial: (data: string, lineEnding: LineEnding, port?: string) => Promise<void>
  clearSerial: (port?: string) => void
}

const SerialStatusContext = createContext<SerialStatusContextValue | null>(null)
const SerialLinesContext = createContext<SeriSatir[] | null>(null)

/**
 * Seri port durumunu ve yüksek frekanslı gelen satır akışını `AppStateContext`ten
 * tamamen ayırır. Durum ve satırlar ayrı context'lerde tutulduğu için 115200+ baud
 * veri akışında Monaco editörü, yan paneller ve hatta `StatusBar` yeniden çizilmez.
 */
export function SerialProvider({ children }: { children: ReactNode }): ReactElement {
  const { state, selectBaud } = useAppState()
  const { toastGoster } = useToast()

  const [status, setStatus] = useState<SerialStatus>(BOS_DURUM)
  const [lines, setLines] = useState<SeriSatir[]>([])

  const satirSayaciRef = useRef(0)
  const statusRef = useRef(status)
  statusRef.current = status
  const selectedPortRef = useRef(state.arduinoCli.selectedPort)
  selectedPortRef.current = state.arduinoCli.selectedPort
  const selectedBaudRef = useRef(state.arduinoCli.selectedBaud)
  selectedBaudRef.current = state.arduinoCli.selectedBaud

  useEffect(() => {
    let tampon: SeriSatir[] = []
    let zamanlayici: ReturnType<typeof setTimeout> | null = null

    const bosalt = (): void => {
      zamanlayici = null
      if (tampon.length === 0) return
      const toplu = tampon
      tampon = []
      setLines((onceki) => {
        const birlesik = [...onceki, ...toplu]
        if (birlesik.length > SERI_TAMPON_LIMIT) {
          return birlesik.slice(birlesik.length - SERI_TAMPON_LIMIT)
        }
        return birlesik
      })
    }

    const veriKaldir = window.api.serial.onData((parca) => {
      satirSayaciRef.current += 1
      tampon.push({ id: satirSayaciRef.current, text: parca.data, timestamp: parca.timestamp, port: parca.port })
      if (!zamanlayici) zamanlayici = setTimeout(bosalt, 80)
    })
    const durumKaldir = window.api.serial.onStatusChanged((yeniDurum) => setStatus(yeniDurum))

    return () => {
      veriKaldir()
      durumKaldir()
      if (zamanlayici) clearTimeout(zamanlayici)
    }
  }, [])

  // Koddaki `Serial.begin(...)` değeri değiştiğinde baud hızını otomatik eşitle; tek port açıksa yeniden bağlan.
  const kodBaud = useMemo(() => {
    const klasor = state.sketch.activeSketchPath
    if (!klasor) return null
    const duz = (yol: string): string => yol.replace(/\\/g, '/').toLowerCase()
    const onek = `${duz(klasor)}/`
    return koddanBaudBul(
      state.sketch.tabs.filter((s) => duz(s.path).startsWith(onek) && /\.(ino|cpp|c|h|hpp)$/i.test(s.path)).map((s) => s.content)
    )
  }, [state.sketch.tabs, state.sketch.activeSketchPath])

  useEffect(() => {
    if (!state.ready || !kodBaud) return
    const zamanlayici = setTimeout(() => {
      const selectedBaud = selectedBaudRef.current
      const selectedPort = selectedPortRef.current
      if (selectedBaud === kodBaud) return
      selectBaud(kodBaud)
      toastGoster(cevir('Baud hızı koddaki Serial.begin değerine ayarlandı: {baud}', { baud: kodBaud }), 'bilgi')
      const { portlar, temporarilyClosedForUpload } = statusRef.current
      if (!temporarilyClosedForUpload && portlar.length === 1 && portlar[0].port === selectedPort && portlar[0].baud !== kodBaud) {
        void window.api.serial.open(selectedPort, kodBaud).catch((hata) => {
          toastGoster(hata instanceof Error ? hata.message : cevir('Port açılamadı'), 'hata')
        })
      }
    }, 800)
    return () => clearTimeout(zamanlayici)
  }, [kodBaud, state.sketch.activeSketchPath, state.ready, selectBaud, toastGoster])

  const connectSerial = useCallback(
    async (port?: string) => {
      const hedef = port ?? selectedPortRef.current
      if (!hedef) return toastGoster(cevir(cevir('Önce üst çubuktan bir port seçin')), 'hata')
      try {
        await window.api.serial.open(hedef, selectedBaudRef.current)
      } catch (hata) {
        toastGoster(hata instanceof Error ? hata.message : cevir('Port açılamadı'), 'hata')
      }
    },
    [toastGoster]
  )

  const disconnectSerial = useCallback(
    async (port?: string) => {
      try {
        await window.api.serial.close(port)
      } catch (hata) {
        toastGoster(hata instanceof Error ? hata.message : cevir(cevir('Port kapatılamadı')), 'hata')
      }
    },
    [toastGoster]
  )

  const writeSerial = useCallback(
    async (data: string, lineEnding: LineEnding, port?: string) => {
      try {
        await window.api.serial.write(data, lineEnding, port)
      } catch (hata) {
        toastGoster(hata instanceof Error ? hata.message : cevir(cevir('Veri gönderilemedi')), 'hata')
      }
    },
    [toastGoster]
  )

  const clearSerial = useCallback((port?: string) => {
    setLines((onceki) => (port ? onceki.filter((s) => s.port !== port) : []))
  }, [])

  const statusValue = useMemo<SerialStatusContextValue>(
    () => ({ status, connectSerial, disconnectSerial, writeSerial, clearSerial }),
    [status, connectSerial, disconnectSerial, writeSerial, clearSerial]
  )

  return (
    <SerialStatusContext.Provider value={statusValue}>
      <SerialLinesContext.Provider value={lines}>{children}</SerialLinesContext.Provider>
    </SerialStatusContext.Provider>
  )
}

/** Yalnızca port durumunu ve aksiyonları dinler; gelen satır akışında yeniden çizilmez. */
export function useSerialStatus(): SerialStatusContextValue {
  const ctx = useContext(SerialStatusContext)
  if (!ctx) throw new Error('useSerialStatus, SerialProvider içinde kullanılmalıdır')
  return ctx
}

/** Gelen seri monitör satırlarını dinler (yalnızca SerialMonitor gibi tüketiciler kullanmalı). */
export function useSerialLines(): SeriSatir[] {
  const ctx = useContext(SerialLinesContext)
  if (!ctx) throw new Error('useSerialLines, SerialProvider içinde kullanılmalıdır')
  return ctx
}
