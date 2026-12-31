import { useEffect, useRef, useState, type ReactElement } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { SlidersHorizontal } from 'lucide-react'
import type { BoardConfigOption } from '@shared/types'
import { temelFqbn } from '@shared/boardFqbn'
import { useAppState } from '../../state/AppStateContext'
import { cevir, useT } from '../../i18n'
import { SECICI_SINIFI } from '../common/Tus'
import { cn } from '../../utils/cn'

const IPUCLARI: Record<string, string> = {
  cpu: 'Nano klonunda yükleme "not in sync" hatası veriyorsa "Old Bootloader" seçeneğini deneyin.',
  uploadspeed: 'Yükleme yarıda kesiliyorsa hızı düşürün (ör. 115200).',
  partitionscheme: 'Program kartın belleğine sığmıyorsa daha büyük uygulama alanı olan bir şema (Huge APP gibi) seçin.',
  cpufreq: 'Düşük hız daha az güç harcar; Wi-Fi/Bluetooth için genellikle 80 MHz ve üstü gerekir.',
  flashsize: 'Kartınızın gerçek flash boyutuyla aynı olmalıdır.'
}

/** Seçili kartın yapılandırılabilir seçenekleri (işlemci, bölüm şeması, yükleme hızı vb.). */
function KartAyarlari(): ReactElement | null {
  const t = useT()
  const { state, setBoardOption } = useAppState()
  const fqbn = state.arduinoCli.selectedFqbn
  const temel = fqbn ? temelFqbn(fqbn) : null
  const [secenekler, setSecenekler] = useState<BoardConfigOption[]>([])
  const [acik, setAcik] = useState(false)
  const kapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setSecenekler([])
    if (!temel) return
    let iptal = false
    window.api.arduinoCli
      .getBoardOptions(temel)
      .then((l) => !iptal && setSecenekler(l))
      .catch(() => undefined)
    return () => {
      iptal = true
    }
  }, [temel])

  useEffect(() => {
    if (!acik) return
    const disari = (e: MouseEvent): void => {
      if (kapRef.current && !kapRef.current.contains(e.target as Node)) setAcik(false)
    }
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setAcik(false)
    }
    window.addEventListener('mousedown', disari)
    window.addEventListener('keydown', tus)
    return () => {
      window.removeEventListener('mousedown', disari)
      window.removeEventListener('keydown', tus)
    }
  }, [acik])

  if (!temel || secenekler.length === 0) return null

  const secili = state.settings?.boardOptions?.[temel] ?? {}
  const degisenSayisi = secenekler.filter((o) => (secili[o.option] ?? o.varsayilan) !== o.varsayilan).length

  return (
    <div ref={kapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        aria-expanded={acik}
        title={t('Kart ayarları (işlemci, bölüm şeması, yükleme hızı…)')}
        aria-label={t('Kart ayarları')}
        className={cn(
          'relative flex h-[28px] w-[28px] items-center justify-center rounded-[5px] transition-colors duration-150',
          acik ? 'secili-dugme' : 'text-ink-muted hover:bg-hover hover:text-ink'
        )}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        {degisenSayisi > 0 && (
          <span
            className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-accent-text"
            aria-label={t('Varsayılandan farklı ayar var')}
          />
        )}
      </button>

      <AnimatePresence>
        {acik && (
          <motion.div
            role="dialog"
            aria-label={t('Kart ayarları')}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 top-full z-50 mt-2 w-[336px] max-w-[calc(100vw-2rem)] origin-top-left overflow-hidden rounded-[10px] border border-strong bg-elevated shadow-popover"
          >
            <div className="border-b border-hairline px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-semibold text-ink">{t('Kart ayarları')}</h3>
                {degisenSayisi > 0 && (
                  <button
                    type="button"
                    onClick={() => secenekler.forEach((o) => void setBoardOption(temel, o.option, null))}
                    className="text-[11px] font-medium text-accent-text hover:underline"
                  >
                    {t('Varsayılana dön')}
                  </button>
                )}
              </div>
              <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted">{temel}</p>
            </div>

            <div className="max-h-[320px] space-y-3 overflow-y-auto px-4 py-3.5">
              {secenekler.map((o) => {
                const deger = secili[o.option] ?? o.varsayilan
                const ipucu = (IPUCLARI[o.option.toLowerCase()] && cevir(IPUCLARI[o.option.toLowerCase()]))
                return (
                  <label key={o.option} className="block text-[11.5px] font-medium text-ink-secondary">
                    {o.label}
                    <select
                      value={deger}
                      onChange={(e) => void setBoardOption(temel, o.option, e.target.value === o.varsayilan ? null : e.target.value)}
                      className={cn(SECICI_SINIFI, 'mt-1.5 flex h-8 w-full')}
                    >
                      {o.values.map((v) => (
                        <option key={v.value} value={v.value}>
                          {v.label}
                          {v.value === o.varsayilan ? ` (${t('varsayılan')})` : ''}
                        </option>
                      ))}
                    </select>
                    {ipucu && <span className="mt-1 block text-[11px] font-normal leading-snug text-ink-muted">{t(ipucu)}</span>}
                    {o.uyari && <span className="mt-1 block text-[11px] font-normal leading-snug text-accent-text">{t(o.uyari)}</span>}
                  </label>
                )
              })}
            </div>
            <p className="border-t border-hairline bg-surface px-4 py-2.5 text-[11px] leading-relaxed text-ink-muted">
              {t('Ayarlar bu kart için hatırlanır ve Derle/Yükle ile Cloud AI’ın derlemelerinde kullanılır.')}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default KartAyarlari
