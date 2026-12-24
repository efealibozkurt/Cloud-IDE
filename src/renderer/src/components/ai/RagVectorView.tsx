import { type ReactElement } from 'react'
import type { RagChunkSummary, SkillsInfoResult } from '@shared/types'
import { useT } from '../../i18n'
import { GIRDI_SINIFI, SECICI_SINIFI, Tus } from '../common/Tus'
import { RefreshIcon, CopyIcon, CheckIcon, SearchIcon } from './skillsIcons'
import { cn } from '../../utils/cn'

const AILELER: Array<{ id: string; ad: string }> = [
  { id: 'all', ad: 'Tüm kartlar' },
  { id: 'deneyap', ad: 'Deneyap' },
  { id: 'esp32', ad: 'ESP32' },
  { id: 'avr', ad: 'Arduino AVR' },
  { id: 'rp2040', ad: 'RP2040' },
  { id: 'stm32', ad: 'STM32' },
  { id: 'general', ad: 'Genel' }
]

const AILE_NOKTA: Record<string, string> = {
  deneyap: 'bg-status-err',
  esp32: 'bg-accent-text',
  avr: 'bg-accent',
  rp2040: 'bg-status-ok',
  stm32: 'bg-status-warn',
  general: 'bg-ink-muted'
}

export function RagVectorView({
  ragStatus,
  chunks,
  query,
  onQueryChange,
  familyFilter,
  onFamilyFilterChange,
  onReindex,
  reindexing,
  selectedChunk,
  onSelectChunk,
  kopyalaMetin,
  kopyalandi
}: {
  ragStatus?: SkillsInfoResult['rag']
  chunks: RagChunkSummary[]
  query: string
  onQueryChange: (q: string) => void
  familyFilter: string
  onFamilyFilterChange: (f: string) => void
  onReindex: () => void
  reindexing: boolean
  selectedChunk: RagChunkSummary | null
  onSelectChunk: (c: RagChunkSummary) => void
  kopyalaMetin: (text: string) => void
  kopyalandi: boolean
}): ReactElement {
  const t = useT()
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-hairline bg-chrome px-6 py-2.5 text-[12px]">
        <div className="flex flex-wrap items-center gap-3 text-ink-secondary">
          <span className="font-mono text-[11.5px] font-medium tabular-nums text-ink">
            {t('{n} kayıt', { n: ragStatus?.totalChunks ?? 0 })}
          </span>
          <span className="h-3 w-px bg-hairline" aria-hidden="true" />
          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-muted">
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                ragStatus?.modelLoaded ? 'bg-status-ok' : 'animate-pulse bg-status-warn'
              )}
              aria-hidden="true"
            />
            {ragStatus?.modelLoaded ? t('Anlamsal arama hazır') : t('Anlamsal arama yükleniyor, sözcük araması çalışıyor')}
          </span>
        </div>
        <Tus onClick={onReindex} disabled={reindexing} title={t('Kurulu kütüphaneleri ve örnekleri yeniden tarar')}>
          <RefreshIcon className={cn('h-3.5 w-3.5', reindexing && 'animate-spin')} />
          {reindexing ? t('Taranıyor…') : t('Kütüphaneleri yeniden tara')}
        </Tus>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="flex w-80 shrink-0 flex-col border-r border-hairline bg-surface">
          <div className="flex gap-2 border-b border-hairline p-2.5">
            <span className="relative min-w-0 flex-1">
              <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder={t('Ara: wifi, servo, imu…')}
                aria-label={t('Kayıtlarda ara')}
                className={cn(GIRDI_SINIFI, 'w-full pl-8')}
              />
            </span>
            <select
              value={familyFilter}
              onChange={(e) => onFamilyFilterChange(e.target.value)}
              aria-label={t('Kart ailesi')}
              className={cn(SECICI_SINIFI, 'w-28')}
            >
              {AILELER.map((a) => (
                <option key={a.id} value={a.id}>
                  {t(a.ad)}
                </option>
              ))}
            </select>
          </div>

          <ul className="min-h-0 flex-1 divide-y divide-hairline overflow-y-auto">
            {chunks.length === 0 ? (
              <li className="p-6 text-center text-[12px] text-ink-muted">{t('Aramanızla eşleşen kayıt yok.')}</li>
            ) : (
              chunks.map((c) => {
                const secili = selectedChunk?.id === c.id
                const nokta = AILE_NOKTA[(c.boardFamily || 'general').toLowerCase()] ?? AILE_NOKTA.general
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => onSelectChunk(c)}
                      className={cn(
                        'relative block w-full px-4 py-2.5 text-left transition-colors hover:bg-hover',
                        secili && 'bg-accent-soft'
                      )}
                    >
                      {secili && <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-r bg-accent" />}
                      <p className={cn('truncate text-[12.5px]', secili ? 'font-semibold text-ink' : 'font-medium text-ink-secondary')}>
                        {c.title}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-muted">
                        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', nokta)} aria-hidden="true" />
                        <span className="shrink-0 font-mono text-[10.5px]">{c.boardFamily || t('genel')}</span>
                        <span className="opacity-50">·</span>
                        <span className="truncate">{c.sourceOwner}</span>
                        {c.isCustom && (
                          <>
                            <span className="opacity-50">·</span>
                            <span className="shrink-0 text-accent-text">{t('sizin')}</span>
                          </>
                        )}
                      </p>
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </div>

        <div className="flex min-w-0 flex-1 flex-col bg-canvas">
          {selectedChunk ? (
            <>
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-hairline px-6 py-3.5">
                <div className="min-w-0">
                  <h3 className="truncate text-[13.5px] font-semibold text-ink">{selectedChunk.title}</h3>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted" title={selectedChunk.sourceFile}>
                    {selectedChunk.sourceOwner}
                    {selectedChunk.sourceFile ? ` · ${selectedChunk.sourceFile}` : ''}
                  </p>
                </div>
                <Tus onClick={() => void kopyalaMetin(selectedChunk.content)}>
                  {kopyalandi ? <CheckIcon className="h-3.5 w-3.5 text-status-ok" /> : <CopyIcon className="h-3.5 w-3.5 text-ink-muted" />}
                  {kopyalandi ? t('Kopyalandı') : t('Kopyala')}
                </Tus>
              </div>
              <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap bg-codeblock p-6 font-mono text-[12px] leading-[1.65] text-ink">
                {selectedChunk.content}
              </pre>
            </>
          ) : (
            <div className="flex h-full items-center justify-center text-[12px] text-ink-muted">{t('Soldan bir kayıt seçin.')}</div>
          )}
        </div>
      </div>
    </div>
  )
}
