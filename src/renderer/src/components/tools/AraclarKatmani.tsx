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
import { ARAC_OLAYI, KUTUPHANE_OLAYI, TANIM_OLAYI, type AracId } from './araclar'
import AracPenceresi from './AracPenceresi'
import { Tus } from '../common/Tus'

/** Araç menüsünden ve komut paletinden tetiklenen işlemleri yürütür */
function AraclarKatmani(): ReactElement | null {
  const t = useT()
  const { toastGoster } = useToast()
  const { state, saveAllTabs, reloadSketchFolders, updateTabContent, requestReveal, efektifFqbnAl } = useAppState()
  const [dosyaOnayi, setDosyaOnayi] = useState<{ sketch: string; fqbn: string; port: string } | null>(null)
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

  const etkinKlasor = state.sketch.activeSketchPath ?? state.sketch.info?.folderPath ?? null

  const dosyaYuklemeyiSor = useCallback((): void => {
    const fqbn = efektifFqbnAl()
    const port = state.arduinoCli.selectedPort
    if (!etkinKlasor || !fqbn || !port) return toastGoster(t('Önce bir sketch açın, kartı ve portu seçin'), 'hata')
    setDosyaOnayi({ sketch: etkinKlasor, fqbn, port })
  }, [efektifFqbnAl, state.arduinoCli.selectedPort, etkinKlasor, toastGoster, t])

  const dosyaYukle = async (istek: { sketch: string; fqbn: string; port: string }): Promise<void> => {
    setDosyaOnayi(null)
    toastGoster(t('Dosyalar karta yükleniyor…'), 'bilgi')
    try {
      await window.api.arduinoCli.uploadFilesystem(istek.sketch, istek.fqbn, istek.port, crypto.randomUUID())
      toastGoster(t('data klasörü karta yüklendi.'), 'basari')
    } catch (h) {
      toastGoster(h instanceof Error ? h.message : String(h), 'hata')
    }
  }

  const binAktar = useCallback(async (): Promise<void> => {
    const fqbn = efektifFqbnAl()
    if (!etkinKlasor || !fqbn) return toastGoster(t('Önce bir sketch açın ve kartı seçin'), 'hata')
    await saveAllTabs()
    const klasor = await window.api.arduinoCli.exportBinary(etkinKlasor, fqbn, crypto.randomUUID())
    if (klasor) toastGoster(t('Dosyalar yazıldı: {klasor}. Kodunuzdaki şifreler bu dosyaların içindedir.').replace('{klasor}', klasor), 'basari')
  }, [efektifFqbnAl, etkinKlasor, saveAllTabs, toastGoster, t])

  const zipKur = useCallback(async (): Promise<void> => {
    const ad = await window.api.arduinoCli.installZipLibrary(crypto.randomUUID())
    if (!ad) return
    window.dispatchEvent(new Event(KUTUPHANE_OLAYI))
    toastGoster(t('{ad} kütüphane olarak kuruldu.').replace('{ad}', ad), 'basari')
  }, [toastGoster, t])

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
      else if (id === 'dosya-yukle') dosyaYuklemeyiSor()
      else if (id === 'bin-aktar') void binAktar().catch(hata)
      else if (id === 'zip-kutuphane') void zipKur().catch(hata)
    }
    window.addEventListener(ARAC_OLAYI, dinle)
    return () => window.removeEventListener(ARAC_OLAYI, dinle)
  }, [gizliyeTasi, bicimle, projeDosyalari, dosyaYuklemeyiSor, binAktar, zipKur, toastGoster])

  return (
    <>
      {kartTesti && <KartTestiModal onClose={() => setKartTesti(false)} />}
      {arama && <ProjeAramaModal dosyalar={arama} onClose={() => setArama(null)} />}
      {dosyaOnayi && (
        <AracPenceresi baslik={t('data klasörünü karta yükle (LittleFS)')} onClose={() => setDosyaOnayi(null)}>
          <p className="mb-3">
            {t('Karttaki dosya sistemi silinir ve sketch klasöründeki data klasörü {port} portuna yazılır. Programınız değişmez; dosyaları okumak için kodda LittleFS.begin() kullanın.', { port: dosyaOnayi.port })}
          </p>
          <div className="flex justify-end gap-2">
            <Tus onClick={() => setDosyaOnayi(null)}>{t('Vazgeç')}</Tus>
            <Tus tur="birincil" onClick={() => void dosyaYukle(dosyaOnayi)}>
              {t('Yükle')}
            </Tus>
          </div>
        </AracPenceresi>
      )}
    </>
  )
}

export default AraclarKatmani
