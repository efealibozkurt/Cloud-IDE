import { useState, type ReactElement } from 'react'
import { Check, ChevronDown, ChevronRight, Circle, Loader2, RotateCcw } from 'lucide-react'
import type { AgentToolStep, ChatMessage } from '@shared/types'
import type { CanliAdim, CanliCalisma } from '../../state/AgentContext'
import { MarkdownRenderer } from './MarkdownRenderer'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'

const YAZMA_ARACLARI = new Set([
  'edit_file',
  'write_file',
  'create_sketch',
  'delete_file',
  'rename_file',
  'delete_sketch',
  'rename_sketch'
])

function Nokta({ durum }: { durum: 'calisiyor' | 'tamam' | 'hata' }): ReactElement {
  if (durum === 'calisiyor') {
    return <Loader2 className="h-3 w-3 shrink-0 animate-spin text-accent-text" />
  }
  return <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', durum === 'tamam' ? 'bg-status-ok' : 'bg-status-err')} />
}

function AdimSatiri({ label, durum, detail }: { label: string; durum: 'calisiyor' | 'tamam' | 'hata'; detail?: string }): ReactElement {
  return (
    <li className="flex min-w-0 items-center gap-2 py-0.5 text-[11.5px] text-ink-muted">
      <span className="flex w-3.5 justify-center">
        <Nokta durum={durum} />
      </span>
      <span className={cn('min-w-0 flex-1 truncate', durum === 'hata' ? 'text-status-err' : 'text-ink-secondary')} title={label}>
        {label}
      </span>
      {detail && <span className="shrink-0 font-mono text-[10.5px] text-ink-muted">{detail}</span>}
    </li>
  )
}

function AdimOzeti({ adimlar }: { adimlar: AgentToolStep[] }): ReactElement | null {
  const t = useT()
  const [acik, setAcik] = useState(false)
  if (adimlar.length === 0) return null
  const yazma = adimlar.filter((a) => YAZMA_ARACLARI.has(a.name) && a.ok).length
  const hata = adimlar.filter((a) => !a.ok).length
  const ozet = [t('{n} adım', { n: adimlar.length }), yazma ? t('{n} dosya değişti', { n: yazma }) : null, hata ? t('{n} hata', { n: hata }) : null]
    .filter(Boolean)
    .join(' · ')
  return (
    <div className="mb-2 text-[11.5px]">
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        className="inline-flex items-center gap-1 text-ink-muted transition-colors hover:text-ink"
        aria-expanded={acik}
      >
        {acik ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        <span>{acik ? t('Adımları gizle') : ozet}</span>
      </button>
      {acik && (
        <ul className="mt-1.5 border-l border-hairline pl-2.5">
          {adimlar.map((a) => (
            <AdimSatiri key={a.callId} label={a.label} durum={a.ok ? 'tamam' : 'hata'} detail={a.detail} />
          ))}
        </ul>
      )}
    </div>
  )
}

interface MesajProps {
  mesaj: ChatMessage
  onGeriAl: (mesajId: string) => void
  geriAlinabilir: boolean
}

export function MesajBaloncugu({ mesaj, onGeriAl, geriAlinabilir }: MesajProps): ReactElement {
  const t = useT()
  if (mesaj.rol === 'kullanici') {
    return (
      <div className="ml-6 min-w-0 rounded-panel border border-hairline bg-elevated px-3 py-2 text-[12.5px] leading-relaxed text-ink [overflow-wrap:anywhere]">
        {mesaj.images && mesaj.images.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {mesaj.images.map((img, i) => (
              <img
                key={`${mesaj.id}-img-${i}`}
                src={`data:${img.mimeType};base64,${img.base64}`}
                alt={img.name ?? t('Devre görseli')}
                className="h-16 w-16 rounded-control border border-hairline object-cover"
              />
            ))}
          </div>
        )}
        {mesaj.metin && <MarkdownRenderer content={mesaj.metin} />}
      </div>
    )
  }

  return (
    <div className="min-w-0 text-[12.5px] [overflow-wrap:anywhere]">
      {mesaj.toolSteps && <AdimOzeti adimlar={mesaj.toolSteps} />}
      {mesaj.isCompactedSummary && <p className="mb-1 text-[11px] text-ink-muted">{t('Önceki konuşmanın özeti')}</p>}
      <div className={mesaj.isError ? 'rounded-control border border-status-err bg-status-err-soft px-3 py-2' : ''}>
        <MarkdownRenderer content={mesaj.metin} />
      </div>
      {mesaj.checkpointId && (
        <div className="mt-2 text-[11.5px]">
          {mesaj.undone ? (
            <span className="text-ink-muted">{t('Değişiklikler geri alındı')}</span>
          ) : (
            <button
              type="button"
              onClick={() => onGeriAl(mesaj.id)}
              disabled={!geriAlinabilir}
              className="inline-flex items-center gap-1 font-medium text-ink-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
              title={t('Bu yanıttaki tüm dosya değişikliklerini geri al')}
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t('Değişiklikleri geri al')}</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Planlar({ plan }: { plan: CanliCalisma['plan'] }): ReactElement | null {
  if (plan.length === 0) return null
  return (
    <ul className="mb-2.5 divide-y divide-hairline rounded-control border border-hairline bg-inset px-3 py-1 text-[11.5px]">
      {plan.map((p, i) => (
        <li key={i} className={cn('flex min-w-0 items-start gap-2 py-1.5', p.done ? 'text-ink-muted line-through' : 'text-ink-secondary')}>
          {p.done ? (
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-ok" strokeWidth={2.3} />
          ) : (
            <Circle className="mt-1 h-2.5 w-2.5 shrink-0 text-ink-muted" />
          )}
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{p.text}</span>
        </li>
      ))}
    </ul>
  )
}

export function CanliGorunum({ calisma }: { calisma: CanliCalisma }): ReactElement {
  const t = useT()
  const [dusunceAcik, setDusunceAcik] = useState(false)
  const adimlar: CanliAdim[] = calisma.adimlar
  const gorunenAdimlar = adimlar.slice(-6)

  return (
    <div className="min-w-0 text-[12.5px] [overflow-wrap:anywhere]">
      <Planlar plan={calisma.plan} />
      {gorunenAdimlar.length > 0 && (
        <ul className="mb-2 text-[11.5px]">
          {adimlar.length > gorunenAdimlar.length && (
            <li className="py-0.5 pl-5 text-ink-muted">{t('{n} önceki adım', { n: adimlar.length - gorunenAdimlar.length })}</li>
          )}
          {gorunenAdimlar.map((a) => (
            <AdimSatiri key={a.callId} label={a.label} durum={a.durum} detail={a.detail} />
          ))}
        </ul>
      )}
      {calisma.dusunce && (
        <div className="mb-2 text-[11.5px]">
          <button
            type="button"
            onClick={() => setDusunceAcik((d) => !d)}
            className="inline-flex items-center gap-1 text-ink-muted transition-colors hover:text-ink"
            aria-expanded={dusunceAcik}
          >
            {dusunceAcik ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            <span>{dusunceAcik ? t('Düşünceyi gizle') : t('Düşünüyor…')}</span>
          </button>
          {dusunceAcik && (
            <p className="mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap border-l-2 border-hairline pl-3 text-[11px] leading-relaxed text-ink-muted">
              {calisma.dusunce}
            </p>
          )}
        </div>
      )}
      {calisma.metin && <MarkdownRenderer content={calisma.metin} />}
      <p className={cn('mt-1.5 text-[11px]', calisma.uyari ? 'text-status-warn' : 'text-ink-muted')}>{calisma.durum}</p>
    </div>
  )
}
