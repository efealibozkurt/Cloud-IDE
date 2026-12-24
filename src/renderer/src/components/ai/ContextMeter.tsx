import { useEffect, useRef, useState, type ReactElement } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ADJUSTABLE_CONTEXT_PRESETS, type AIProviderId, isContextAdjustable } from '@shared/types'
import { useT } from '../../i18n'
import { CircularGauge } from '../ui/CircularGauge'
import { SECICI_SINIFI, Tus } from '../common/Tus'
import { cn } from '../../utils/cn'

export interface ContextMeterVerisi {
  sistemTokens: number
  kodTokens: number
  mesajTokens: number
  toplamTokens: number
  limitTokens: number
  mesajSayisi: number
  aktifDosyaAdi: string | null
  ozetlendi: boolean
}

interface ContextMeterProps {
  veri: ContextMeterVerisi
  saglayici: AIProviderId
  gercekKullanim?: boolean
  ozetleniyor: boolean
  mesgul: boolean
  bildirim: string | null
  onOzetle: () => void
  onLimitDegistir: (limit: number) => void
}

const UYARI_ESIGI = 70

export function formatToken(sayi: number): string {
  if (sayi >= 1_000_000) return `${(sayi / 1_000_000).toFixed(sayi % 1_000_000 === 0 ? 0 : 1)}M`
  if (sayi >= 1000) return `${(sayi / 1000).toFixed(sayi >= 100_000 ? 0 : 1)}K`
  return String(Math.round(sayi))
}

function ContextMeter({
  veri,
  saglayici,
  gercekKullanim = false,
  ozetleniyor,
  mesgul,
  bildirim,
  onOzetle,
  onLimitDegistir
}: ContextMeterProps): ReactElement {
  const t = useT()
  const [acik, setAcik] = useState(false)
  const kapsayiciRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!acik) return
    const disTik = (e: MouseEvent): void => {
      if (kapsayiciRef.current && !kapsayiciRef.current.contains(e.target as Node)) setAcik(false)
    }
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setAcik(false)
    }
    document.addEventListener('mousedown', disTik)
    document.addEventListener('keydown', tus)
    return () => {
      document.removeEventListener('mousedown', disTik)
      document.removeEventListener('keydown', tus)
    }
  }, [acik])

  const yuzde = Math.min(100, Math.max(0, (veri.toplamTokens / Math.max(1, veri.limitTokens)) * 100))
  const uyari = yuzde >= UYARI_ESIGI
  const ozetMetni = `${t('Bağlam')} ${gercekKullanim ? '' : '~'}${formatToken(veri.toplamTokens)} / ${formatToken(veri.limitTokens)}`
  const limitDuzenlenebilir = isContextAdjustable(saglayici) || saglayici === 'ollama'
  const onek = gercekKullanim ? '' : '~'

  const satirlar: Array<{ ad: string; ayrinti?: string; token: number }> = [
    { ad: t('Sohbet geçmişi'), ayrinti: `${t('{n} mesaj', { n: veri.mesajSayisi })}${veri.ozetlendi ? `, ${t('eskiler özetlendi')}` : ''}`, token: veri.mesajTokens },
    { ad: t('Açık dosyalar'), ayrinti: veri.aktifDosyaAdi ?? t('Dosya açık değil'), token: veri.kodTokens },
    { ad: t('Sistem ve kart bilgisi'), token: veri.sistemTokens }
  ]

  return (
    <div ref={kapsayiciRef} className="relative flex shrink-0">
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        aria-expanded={acik}
        aria-label={t('Bağlam kullanımı')}
        title={ozetMetni}
        className="flex h-7 w-7 items-center justify-center rounded-control transition-colors hover:bg-hover"
      >
        <CircularGauge value={yuzde} size={16} strokeWidth={2.5} warnThreshold={UYARI_ESIGI} dangerThreshold={92} />
      </button>

      <AnimatePresence>
        {acik && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="absolute bottom-full right-[-36px] z-40 mb-2 w-64 rounded-panel border border-strong bg-elevated p-3 text-left text-[12px] shadow-popover"
          >
            <p className={cn('mb-2 flex justify-between border-b border-hairline pb-2 font-medium', uyari ? 'text-status-warn' : 'text-ink')}>
              <span>{t('Bağlam')}</span>
              <span className="font-mono text-[11px] tabular-nums">
                {onek}
                {formatToken(veri.toplamTokens)} / {formatToken(veri.limitTokens)}
              </span>
            </p>
            <ul className="flex flex-col gap-1.5">
              {satirlar.map((s) => (
                <li key={s.ad} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-ink-secondary">
                    {s.ad}
                    {s.ayrinti && <span className="ml-1.5 truncate text-[11px] text-ink-muted">{s.ayrinti}</span>}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
                    {onek}
                    {formatToken(s.token)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-2.5 flex items-center justify-between border-t border-hairline pt-2 text-[11.5px] text-ink-muted">
              <span>{t('Model penceresi')}</span>
              {limitDuzenlenebilir ? (
                <select
                  value={veri.limitTokens}
                  onChange={(e) => onLimitDegistir(Number(e.target.value))}
                  className={cn(SECICI_SINIFI, 'h-6 font-mono text-[11px]')}
                >
                  {ADJUSTABLE_CONTEXT_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="font-mono text-[11px] tabular-nums text-ink-secondary">{formatToken(veri.limitTokens)}</span>
              )}
            </div>

            <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
              {t('Doluluk %{n} değerini geçince eski mesajlar kısa bir özetle değiştirilir.', { n: UYARI_ESIGI })}
            </p>

            {bildirim && <p className="mt-2 text-[11.5px] text-ink-secondary">{bildirim}</p>}

            <Tus
              onClick={onOzetle}
              disabled={ozetleniyor || mesgul || veri.mesajSayisi <= 4}
              title={veri.mesajSayisi <= 4 ? t('Sohbet henüz kısa') : undefined}
              className="mt-2.5 w-full"
            >
              {ozetleniyor ? t('Özetleniyor…') : t('Geçmişi özetle')}
            </Tus>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default ContextMeter
