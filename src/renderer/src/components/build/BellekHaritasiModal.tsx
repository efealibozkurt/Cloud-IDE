import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { Cpu, HardDrive, Lightbulb, X } from 'lucide-react'
import { kaynakBellekAnalizi, type BellekKaynakDosyasi } from '@shared/bellekAnalizi'
import { cppKarsiligi } from '@shared/turkceKod'
import type { BuildSizeItem } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import { ayniDosyaMi } from '../../utils/paths'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'

const KAYNAK_TURLERI = new Set(['ino', 'h', 'hpp', 'cpp', 'c'])

function baytMetni(n: number): string {
  return n >= 1024 * 1024
    ? `${(n / 1024 / 1024).toFixed(2)} MB`
    : n >= 1024
      ? `${(n / 1024).toFixed(n >= 10240 ? 0 : 1)} KB`
      : `${n} B`
}

function dosyaAdi(yol: string): string {
  return yol.split(/[\\/]/).pop() ?? yol
}

function BellekKarti({ baslik, oge, ikon }: { baslik: string; oge: BuildSizeItem; ikon: ReactElement }): ReactElement {
  const t = useT()
  const oran = Math.min(100, (oge.kullanilan / Math.max(1, oge.azami)) * 100)
  const kalan = Math.max(0, oge.azami - oge.kullanilan)
  const barRenk = oran >= 95 ? 'bg-status-err' : oran >= 85 ? 'bg-status-warn' : 'bg-accent'
  const yaziRenk = oran >= 95 ? 'text-status-err' : oran >= 85 ? 'text-status-warn' : 'text-accent-text'
  return (
    <div className="rounded-panel border border-hairline bg-elevated p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
          {ikon}
          <span>{baslik}</span>
        </span>
        <span className={cn('font-mono text-[12px] font-semibold tabular-nums', yaziRenk)}>%{oran.toFixed(1)}</span>
      </div>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-hairline">
        <div className={cn('h-full rounded-full transition-[width] duration-300', barRenk)} style={{ width: `${oran}%` }} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-ink-muted">
        <span>
          {oge.kullanilan.toLocaleString('tr-TR')} / {oge.azami.toLocaleString('tr-TR')} B
        </span>
        <span>
          {t('Boş')}: {baytMetni(kalan)}
        </span>
      </div>
    </div>
  )
}

/**
 * Gerçek derleme sonrası Flash/RAM rakamlarını (`arduino-cli`) ve statik kaynak
 * analiziyle bulunan büyük global dizileri / PROGMEM / F() fırsatlarını gösterir.
 */
function BellekHaritasiModal({ onClose }: { onClose: () => void }): ReactElement {
  const t = useT()
  const { state, requestReveal } = useAppState()
  const [dosyalar, setDosyalar] = useState<BellekKaynakDosyasi[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)

  const { info, workspaceSketches, activeSketchPath, tabs } = state.sketch
  const aktifSketch = useMemo(
    () => (activeSketchPath ? workspaceSketches.find((s) => ayniDosyaMi(s.folderPath, activeSketchPath)) : null) ?? info,
    [activeSketchPath, workspaceSketches, info]
  )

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

  useEffect(() => {
    if (!aktifSketch) {
      setDosyalar([])
      setYukleniyor(false)
      return
    }
    let iptal = false
    setYukleniyor(true)
    void (async () => {
      const sonuc: BellekKaynakDosyasi[] = []
      for (const f of aktifSketch.files) {
        if (!KAYNAK_TURLERI.has(f.kind)) continue
        const acik = tabs.find((s) => ayniDosyaMi(s.path, f.path))
        try {
          sonuc.push({ dosya: f.path, icerik: cppKarsiligi(acik ? acik.content : await window.api.sketch.readFile(f.path)) })
        } catch {
          // okunamayan dosya atlanır
        }
      }
      if (!iptal) {
        setDosyalar(sonuc)
        setYukleniyor(false)
      }
    })()
    return () => {
      iptal = true
    }
  }, [aktifSketch, tabs])

  const analiz = useMemo(() => kaynakBellekAnalizi(dosyalar, state.arduinoCli.selectedFqbn), [dosyalar, state.arduinoCli.selectedFqbn])
  const boyut = state.build.boyut

  const satiraGit = (dosya: string, satir: number): void => {
    onClose()
    void requestReveal(dosya, satir)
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
        aria-label={t('Flash / RAM Bellek Haritası')}
        className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-hairline bg-chrome px-4">
          <div>
            <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{t('Flash / RAM Bellek Haritası')}</h2>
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

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-[12px]">
          {boyut ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {boyut.flash && (
                <BellekKarti
                  baslik={t('Flash (Program Belleği)')}
                  oge={boyut.flash}
                  ikon={<HardDrive className="h-3.5 w-3.5 text-accent-text" strokeWidth={1.8} />}
                />
              )}
              {boyut.ram && (
                <BellekKarti
                  baslik={t('RAM (Genel Değişkenler)')}
                  oge={boyut.ram}
                  ikon={<Cpu className="h-3.5 w-3.5 text-accent-text" strokeWidth={1.8} />}
                />
              )}
            </div>
          ) : (
            <p className="rounded-panel border border-hairline bg-elevated px-3.5 py-2.5 text-[12px] text-ink-muted">
              {t('Kesin Flash/RAM değerleri için önce projeyi derleyin (Ctrl+R). Aşağıda kaynak kodun statik dizi incelemesi yer alır.')}
            </p>
          )}

          <section>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-[11.5px] font-semibold text-ink">
                {t('Kaynak koddaki global diziler ve tamponlar')}
              </h3>
              <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                {t('Statik kaynak tahmini')}
              </span>
            </div>
            {yukleniyor ? (
              <p className="py-3 text-ink-muted">{t('Taranıyor…')}</p>
            ) : analiz.diziler.length === 0 ? (
              <p className="rounded-panel border border-hairline bg-inset px-3 py-2.5 text-ink-muted">
                {t('Global kapsamda sabit boyutlu dizi veya tampon bulunamadı.')}
              </p>
            ) : (
              <div className="overflow-hidden rounded-panel border border-hairline">
                <table className="w-full table-fixed text-left">
                  <thead className="border-b border-hairline bg-chrome text-[11px] font-medium text-ink-muted">
                    <tr>
                      <th className="px-3 py-1.5">{t('Değişken')}</th>
                      <th className="w-24 px-2 py-1.5">{t('Konum')}</th>
                      <th className="w-24 px-2 py-1.5 text-right">{t('Tahmini boyut')}</th>
                      <th className="w-32 px-3 py-1.5 text-right">{t('Satır')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {analiz.diziler.map((d) => (
                      <tr
                        key={`${d.dosya}:${d.satir}:${d.ad}`}
                        onClick={() => satiraGit(d.dosya, d.satir)}
                        className="cursor-pointer transition-colors hover:bg-hover"
                      >
                        <td className="truncate px-3 py-1.5 font-mono text-[11.5px] text-ink">
                          {d.ad}
                          <span className="ml-1.5 text-[11px] text-ink-muted">
                            {d.tip}[{d.elemanSayisi}]
                          </span>
                        </td>
                        <td className="px-2 py-1.5">
                          <span
                            className={cn(
                              'inline-flex rounded-full px-1.5 py-px font-mono text-[11px]',
                              d.progmemMi ? 'bg-accent-soft text-accent-text' : 'bg-hover text-ink-secondary'
                            )}
                          >
                            {d.progmemMi ? 'PROGMEM' : 'RAM'}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono text-[11px] tabular-nums text-ink-secondary">
                          ~{baytMetni(d.tahminiBayt)}
                        </td>
                        <td className="truncate px-3 py-1.5 text-right font-mono text-[11px] tabular-nums text-ink-muted">
                          {dosyaAdi(d.dosya)}:{d.satir}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {analiz.ipuclari.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-[11.5px] font-semibold text-ink">
                <Lightbulb className="h-3.5 w-3.5 text-accent-text" strokeWidth={1.85} />
                <span>{t('Bellek iyileştirme önerileri')}</span>
              </h3>
              <ul className="divide-y divide-hairline overflow-hidden rounded-panel border border-hairline bg-elevated">
                {analiz.ipuclari.map((ip, idx) => (
                  <li key={`${ip.dosya}:${ip.satir}:${idx}`}>
                    <button
                      type="button"
                      onClick={() => satiraGit(ip.dosya, ip.satir)}
                      className="flex w-full items-start justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-hover"
                    >
                      <span className="text-[11.5px] leading-snug text-ink-secondary [overflow-wrap:anywhere]">{ip.mesaj}</span>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
                        {dosyaAdi(ip.dosya)}:{ip.satir}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!analiz.avrMi && analiz.fMakrosuEksikSayisi > 0 && (
            <p className="text-[11px] text-ink-muted">
              {t('Not: F() makrosu özellikle düşük RAM’li AVR kartlarda (Uno/Nano/Mega) bellek kazandırır; mevcut kartta {n} düz Serial metni bilgi amaçlı sayıldı.', {
                n: analiz.fMakrosuEksikSayisi
              })}
            </p>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

export default BellekHaritasiModal
