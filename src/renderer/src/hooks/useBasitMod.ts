import { useAppState } from '../state/AppStateContext'

/** Basit mod: yeni başlayanlar için sade arayüz, Türkçe kod ve blok kodlama */
export function useBasitMod(): boolean {
  return useAppState().state.settings?.arayuzModu === 'basit'
}
