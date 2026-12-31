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
import {
  kutuphaneIcinSimulasyonModeli,
  simulasyonModeliBul,
  type SimulasyonModelDurumu,
  type SimulasyonModeli
} from '@shared/simulasyonModelleri'
import ModelKurulumOnayi, { type ModelKurulumKarari } from '../components/simulation/ModelKurulumOnayi'
import { kutuphaneSembolleriniYenile } from '../components/editor/arduinoIntelliSense'
import { cevir } from '../i18n'

export interface KutuphaneKurSecenekleri {
  version?: string
  operationId: string
}

export interface KutuphaneKurSonucu {
  durum: 'kuruldu' | 'iptal'
  modelKuruldu: boolean
  model?: SimulasyonModeli
  modelHata?: string
}

export interface ModelKurSonucu {
  kutuphaneKuruldu: boolean
  kutuphaneAdi?: string
}

interface Baglam {
  durumlar: SimulasyonModelDurumu[]
  yukleniyor: boolean
  kuruluModeller: SimulasyonModeli[]
  kuruluIdler: ReadonlySet<string>
  yenile: () => Promise<void>
  /** Kütüphaneyi kurar; eşleşen model yoksa/ kuruluysa doğrudan, değilse önce sorar */
  kutuphaneKur: (ad: string, secenekler: KutuphaneKurSecenekleri) => Promise<KutuphaneKurSonucu>
  /** Modeli ve gerekiyorsa kütüphanesini kurar (model merkezindeki açık istek için) */
  modelKur: (id: string) => Promise<ModelKurSonucu>
  modelKaldir: (id: string) => Promise<void>
}

const SimulasyonModelBaglami = createContext<Baglam | null>(null)

interface BekleyenSoru {
  kutuphaneAdi: string
  model: SimulasyonModeli
  coz: (karar: ModelKurulumKarari) => void
}

export function SimulasyonModelleriProvider({ children }: { children: ReactNode }): ReactElement {
  const [durumlar, setDurumlar] = useState<SimulasyonModelDurumu[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [bekleyen, setBekleyen] = useState<BekleyenSoru | null>(null)
  const durumlarRef = useRef<SimulasyonModelDurumu[]>([])
  durumlarRef.current = durumlar

  const yenile = useCallback(async (): Promise<void> => {
    try {
      const liste = await window.api.simulasyonModelleri.list()
      setDurumlar(liste)
      durumlarRef.current = liste
    } catch {
      // katalog okunamazsa boş kalır; kütüphane kurulumu yine çalışır
    } finally {
      setYukleniyor(false)
    }
  }, [])

  useEffect(() => {
    void yenile()
  }, [yenile])

  const onayIste = useCallback((kutuphaneAdi: string, model: SimulasyonModeli): Promise<ModelKurulumKarari> => {
    return new Promise((coz) => setBekleyen({ kutuphaneAdi, model, coz }))
  }, [])

  const kutuphaneKur = useCallback(
    async (ad: string, secenekler: KutuphaneKurSecenekleri): Promise<KutuphaneKurSonucu> => {
      const model = kutuphaneIcinSimulasyonModeli(ad)
      let modelKurulsun = false
      let modelZatenKurulu = false
      if (model) {
        const taze = await window.api.simulasyonModelleri.list().catch(() => durumlarRef.current)
        if (taze.length > 0) {
          setDurumlar(taze)
          durumlarRef.current = taze
        }
        const durum = taze.find((d) => d.model.id === model.id)
        modelZatenKurulu = Boolean(durum?.installed)
        if (!modelZatenKurulu) {
          const karar = await onayIste(ad, model)
          if (karar === 'iptal') return { durum: 'iptal', modelKuruldu: false, model }
          modelKurulsun = karar === 'ikisi'
        }
      }

      await window.api.arduinoCli.installLibrary(ad, secenekler.version, secenekler.operationId)
      void kutuphaneSembolleriniYenile(true)

      if (model && modelKurulsun) {
        try {
          const yeni = await window.api.simulasyonModelleri.install(model.id)
          setDurumlar(yeni)
          durumlarRef.current = yeni
          return { durum: 'kuruldu', modelKuruldu: true, model }
        } catch (err) {
          return {
            durum: 'kuruldu',
            modelKuruldu: false,
            model,
            modelHata: err instanceof Error ? err.message : cevir('Simülasyon modeli kurulamadı')
          }
        }
      }
      return {
        durum: 'kuruldu',
        modelKuruldu: false,
        model: modelZatenKurulu ? model : undefined
      }
    },
    [onayIste]
  )

  const modelKur = useCallback(async (id: string): Promise<ModelKurSonucu> => {
    const model = simulasyonModeliBul(id)
    if (!model) throw new Error(`Simülasyon modeli bulunamadı: ${id}`)
    let kutuphaneAdi: string | undefined
    let kutuphaneKuruldu = false
    const gerekli = model.kutuphaneler?.[0]
    if (gerekli) {
      const kutuphaneler = await window.api.arduinoCli.listLibraries()
      const varMi = kutuphaneler.some((k) => k.name.trim().toLowerCase() === gerekli.trim().toLowerCase())
      if (!varMi) {
        await window.api.arduinoCli.installLibrary(gerekli, undefined, crypto.randomUUID())
        void kutuphaneSembolleriniYenile(true)
        kutuphaneKuruldu = true
        kutuphaneAdi = gerekli
      }
    }
    const yeni = await window.api.simulasyonModelleri.install(id)
    setDurumlar(yeni)
    durumlarRef.current = yeni
    return { kutuphaneKuruldu, kutuphaneAdi }
  }, [])

  const modelKaldir = useCallback(async (id: string): Promise<void> => {
    const yeni = await window.api.simulasyonModelleri.uninstall(id)
    setDurumlar(yeni)
    durumlarRef.current = yeni
  }, [])

  const deger = useMemo<Baglam>(() => {
    const kuruluIdler = new Set(durumlar.filter((d) => d.installed).map((d) => d.model.id))
    return {
      durumlar,
      yukleniyor,
      kuruluModeller: durumlar.filter((d) => d.installed).map((d) => d.model),
      kuruluIdler,
      yenile,
      kutuphaneKur,
      modelKur,
      modelKaldir
    }
  }, [durumlar, yukleniyor, yenile, kutuphaneKur, modelKur, modelKaldir])

  return (
    <SimulasyonModelBaglami.Provider value={deger}>
      {children}
      {bekleyen && (
        <ModelKurulumOnayi
          kutuphaneAdi={bekleyen.kutuphaneAdi}
          model={bekleyen.model}
          onKarar={(karar) => {
            const coz = bekleyen.coz
            setBekleyen(null)
            coz(karar)
          }}
        />
      )}
    </SimulasyonModelBaglami.Provider>
  )
}

export function useSimulasyonModelleri(): Baglam {
  const baglam = useContext(SimulasyonModelBaglami)
  if (!baglam) throw new Error('useSimulasyonModelleri, SimulasyonModelleriProvider içinde kullanılmalıdır')
  return baglam
}
