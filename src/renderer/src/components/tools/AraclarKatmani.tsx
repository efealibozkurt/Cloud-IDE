import { useCallback, useEffect, useState, type ReactElement } from 'react'
import KartTestiModal from './KartTestiModal'
import { GIZLI_BASLIK_ADI, gizliBasligaTasi } from '@shared/gizliBilgi'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { useT } from '../../i18n'
import { ARAC_OLAYI, type AracId } from './araclar'

/** Araç menüsünden ve komut paletinden tetiklenen işlemleri yürütür */
function AraclarKatmani(): ReactElement | null {
  const t = useT()
  const { toastGoster } = useToast()
  const { state, saveAllTabs, reloadSketchFolders } = useAppState()
  const [kartTesti, setKartTesti] = useState(false)

  const gizliyeTasi = useCallback(async (): Promise<void> => {
    const { info, workspaceSketches, activeSketchPath } = state.sketch
    const sketch = workspaceSketches.find((s) => s.folderPath === activeSketchPath) ?? info
    const ana = sketch?.files.find((f) => f.isMainFile)
    if (!sketch || !ana) return toastGoster(t('Önce bir sketch açın'), 'hata')
    await saveAllTabs()
    const mevcut = sketch.files.find((f) => f.name.toLowerCase() === GIZLI_BASLIK_ADI)
    const sonuc = gizliBasligaTasi(
      await window.api.sketch.readFile(ana.path),
      mevcut ? await window.api.sketch.readFile(mevcut.path) : ''
    )
    if (!sonuc) return toastGoster(t('Taşınacak Wi-Fi bilgisi, şifre ya da anahtar bulunamadı.'), 'bilgi')
    const baslik = mevcut ?? (await window.api.sketch.addFile(sketch.folderPath, GIZLI_BASLIK_ADI))
    await window.api.sketch.writeFile(baslik.path, sonuc.baslik)
    await window.api.sketch.writeFile(ana.path, sonuc.kod)
    await reloadSketchFolders([sketch.folderPath])
    toastGoster(t('{adlar} gizli.h dosyasına taşındı.').replace('{adlar}', sonuc.adlar.join(', ')), 'basari')
  }, [state.sketch, saveAllTabs, reloadSketchFolders, toastGoster, t])

  useEffect(() => {
    const dinle = (e: Event): void => {
      const id = (e as CustomEvent<AracId>).detail
      const hata = (h: unknown): void => toastGoster(h instanceof Error ? h.message : String(h), 'hata')
      if (id === 'gizliye-tasi') void gizliyeTasi().catch(hata)
      else if (id === 'kart-testi') setKartTesti(true)
    }
    window.addEventListener(ARAC_OLAYI, dinle)
    return () => window.removeEventListener(ARAC_OLAYI, dinle)
  }, [gizliyeTasi, toastGoster])

  return <>{kartTesti && <KartTestiModal onClose={() => setKartTesti(false)} />}</>
}

export default AraclarKatmani
