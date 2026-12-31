import { useCallback, useEffect, useState } from 'react'
import { eklentiKutuphanesi, type Eklenti } from '@shared/eklenti'
import { useAppState } from '../../state/AppStateContext'
import { kutuphaneSembolleriniYenile } from '../editor/arduinoIntelliSense'
import { KUTUPHANE_OLAYI } from '../tools/araclar'

export interface EklentiKurulumu {
  /** Kütüphane listesi okunana kadar false */
  hazir: boolean
  kurulan: string | null
  hata: string
  setHata: (mesaj: string) => void
  kutuphaneAdi: (eklenti: Eklenti) => string
  eksikMi: (eklenti: Eklenti) => boolean
  /** Kütüphane kurulu değilse Kütüphane Yöneticisi'nden kurar; kurulamazsa false */
  kur: (eklenti: Eklenti) => Promise<boolean>
}

export function useEklentiKurulumu(): EklentiKurulumu {
  const fqbn = useAppState().state.arduinoCli.selectedFqbn
  const [kurulu, setKurulu] = useState<Set<string> | null>(null)
  const [kurulan, setKurulan] = useState<string | null>(null)
  const [hata, setHata] = useState('')

  const yenile = useCallback(async (zorla: boolean) => {
    const liste = await window.api.arduinoCli.listLibraries(zorla).catch(() => [])
    setKurulu(new Set(liste.map((k) => k.name.toLowerCase())))
  }, [])
  useEffect(() => {
    void yenile(false)
    const degisti = (): void => void yenile(true)
    window.addEventListener(KUTUPHANE_OLAYI, degisti)
    return () => window.removeEventListener(KUTUPHANE_OLAYI, degisti)
  }, [yenile])

  const kutuphaneAdi = (eklenti: Eklenti): string => eklentiKutuphanesi(eklenti, fqbn).ad
  const eksikMi = (eklenti: Eklenti): boolean => kurulu !== null && !kurulu.has(kutuphaneAdi(eklenti).toLowerCase())

  const kur = async (eklenti: Eklenti): Promise<boolean> => {
    setHata('')
    if (!eksikMi(eklenti)) return true
    setKurulan(eklenti.id)
    try {
      await window.api.arduinoCli.installLibrary(kutuphaneAdi(eklenti), undefined, crypto.randomUUID())
      await yenile(true)
      // Kütüphane panelindeki "Kurulu" listesi ve kod tamamlama da görsün
      window.dispatchEvent(new Event(KUTUPHANE_OLAYI))
      void kutuphaneSembolleriniYenile(true)
      return true
    } catch (err) {
      setHata(err instanceof Error ? err.message : String(err))
      return false
    } finally {
      setKurulan(null)
    }
  }

  return { hazir: kurulu !== null, kurulan, hata, setHata, kutuphaneAdi, eksikMi, kur }
}
