import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import {
  Activity, Check, Cloud, Cpu, Download, Droplets, Flame, Loader2, Magnet, MoveDiagonal, Radio, Search,
  Thermometer, Trash2, Vibrate, Volume2, Weight, X, type LucideIcon
} from 'lucide-react'
import { SIMULASYON_MODEL_KATALOGU, type ModelIkonu, type SimulasyonModeli } from '@shared/simulasyonModelleri'
import { useT } from '../../i18n'
import { useToast } from '../../state/ToastContext'
import { useSimulasyonModelleri } from '../../state/SimulasyonModelContext'
import SegmentKontrol from '../common/SegmentKontrol'
import { GIRDI_SINIFI, Tus } from '../common/Tus'
import { cn } from '../../utils/cn'

const IKONLAR: Record<ModelIkonu, LucideIcon> = {
  isi: Thermometer,
  gaz: Cloud,
  nem: Droplets,
  yagmur: Droplets,
  ses: Volume2,
  kuvvet: Weight,
  esneme: Activity,
  alev: Flame,
  ir: Radio,
  hall: Magnet,
  titresim: Vibrate,
  egim: MoveDiagonal,
  cips: Cpu
}

/** Liste, karta nasıl bağlandığına göre gruplanır */
const GRUPLAR: ReadonlyArray<{ baslik: string; uyar: (m: SimulasyonModeli) => boolean }> = [
  { baslik: 'Analog sensörler (A0–A5)', uyar: (m) => m.davranis === 'analog-sensor' },
  { baslik: 'Dijital sensörler', uyar: (m) => m.davranis === 'dijital-sensor' },
  { baslik: 'I2C sensörleri (A4, A5)', uyar: (m) => m.davranis.startsWith('i2c-') },
  { baslik: 'Seri haberleşen modüller', uyar: (m) => m.davranis === 'uart-gps' }
]

interface Props {
  onKapat: () => void
}

/**
 * Simülatör Model Merkezi: uygulamayla gelen model kataloğunu listeler; tek tıkla
 * model (ve gerekiyorsa kütüphanesi) indirilir. Kurulan modeller sağ panelde
 * bileşen düğmesi olarak belirir.
 */
function SimulasyonModelMerkezi({ onKapat }: Props): ReactElement {
  const t = useT()
  const { toastGoster } = useToast()
  const { durumlar, kuruluIdler, modelKur, modelKaldir, yenile } = useSimulasyonModelleri()
  const [kuruluKutuphaneler, setKuruluKutuphaneler] = useState<Set<string> | null>(null)
  const [mesgul, setMesgul] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [gorunum, setGorunum] = useState<'tumu' | 'kurulu'>('tumu')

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
    void yenile()
    return () => {
      iptal = true
    }
  }, [yenile])

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !mesgul) {
        e.preventDefault()
        e.stopPropagation()
        onKapat()
      }
    }
    window.addEventListener('keydown', tus, true)
    return () => window.removeEventListener('keydown', tus, true)
  }, [onKapat, mesgul])

  const katalog = useMemo(() => {
    if (durumlar.length > 0) return durumlar.map((d) => d.model)
    return SIMULASYON_MODEL_KATALOGU
  }, [durumlar])

  const kutuphaneKuruluMu = (ad: string): boolean =>
    kuruluKutuphaneler === null ? false : kuruluKutuphaneler.has(ad.trim().toLowerCase())

  const indir = async (model: SimulasyonModeli): Promise<void> => {
    setMesgul(model.id)
    try {
      const sonuc = await modelKur(model.id)
      if (sonuc.kutuphaneKuruldu && sonuc.kutuphaneAdi) {
        toastGoster(t('{model} ve {lib} indirildi', { model: t(model.ad), lib: sonuc.kutuphaneAdi }), 'basari')
      } else {
        toastGoster(t('{model} indirildi; sağ panelde kullanabilirsin', { model: t(model.ad) }), 'basari')
      }
      const liste = await window.api.arduinoCli.listLibraries().catch(() => [])
      setKuruluKutuphaneler(new Set(liste.map((k) => k.name.trim().toLowerCase())))
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('{model} indirilemedi', { model: t(model.ad) }), 'hata')
    } finally {
      setMesgul(null)
    }
  }

  const kaldir = async (model: SimulasyonModeli): Promise<void> => {
    if (!window.confirm(t('“{model}” simülatör modeli kaldırılsın mı?', { model: t(model.ad) }))) return
    setMesgul(model.id)
    try {
      await modelKaldir(model.id)
      toastGoster(t('{model} modeli kaldırıldı', { model: t(model.ad) }), 'basari')
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message : t('{model} modeli kaldırılamadı', { model: t(model.ad) }), 'hata')
    } finally {
      setMesgul(null)
    }
  }

  const aranan = arama.trim().toLocaleLowerCase('tr-TR')
  const gosterilen = katalog.filter(
    (m) =>
      (gorunum === 'tumu' || kuruluIdler.has(m.id)) &&
      `${t(m.ad)} ${t(m.aciklama)} ${m.kutuphaneler?.join(' ') ?? ''}`.toLocaleLowerCase('tr-TR').includes(aranan)
  )

  const satir = (model: SimulasyonModeli): ReactElement => {
    const kurulu = kuruluIdler.has(model.id)
    const kutuphane = model.kutuphaneler?.[0]
    const buMesgul = mesgul === model.id
    const Ikon = IKONLAR[model.ikon ?? 'cips']
    return (
      <li key={model.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-hover">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-inset text-ink-secondary">
          <Ikon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="text-[12.5px] font-semibold text-ink">{t(model.ad)}</h4>
          <p className="text-[11.5px] leading-snug text-ink-secondary">{t(model.aciklama)}</p>
          {kutuphane && (
            <p className="mt-0.5 text-[11px] text-ink-muted">
              {kutuphaneKuruluMu(kutuphane)
                ? t('{lib} kütüphanesi kurulu', { lib: kutuphane })
                : t('{lib} kütüphanesi de kurulur', { lib: kutuphane })}
            </p>
          )}
        </div>
        <div className="flex w-[104px] shrink-0 items-center justify-end gap-1">
          {kurulu ? (
            <>
              <span className="flex items-center gap-1 text-[11.5px] font-medium text-status-ok" title={t('Bu model simülatörde kullanılabilir')}>
                <Check className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                {t('Kurulu')}
              </span>
              <Tus
                tur="tehlike"
                onClick={() => void kaldir(model)}
                disabled={mesgul !== null}
                aria-label={t('{model} modelini kaldır', { model: t(model.ad) })}
                title={t('Kaldır')}
                className="w-7 px-0"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Tus>
            </>
          ) : (
            <Tus onClick={() => void indir(model)} disabled={mesgul !== null} aria-label={t('{model} modelini indir', { model: t(model.ad) })}>
              {buMesgul ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              )}
              {buMesgul ? t('İndiriliyor…') : t('İndir')}
            </Tus>
          )}
        </div>
      </li>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="cloud-modal-scrim fixed inset-0 z-[80] flex items-center justify-center p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !mesgul) onKapat()
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label={t('Sensör indir')}
        className="flex h-full max-h-[640px] w-full max-w-2xl flex-col overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pb-2 pt-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-ink">{t('Sensör indir')}</h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">{t('İndirdiğin sensör “Bileşen ekle” menüsünde görünür.')}</p>
          </div>
          <button
            type="button"
            onClick={onKapat}
            disabled={Boolean(mesgul)}
            aria-label={t('Kapat')}
            title={t('Kapat')}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink disabled:opacity-40"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="flex shrink-0 items-center gap-2 border-b border-hairline px-4 pb-3">
          <div className="relative flex min-w-0 flex-1 items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            <input
              autoFocus
              value={arama}
              onChange={(e) => setArama(e.target.value)}
              placeholder={t('Sensör ara…')}
              aria-label={t('Sensör ara')}
              className={cn(GIRDI_SINIFI, 'w-full pl-8')}
            />
          </div>
          <SegmentKontrol
            secenekler={[
              { id: 'tumu', ad: t('Tümü') },
              { id: 'kurulu', ad: t('Kurulu'), sayi: kuruluIdler.size }
            ]}
            deger={gorunum}
            onDegis={setGorunum}
            className="w-[170px]"
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {GRUPLAR.map(({ baslik, uyar }) => {
            const modeller = gosterilen.filter(uyar)
            if (modeller.length === 0) return null
            return (
              <section key={baslik} aria-label={t(baslik)}>
                <h3 className="sticky top-0 z-10 border-b border-hairline bg-chrome px-4 py-1.5 text-[11.5px] font-semibold text-ink-secondary">
                  {t(baslik)}
                </h3>
                <ul className="divide-y divide-[var(--border-hairline)]">{modeller.map(satir)}</ul>
              </section>
            )
          })}
          {gosterilen.length === 0 && (
            <p className="px-4 py-6 text-center text-[12px] text-ink-muted">
              {aranan ? t('“{arama}” ile eşleşen sensör yok.', { arama: arama.trim() }) : t('Henüz sensör indirmedin.')}
            </p>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

export default SimulasyonModelMerkezi
