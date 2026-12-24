import { useMemo, useState, type ReactElement } from 'react'
import { Maximize2 } from 'lucide-react'
import { baglamliFark, farkOzeti, satirFarki } from '../../utils/diff'
import type { BekleyenOnay } from '../../state/AgentContext'
import { useT } from '../../i18n'
import { GIRDI_SINIFI, Tus } from '../common/Tus'
import ApprovalDiffModal from './ApprovalDiffModal'
import { cn } from '../../utils/cn'

interface ApprovalCardProps {
  onay: BekleyenOnay
  onCevap: (approved: boolean, answer?: string) => void
  onDosyaAc?: (filePath: string) => void
}

function dosyaAdi(yol: string): string {
  return yol.replace(/\\/g, '/').split('/').pop() ?? yol
}

function ApprovalCard({ onay, onCevap, onDosyaAc }: ApprovalCardProps): ReactElement {
  if (onay.kind === 'question') return <SoruKarti onay={onay} onCevap={onCevap} />
  return <DegisiklikKarti onay={onay} onCevap={onCevap} onDosyaAc={onDosyaAc} />
}

function DegisiklikKarti({ onay, onCevap, onDosyaAc }: ApprovalCardProps): ReactElement {
  const t = useT()
  const diff = onay.diff
  const satirlar = useMemo(() => (diff ? satirFarki(diff.before, diff.after) : []), [diff])
  const ozet = useMemo(() => farkOzeti(satirlar), [satirlar])
  const gorunen = useMemo(() => baglamliFark(satirlar, 2), [satirlar])
  const [tamami, setTamami] = useState(false)
  const [modalAcik, setModalAcik] = useState(false)

  const kisaltilmis = !tamami && gorunen.length > 80
  const liste = kisaltilmis ? gorunen.slice(0, 80) : gorunen

  return (
    <div className="overflow-hidden rounded-panel border border-status-warn bg-elevated text-[12px] shadow-popover">
      <div className="flex items-center justify-between gap-2 border-b border-hairline bg-status-warn-soft px-3 py-2">
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">
            {diff ? (diff.isNew ? t('Yeni dosya') : t('Dosya değişikliği')) : t('Onay gerekiyor')}
            {diff && <span className="ml-1.5 font-mono text-[11px] font-normal text-ink-secondary">{dosyaAdi(diff.filePath)}</span>}
          </p>
          {!diff && <p className="mt-0.5 text-[11.5px] text-ink-secondary [overflow-wrap:anywhere]">{onay.message}</p>}
        </div>
        {diff && (
          <div className="flex shrink-0 items-center gap-2">
            <span className="font-mono text-[11px] tabular-nums">
              <span className="text-status-ok">+{ozet.eklenen}</span>{' '}
              <span className="text-status-err">−{ozet.silinen}</span>
            </span>
            <button
              type="button"
              onClick={() => setModalAcik(true)}
              title={t('Monaco karşılaştırma görünümünü aç')}
              aria-label={t('Farkı büyüt')}
              className="flex h-6 w-6 items-center justify-center rounded-control border border-hairline bg-elevated text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
            >
              <Maximize2 className="h-3 w-3" strokeWidth={1.85} />
            </button>
          </div>
        )}
      </div>

      {diff && (
        <div className="max-h-64 overflow-auto bg-codeblock font-mono text-[11px] leading-[1.5]">
          {liste.map((s, i) =>
            'atlanan' in s ? (
              <div key={i} className="px-3 py-0.5 text-ink-muted">
                … {t('{n} satır değişmedi', { n: s.atlanan })}
              </div>
            ) : (
              <div
                key={i}
                className={cn(
                  'flex whitespace-pre px-3',
                  s.tur === 'eklendi'
                    ? 'bg-status-ok-soft text-status-ok'
                    : s.tur === 'silindi'
                      ? 'bg-status-err-soft text-status-err'
                      : 'text-ink-muted'
                )}
              >
                <span className="w-4 shrink-0 select-none opacity-75">
                  {s.tur === 'eklendi' ? '+' : s.tur === 'silindi' ? '−' : ' '}
                </span>
                <span>{s.metin || ' '}</span>
              </div>
            )
          )}
          {kisaltilmis && (
            <button
              type="button"
              onClick={() => setTamami(true)}
              className="w-full px-3 py-1.5 text-left font-sans text-[11px] font-medium text-accent-text hover:underline"
            >
              {t('Tamamını göster')}
            </button>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-1.5 border-t border-hairline px-3 py-2">
        {diff && onDosyaAc && !diff.isNew && (
          <button
            type="button"
            onClick={() => onDosyaAc(diff.filePath)}
            className="mr-auto text-[11.5px] font-medium text-ink-muted hover:text-ink hover:underline"
          >
            {t('Dosyayı aç')}
          </button>
        )}
        <Tus onClick={() => onCevap(false)}>{t('Reddet')}</Tus>
        <Tus tur="birincil" onClick={() => onCevap(true)}>
          {t('Uygula')}
        </Tus>
      </div>
      {modalAcik && diff && (
        <ApprovalDiffModal
          diff={diff}
          eklenen={ozet.eklenen}
          silinen={ozet.silinen}
          onKapat={() => setModalAcik(false)}
          onCevap={(approved) => onCevap(approved)}
        />
      )}
    </div>
  )
}

function SoruKarti({ onay, onCevap }: Pick<ApprovalCardProps, 'onay' | 'onCevap'>): ReactElement {
  const t = useT()
  const [metin, setMetin] = useState('')
  return (
    <div className="rounded-panel border border-accent-border bg-elevated p-3 text-[12px] shadow-popover">
      <p className="whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{onay.message}</p>
      {onay.options && onay.options.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {onay.options.map((o) => (
            <Tus key={o} onClick={() => onCevap(true, o)}>
              {o}
            </Tus>
          ))}
        </div>
      )}
      <div className="mt-2.5 flex gap-1.5">
        <input
          value={metin}
          onChange={(e) => setMetin(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && metin.trim()) onCevap(true, metin.trim())
          }}
          placeholder={t('Yanıtınızı yazın')}
          className={cn(GIRDI_SINIFI, 'min-w-0 flex-1')}
        />
        <Tus tur="birincil" disabled={!metin.trim()} onClick={() => onCevap(true, metin.trim())}>
          {t('Gönder')}
        </Tus>
        <Tus onClick={() => onCevap(false)}>{t('Atla')}</Tus>
      </div>
    </div>
  )
}

export default ApprovalCard
