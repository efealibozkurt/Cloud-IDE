import { useState, type ReactElement } from 'react'
import { Check, ChevronDown, ChevronRight, Circle, FileCode2, Loader2, RotateCcw, Wrench, X } from 'lucide-react'
import type { AgentToolStep, ChatMessage } from '@shared/types'
import type { CanliAdim, CanliCalisma } from '../../state/AgentContext'
import { MarkdownRenderer } from './MarkdownRenderer'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'

const YAZMA_ARACLARI = new Set([
  'edit_file',
  'write_file',
  'create_sketch',
  'write_blocks',
  'delete_file',
  'rename_file',
  'delete_sketch',
  'rename_sketch'
])

function Nokta({ durum }: { durum: 'calisiyor' | 'tamam' | 'hata' }): ReactElement {
  if (durum === 'calisiyor') {
    return <Loader2 className="h-3 w-3 shrink-0 animate-spin text-accent-text" />
  }
  return durum === 'tamam' ? (
    <Check className="h-3 w-3 shrink-0 text-status-ok" strokeWidth={2.6} />
  ) : (
    <X className="h-3 w-3 shrink-0 text-status-err" strokeWidth={2.6} />
  )
}

/** "Düzenlendi: demo/demo.ino" etiketini eylem ve hedef olarak ayırır */
function etiketAyir(label: string): [string, string | null] {
  const i = label.indexOf(': ')
  return i > 0 ? [label.slice(0, i), label.slice(i + 2)] : [label, null]
}

function AdimSatiri({ label, durum, detail }: { label: string; durum: 'calisiyor' | 'tamam' | 'hata'; detail?: string }): ReactElement {
  const [eylem, hedef] = etiketAyir(label)
  return (
    <li className="flex min-w-0 items-center gap-2 py-0.5 text-[11.5px] text-ink-muted">
      <span className="flex w-3.5 justify-center">
        <Nokta durum={durum} />
      </span>
      <span className={cn('min-w-0 flex-1 truncate', durum === 'hata' ? 'text-status-err' : 'text-ink-muted')} title={label}>
        {eylem}
        {hedef && <span className={cn('ml-1.5 font-mono text-[11px]', durum !== 'hata' && 'text-ink-secondary')}>{hedef}</span>}
      </span>
      {detail && <span className="shrink-0 font-mono text-[11px] text-ink-muted">{detail}</span>}
    </li>
  )
}

function AdimOzeti({ adimlar }: { adimlar: AgentToolStep[] }): ReactElement | null {
  const t = useT()
  const [acik, setAcik] = useState(false)
  if (adimlar.length === 0) return null
  return (
    <div className="mb-2 text-[11.5px]">
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        className="inline-flex items-center gap-1 text-ink-muted transition-colors hover:text-ink"
        aria-expanded={acik}
      >
        {acik ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        <span>{acik ? t('Adımları gizle') : t('{n} adım', { n: adimlar.length })}</span>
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

/** Bir yanıtın projede bıraktığı iz: değişen dosyalar ve son derleme/yükleme sonucu */
function sonucCikar(adimlar: AgentToolStep[]): { dosyalar: Array<[string, string]>; derleme: { ok: boolean; yukleme: boolean } | null } {
  const dosyalar = new Map<string, string>()
  let derleme: { ok: boolean; yukleme: boolean } | null = null
  for (const a of adimlar) {
    if (YAZMA_ARACLARI.has(a.name) && a.ok) {
      const [eylem, hedef] = etiketAyir(a.label)
      if (hedef) dosyalar.set(hedef, eylem)
      derleme = null // sonradan değişen kod için eski sonuç geçersiz
    } else if (a.name === 'compile') {
      derleme = { ok: a.ok, yukleme: false }
    } else if (a.name === 'upload' || a.name === 'ota_upload') {
      derleme = { ok: a.ok, yukleme: true }
    }
  }
  return { dosyalar: [...dosyalar], derleme }
}

const KART_DUGMESI =
  'inline-flex items-center gap-1 rounded-control px-1.5 py-0.5 font-medium text-ink-secondary transition-colors hover:enabled:bg-hover hover:enabled:text-ink disabled:cursor-not-allowed disabled:opacity-45'

function SonucKarti({ mesaj, onGeriAl, geriAlinabilir, onDosyaAc, onDuzelt }: MesajProps): ReactElement | null {
  const t = useT()
  const { dosyalar, derleme } = sonucCikar(mesaj.toolSteps ?? [])
  if (dosyalar.length === 0 && !derleme && !mesaj.checkpointId) return null
  const sonuc = mesaj.undone ? null : derleme
  const altSatir = sonuc || mesaj.checkpointId

  return (
    <div className="mt-2.5 divide-y divide-hairline overflow-hidden rounded-panel border border-hairline bg-elevated text-[11.5px]">
      {dosyalar.map(([yol, eylem]) => (
        <button
          key={yol}
          type="button"
          onClick={() => onDosyaAc(yol)}
          title={t('{ad} dosyasını aç', { ad: yol })}
          className="flex w-full min-w-0 items-center gap-2 px-2.5 py-1.5 text-left transition-colors hover:bg-hover"
        >
          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-ink-muted" strokeWidth={1.8} />
          <span className={cn('min-w-0 flex-1 truncate font-mono text-[11px] text-ink', mesaj.undone && 'line-through opacity-60')}>
            {yol.slice(yol.lastIndexOf('/') + 1)}
          </span>
          <span className="shrink-0 text-ink-muted">{eylem}</span>
        </button>
      ))}
      {altSatir && (
        <div
          className={cn(
            'flex min-h-[30px] flex-wrap items-center gap-x-2 gap-y-1 px-2.5 py-1',
            sonuc && (sonuc.ok ? 'bg-status-ok-soft' : 'bg-status-err-soft')
          )}
        >
          {sonuc && (
            <span className={cn('inline-flex items-center gap-1.5 font-semibold', sonuc.ok ? 'text-status-ok' : 'text-status-err')}>
              <Nokta durum={sonuc.ok ? 'tamam' : 'hata'} />
              {sonuc.yukleme ? (sonuc.ok ? t('Karta yüklendi') : t('Yüklenemedi')) : sonuc.ok ? t('Derlendi') : t('Derlenemedi')}
            </span>
          )}
          <span className="ml-auto inline-flex items-center gap-0.5">
            {sonuc && !sonuc.ok && onDuzelt && (
              <button type="button" onClick={onDuzelt} className={KART_DUGMESI}>
                <Wrench className="h-3 w-3" />
                {t('Hatayı düzelt')}
              </button>
            )}
            {mesaj.checkpointId &&
              (mesaj.undone ? (
                <span className="text-ink-muted">{t('Değişiklikler geri alındı')}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => onGeriAl(mesaj.id)}
                  disabled={!geriAlinabilir}
                  className={KART_DUGMESI}
                  title={t('Bu yanıttaki tüm dosya değişikliklerini geri al')}
                >
                  <RotateCcw className="h-3 w-3" />
                  {t('Geri al')}
                </button>
              ))}
          </span>
        </div>
      )}
    </div>
  )
}

interface MesajProps {
  mesaj: ChatMessage
  onGeriAl: (mesajId: string) => void
  geriAlinabilir: boolean
  onDosyaAc: (yol: string) => void
  /** Yalnızca son yanıtta verilir: başarısız derlemeyi asistana düzelttirir */
  onDuzelt?: () => void
}

export function MesajBaloncugu(props: MesajProps): ReactElement {
  const { mesaj } = props
  const t = useT()
  if (mesaj.rol === 'kullanici') {
    return (
      <div className="ml-auto w-fit min-w-0 max-w-[88%] rounded-[10px] rounded-br-[3px] border border-accent-border bg-accent-soft px-3 py-2 text-[12.5px] leading-relaxed text-ink [overflow-wrap:anywhere] [&_p]:text-ink">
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
      <SonucKarti {...props} />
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
            <span>{dusunceAcik ? t('Düşünceyi gizle') : calisma.metin ? t('Düşünceyi göster') : t('Düşünüyor…')}</span>
          </button>
          {dusunceAcik && (
            <p className="mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap border-l-2 border-hairline pl-3 text-[11px] leading-relaxed text-ink-muted">
              {calisma.dusunce}
            </p>
          )}
        </div>
      )}
      {calisma.metin && <MarkdownRenderer content={calisma.metin} />}
      <p className={cn('mt-2 flex items-center gap-2 text-[11px]', calisma.uyari ? 'text-status-warn' : 'text-ink-muted')}>
        <span className={cn('h-1.5 w-1.5 shrink-0 animate-pulse rounded-full', calisma.uyari ? 'bg-status-warn' : 'bg-accent-text')} aria-hidden="true" />
        {calisma.durum}
      </p>
    </div>
  )
}
