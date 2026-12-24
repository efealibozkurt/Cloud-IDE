import { useCallback, useEffect, useState, type ReactElement } from 'react'
import KartTestiModal from './KartTestiModal'
import { GIZLI_BASLIK_ADI, gizliBasligaTasi } from '@shared/gizliBilgi'
import { bicimlendir, tanimBul, type AranacakDosya } from '@shared/kodAraclari'
import type { SketchFile, SketchInfo } from '@shared/types'
import { ayniDosyaMi } from '../../utils/paths'
import ProjeAramaModal from './ProjeAramaModal'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { useT } from '../../i18n'
import { ARAC_OLAYI, TANIM_OLAYI, type AracId } from './araclar'

/** Araç menüsünden ve komut paletinden tetiklenen işlemleri yürütür */
function AraclarKatmani(): ReactElement | null {
  const t = useT()
  const { toastGoster } = useToast()
  const { state, saveAllTabs, reloadSketchFolders, updateTabContent, requestReveal } = useAppState()
  const [arama, setArama] = useState<AranacakDosya[] | null>(null)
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

  const bicimle = useCallback((): void => {
    const sekme = state.sketch.tabs.find((s) => s.path === state.sketch.activeTabPath)
    if (!sekme || sekme.readOnly || !/\.(ino|h|hpp|cpp|c)$/i.test(sekme.path)) return toastGoster(t('Önce düzenlenebilir bir kod dosyası açın'), 'hata')
    const yeni = bicimlendir(sekme.content)
    if (yeni === sekme.content) return toastGoster(t('Kod zaten düzenli.'), 'bilgi')
    updateTabContent(sekme.path, yeni)
  }, [state.sketch.tabs, state.sketch.activeTabPath, updateTabContent, toastGoster, t])

  /** Açık sketchlerin kaynak dosyaları; kaydedilmemiş değişiklikler dahil, etkin sketch önde */
  const projeDosyalari = useCallback(async (): Promise<AranacakDosya[]> => {
    const { info, workspaceSketches, activeSketchPath, tabs } = state.sketch
    const sketchler = [...workspaceSketches, info].filter((s): s is SketchInfo => !!s)
    sketchler.sort((a) => (a.folderPath === activeSketchPath ? -1 : 0))
    const dosyalar = new Map<string, SketchFile>()
    for (const s of sketchler) for (const f of s.files) dosyalar.set(f.path.toLowerCase(), f)
    return Promise.all(
      [...dosyalar.values()].map(async (f) => ({
        path: f.path,
        name: f.name,
        icerik: tabs.find((s) => ayniDosyaMi(s.path, f.path))?.content ?? (await window.api.sketch.readFile(f.path).catch(() => ''))
      }))
    )
  }, [state.sketch])

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      const harf = e.key.toLowerCase()
      const ctrl = e.ctrlKey || e.metaKey
      if ((ctrl && !e.shiftKey && !e.altKey && harf === 't') || (e.altKey && e.shiftKey && e.code === 'KeyF')) {
        e.preventDefault()
        bicimle()
      } else if (ctrl && e.shiftKey && harf === 'f') {
        e.preventDefault()
        void projeDosyalari().then(setArama)
      }
    }
    const tanim = async (e: Event): Promise<void> => {
      const ad = (e as CustomEvent<string>).detail
      const yer = tanimBul(await projeDosyalari(), ad)
      if (!yer) return toastGoster(t('"{ad}" için proje içinde tanım bulunamadı.').replace('{ad}', ad), 'bilgi')
      await requestReveal(yer.path, yer.satir)
    }
    const tanimDinle = (e: Event): void => void tanim(e)
    window.addEventListener('keydown', tus)
    window.addEventListener(TANIM_OLAYI, tanimDinle)
    return () => {
      window.removeEventListener('keydown', tus)
      window.removeEventListener(TANIM_OLAYI, tanimDinle)
    }
  }, [bicimle, projeDosyalari, requestReveal, toastGoster, t])

  useEffect(() => {
    const dinle = (e: Event): void => {
      const id = (e as CustomEvent<AracId>).detail
      const hata = (h: unknown): void => toastGoster(h instanceof Error ? h.message : String(h), 'hata')
      if (id === 'gizliye-tasi') void gizliyeTasi().catch(hata)
      else if (id === 'kart-testi') setKartTesti(true)
      else if (id === 'bicimlendir') bicimle()
      else if (id === 'proje-ara') void projeDosyalari().then(setArama).catch(hata)
    }
    window.addEventListener(ARAC_OLAYI, dinle)
    return () => window.removeEventListener(ARAC_OLAYI, dinle)
  }, [gizliyeTasi, bicimle, projeDosyalari, toastGoster])

  return (
    <>
      {kartTesti && <KartTestiModal onClose={() => setKartTesti(false)} />}
      {arama && <ProjeAramaModal dosyalar={arama} onClose={() => setArama(null)} />}
    </>
  )
}

export default AraclarKatmani
