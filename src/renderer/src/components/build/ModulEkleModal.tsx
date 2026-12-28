import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { Cpu, Plus, Radio, Monitor, Zap, X } from 'lucide-react'
import { BAGLANTI_DOSYA_ADI, baglantiKilavuzuDogrula, type BaglantiKilavuzu } from '@shared/baglantiKilavuzu'
import {
  MODUL_KATALOGU,
  kullanilabilirPinler,
  modulBaglantiGirdileri,
  modulKoduBirlestir,
  modulSnippetiOlustur,
  onerilenPinler,
  type ModulKategorisi,
  type ModulSablonu
} from '@shared/modulKatalogu'
import { tumKartlariDuzlestir, useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { ayniDosyaMi } from '../../utils/paths'
import { useT } from '../../i18n'
import { Led, SECICI_SINIFI, Tus } from '../common/Tus'
import { useSimulasyonModelleri } from '../../state/SimulasyonModelContext'
import { cn } from '../../utils/cn'

const KATEGORI_ETIKET: Record<ModulKategorisi, string> = {
  sensor: 'Sensör',
  ekran: 'Ekran',
  haberlesme: 'Haberleşme',
  hareket: 'Hareket / Çıkış'
}

function KategoriIkonu({ kat }: { kat: ModulKategorisi }): ReactElement {
  if (kat === 'ekran') return <Monitor className="h-3.5 w-3.5" strokeWidth={1.8} />
  if (kat === 'haberlesme') return <Radio className="h-3.5 w-3.5" strokeWidth={1.8} />
  if (kat === 'hareket') return <Zap className="h-3.5 w-3.5" strokeWidth={1.8} />
  return <Cpu className="h-3.5 w-3.5" strokeWidth={1.8} />
}

interface ModulEkleModalProps {
  kullanilanPinler: number[]
  onClose: () => void
  onEklendi?: () => void
}

/**
 * Yaygın sensör/modüller için kart-farkında hızlı ekleme sihirbazı.
 * Çakışmasız pin önerir, `#include`/`#define`/`setup()` kodunu açık `.ino` dosyasına
 * ekler ve `BAGLANTI.json` dosyasını günceller.
 */
function ModulEkleModal({ kullanilanPinler, onClose, onEklendi }: ModulEkleModalProps): ReactElement {
  const t = useT()
  const { state, updateTabContent, updateFileContent, openFileInTab } = useAppState()
  const { toastGoster } = useToast()
  const { kutuphaneKur } = useSimulasyonModelleri()
  const [kuruluKutuphaneler, setKuruluKutuphaneler] = useState<Set<string> | null>(null)
  const [kutuphaneYukleniyor, setKutuphaneYukleniyor] = useState(false)

  const fqbn = state.arduinoCli.selectedFqbn
  const kartlar = tumKartlariDuzlestir(state.arduinoCli.platforms)
  const kartAdi = kartlar.find((k) => k.fqbn === fqbn)?.name ?? fqbn ?? t('Seçili kart')

  const [seciliId, setSeciliId] = useState(MODUL_KATALOGU[0].id)
  const secili: ModulSablonu = useMemo(
    () => MODUL_KATALOGU.find((m) => m.id === seciliId) ?? MODUL_KATALOGU[0],
    [seciliId]
  )
  const [pinSecimleri, setPinSecimleri] = useState<Record<string, string>>(() =>
    onerilenPinler(MODUL_KATALOGU[0], fqbn, kullanilanPinler)
  )
  const [ekleniyor, setEkleniyor] = useState(false)

  useEffect(() => {
    setPinSecimleri(onerilenPinler(secili, fqbn, kullanilanPinler))
  }, [secili, fqbn, kullanilanPinler])

  useEffect(() => {
    let iptal = false
    window.api.arduinoCli
      .listLibraries()
      .then((liste) => {
        if (!iptal) setKuruluKutuphaneler(new Set(liste.map((k) => k.name.trim().toLowerCase())))
      })
      .catch(() => {
        if (!iptal) setKuruluKutuphaneler(new Set())
      })
    return () => {
      iptal = true
    }
  }, [])

  const kutuphaneKuruluMu = (ad: string): boolean =>
    kuruluKutuphaneler === null ? false : kuruluKutuphaneler.has(ad.trim().toLowerCase())

  const kutuphaneIndir = async (): Promise<void> => {
    if (!secili.kutuphane) return
    setKutuphaneYukleniyor(true)
    try {
      const sonuc = await kutuphaneKur(secili.kutuphane, { operationId: crypto.randomUUID() })
      if (sonuc.durum === 'iptal') return
      const liste = await window.api.arduinoCli.listLibraries().catch(() => [])
      setKuruluKutuphaneler(new Set(liste.map((k) => k.name.trim().toLowerCase())))
      if (sonuc.modelKuruldu && sonuc.model) {
        toastGoster(t('{lib} ve {model} simülatör modeli kuruldu', { lib: secili.kutuphane, model: sonuc.model.ad }), 'basari')
      } else {
        toastGoster(t('{lib} kuruldu', { lib: secili.kutuphane }), 'basari')
      }
      if (sonuc.modelHata) {
        toastGoster(t('{lib} kuruldu ama simülatör modeli kurulamadı: {hata}', { lib: secili.kutuphane, hata: sonuc.modelHata }), 'hata')
      }
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('{lib} kurulamadı', { lib: secili.kutuphane }), 'hata')
    } finally {
      setKutuphaneYukleniyor(false)
    }
  }

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', tus, true)
    return () => window.removeEventListener('keydown', tus, true)
  }, [onClose])

  const adayPinler = useMemo(() => kullanilabilirPinler(fqbn), [fqbn])
  const snippet = useMemo(() => modulSnippetiOlustur(secili, pinSecimleri), [secili, pinSecimleri])

  const { info, workspaceSketches, activeSketchPath, tabs } = state.sketch
  const aktifSketch = useMemo(
    () => (activeSketchPath ? workspaceSketches.find((s) => ayniDosyaMi(s.folderPath, activeSketchPath)) : null) ?? info,
    [activeSketchPath, workspaceSketches, info]
  )

  const ekle = async (): Promise<void> => {
    if (!aktifSketch) {
      toastGoster(t('Modül eklemek için önce bir proje açın.'), 'hata')
      return
    }
    setEkleniyor(true)
    try {
      const anaDosya = aktifSketch.files.find((f) => f.isMainFile) ?? aktifSketch.files.find((f) => f.kind === 'ino')
      if (!anaDosya) throw new Error(t('Projede ana .ino dosyası bulunamadı.'))
      const acikSekme = tabs.find((s) => ayniDosyaMi(s.path, anaDosya.path))
      const mevcutKod = acikSekme ? acikSekme.content : await window.api.sketch.readFile(anaDosya.path)
      const yeniKod = modulKoduBirlestir(mevcutKod, secili, pinSecimleri)

      if (acikSekme) {
        updateTabContent(acikSekme.path, yeniKod)
      } else {
        await updateFileContent(anaDosya.path, yeniKod)
        await openFileInTab(anaDosya.path, anaDosya.name, anaDosya.isMainFile, aktifSketch.folderPath)
      }

      // BAGLANTI.json güncellemesi (mevcut dosya bozulmadan birleştirilir)
      const baglantiYolu = `${aktifSketch.folderPath.replace(/[\\/]+$/, '')}/${BAGLANTI_DOSYA_ADI}`
      let mevcutKilavuz: BaglantiKilavuzu | null = null
      try {
        const ham = await window.api.sketch.readFile(baglantiYolu)
        mevcutKilavuz = baglantiKilavuzuDogrula(JSON.parse(ham), kartAdi, fqbn ?? undefined)
      } catch {
        mevcutKilavuz = null
      }
      const guncelKilavuz = modulBaglantiGirdileri(secili, pinSecimleri, mevcutKilavuz, kartAdi, fqbn)
      await window.api.sketch.writeFile(baglantiYolu, JSON.stringify(guncelKilavuz, null, 2))

      toastGoster(t('{ad} koda ve bağlantı kılavuzuna eklendi', { ad: secili.ad }), 'basari')
      onEklendi?.()
      onClose()
    } catch (err) {
      toastGoster(err instanceof Error ? err.message : t('Modül eklenemedi'), 'hata')
    } finally {
      setEkleniyor(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="cloud-modal-scrim fixed inset-0 z-[70] flex items-center justify-center p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label={t('Sensör / Modül Hızlı Ekle')}
        className="flex h-[540px] max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-hairline bg-chrome px-4">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{t('Sensör / Modül Hızlı Ekle')}</h2>
            <span className="truncate font-mono text-[11px] text-ink-muted">{kartAdi}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Kapat')}
            className="flex h-7 w-7 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1">
          <ul className="w-60 shrink-0 divide-y divide-hairline overflow-y-auto border-r border-hairline bg-chrome">
            {MODUL_KATALOGU.map((m) => {
              const aktif = m.id === secili.id
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => setSeciliId(m.id)}
                    className={cn(
                      'flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors',
                      aktif ? 'bg-accent-soft text-ink' : 'text-ink-secondary hover:bg-hover hover:text-ink'
                    )}
                  >
                    <span className={cn('mt-0.5 shrink-0', aktif ? 'text-accent-text' : 'text-ink-muted')}>
                      <KategoriIkonu kat={m.kategori} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-medium">{m.ad}</span>
                      <span className="mt-0.5 block text-[11px] text-ink-muted">{t(KATEGORI_ETIKET[m.kategori])}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="flex min-w-0 flex-1 flex-col overflow-y-auto p-4 text-[12px]">
            <div>
              <h3 className="text-[14px] font-semibold text-ink">{secili.ad}</h3>
              <p className="mt-0.5 text-ink-muted">{secili.kisaAciklama}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                <span className="rounded-control border border-hairline bg-elevated px-2 py-0.5 text-ink-secondary">
                  {t('Besleme')}: <strong className="font-mono font-medium text-ink">{secili.besleme}</strong>
                </span>
                {secili.kutuphane && (
                  <span className="rounded-control border border-hairline bg-elevated px-2 py-0.5 text-ink-secondary">
                    {t('Kütüphane')}: <strong className="font-mono font-medium text-ink">{secili.kutuphane}</strong>
                  </span>
                )}
              </div>
              {secili.kutuphane && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-control border border-hairline bg-elevated px-2.5 py-2">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-medium text-ink">
                      {kutuphaneKuruluMu(secili.kutuphane) ? t('Kütüphane kurulu') : t('Kütüphane henüz kurulu değil')}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-ink-muted">
                      {kutuphaneKuruluMu(secili.kutuphane)
                        ? t('Kod derlenmeye hazır.')
                        : t('Tek tıkla kur; simülatör modeli varsa ayrıca sorulur.')}
                    </div>
                  </div>
                  {kutuphaneKuruluMu(secili.kutuphane) ? (
                    <Led metin={t('Hazır')} />
                  ) : (
                    <Tus tur="birincil" onClick={() => void kutuphaneIndir()} disabled={kutuphaneYukleniyor || kuruluKutuphaneler === null}>
                      {kutuphaneYukleniyor ? t('Kuruluyor…') : t('Kütüphaneyi kur')}
                    </Tus>
                  )}
                </div>
              )}
              {secili.not && (
                <p className="mt-2.5 rounded-control border border-hairline bg-status-warn-soft px-2.5 py-1.5 text-[11.5px] text-status-warn">
                  {secili.not}
                </p>
              )}
            </div>

            <div className="mt-4">
              <div className="mb-2 text-[11px] font-semibold text-ink-muted">{t('Önerilen pin ataması')}</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {secili.pinler.map((p) => {
                  const deger = pinSecimleri[p.rol] ?? ''
                  return (
                    <label key={p.rol} className="flex flex-col gap-1 text-[11.5px]">
                      <span className="font-medium text-ink-secondary">{p.etiket}</span>
                      {adayPinler.length > 0 ? (
                        <select
                          value={deger}
                          onChange={(e) => setPinSecimleri((onceki) => ({ ...onceki, [p.rol]: e.target.value }))}
                          className={cn(SECICI_SINIFI, 'flex w-full font-mono text-[11.5px]')}
                        >
                          {adayPinler.map((hp) => {
                            const kod = hp.etiket.startsWith('GPIO') || /^D\d+$/.test(hp.etiket) ? String(hp.numara) : hp.etiket
                            const mesgul = kullanilanPinler.includes(hp.numara)
                            return (
                              <option key={`${p.rol}-${hp.numara}`} value={kod}>
                                {hp.etiket}{mesgul ? ` (${t('kullanımda')})` : ''}
                              </option>
                            )
                          })}
                        </select>
                      ) : (
                        <input
                          value={deger}
                          onChange={(e) => setPinSecimleri((onceki) => ({ ...onceki, [p.rol]: e.target.value }))}
                          className="h-7 rounded-control border border-hairline bg-inset px-2 font-mono text-[11.5px] text-ink"
                        />
                      )}
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 text-[11px] font-semibold text-ink-muted">{t('Eklenecek kod önizlemesi')}</div>
              <pre className="overflow-x-auto rounded-panel border border-hairline bg-codeblock p-3 font-mono text-[11px] leading-relaxed text-ink-secondary">
                {[snippet.baslik, snippet.globalBlok, snippet.setupBlok && `void setup() {\n  ${snippet.setupBlok.replace(/\n/g, '\n  ')}\n}`]
                  .filter(Boolean)
                  .join('\n\n')}
              </pre>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-hairline bg-chrome px-4 py-2.5">
          <Tus onClick={onClose}>{t('Vazgeç')}</Tus>
          <Tus tur="birincil" onClick={() => void ekle()} disabled={ekleniyor || !aktifSketch}>
            <Plus className="h-3.5 w-3.5" />
            <span>{ekleniyor ? t('Ekleniyor…') : t('Koda ve Bağlantıya Ekle')}</span>
          </Tus>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default ModulEkleModal
