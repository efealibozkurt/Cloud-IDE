import { type ReactElement } from 'react'
import type { CustomSkill } from '@shared/types'
import { useT } from '../../i18n'
import { Tus } from '../common/Tus'
import { Alert } from '../ui/Alert'
import { FolderOpenIcon, RefreshIcon, PlusSmallIcon, CopyIcon, CheckIcon, TrashIcon } from './skillsIcons'
import { cn } from '../../utils/cn'

const AILELER: Array<{ id: string; ad: string }> = [
  { id: 'general', ad: 'Tüm kartlar' },
  { id: 'deneyap', ad: 'Deneyap' },
  { id: 'esp32', ad: 'ESP32' },
  { id: 'avr', ad: 'Arduino AVR' },
  { id: 'rp2040', ad: 'RP2040' },
  { id: 'stm32', ad: 'STM32' }
]

const girdiSinifi =
  'w-full rounded-control border border-hairline bg-inset px-2.5 py-1.5 text-[12px] text-ink placeholder:text-ink-muted transition-[border-color] duration-150 focus:border-accent-text'

export function CustomMarkdownSkillsView({
  skills,
  skillsDirectory,
  selectedSkill,
  onSelectSkill,
  isAdding,
  onToggleAdd,
  title,
  onTitleChange,
  boardFamily,
  onBoardFamilyChange,
  type,
  onTypeChange,
  content,
  onContentChange,
  saving,
  onSave,
  onDelete,
  onOpenFolder,
  onRefresh,
  kopyalaMetin,
  kopyalandi
}: {
  skills: CustomSkill[]
  skillsDirectory: string
  selectedSkill: CustomSkill | null
  onSelectSkill: (s: CustomSkill) => void
  isAdding: boolean
  onToggleAdd: () => void
  title: string
  onTitleChange: (v: string) => void
  boardFamily: string
  onBoardFamilyChange: (v: string) => void
  type: 'snippet' | 'rule'
  onTypeChange: (v: 'snippet' | 'rule') => void
  content: string
  onContentChange: (v: string) => void
  saving: boolean
  onSave: () => void
  onDelete: (id: string) => void
  onOpenFolder: () => void
  onRefresh: () => void
  kopyalaMetin: (text: string) => void
  kopyalandi: boolean
}): ReactElement {
  const t = useT()
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-hairline bg-chrome px-6 py-2.5 text-[12px]">
        <p className="min-w-0 truncate font-mono text-[11px] text-ink-muted" title={skillsDirectory}>
          {t('Dosyalar')}: {skillsDirectory || t('skills klasörü')}
        </p>
        <div className="flex shrink-0 items-center gap-1.5">
          <Tus onClick={onOpenFolder}>
            <FolderOpenIcon className="h-3.5 w-3.5 text-ink-muted" />
            {t('Klasörü aç')}
          </Tus>
          <Tus onClick={onRefresh}>
            <RefreshIcon className="h-3.5 w-3.5 text-ink-muted" />
            {t('Yenile')}
          </Tus>
          <Tus tur={isAdding ? 'ikincil' : 'birincil'} onClick={onToggleAdd}>
            {!isAdding && <PlusSmallIcon className="h-3.5 w-3.5" />}
            {isAdding ? t('Vazgeç') : t('Yeni kural')}
          </Tus>
        </div>
      </div>

      {isAdding ? (
        <div className="min-h-0 flex-1 overflow-y-auto bg-canvas p-6">
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-[11.5px] font-medium text-ink-muted sm:col-span-3">
                {t('Başlık')}
                <input
                  type="text"
                  value={title}
                  onChange={(e) => onTitleChange(e.target.value)}
                  placeholder={t('Örn. BMP280 sıcaklık sensörü')}
                  className={cn(girdiSinifi, 'mt-1')}
                />
              </label>
              <label className="block text-[11.5px] font-medium text-ink-muted">
                {t('Hangi kartlar için')}
                <select value={boardFamily} onChange={(e) => onBoardFamilyChange(e.target.value)} className={cn(girdiSinifi, 'mt-1')}>
                  {AILELER.map((a) => (
                    <option key={a.id} value={a.id}>
                      {t(a.ad)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-[11.5px] font-medium text-ink-muted sm:col-span-2">
                {t('Tür')}
                <select value={type} onChange={(e) => onTypeChange(e.target.value as 'snippet' | 'rule')} className={cn(girdiSinifi, 'mt-1')}>
                  <option value="snippet">{t('Kod örneği: gerektiğinde aranır')}</option>
                  <option value="rule">{t('Kural: her zaman yönerge olarak verilir')}</option>
                </select>
              </label>
            </div>

            <label className="block text-[11.5px] font-medium text-ink-muted">
              {type === 'snippet' ? t('Örnek kod') : t('Kural metni')}
              <textarea
                value={content}
                onChange={(e) => onContentChange(e.target.value)}
                placeholder={
                  type === 'snippet'
                    ? '#include <Adafruit_BMP280.h>\nvoid setup() { }'
                    : t('Örn. Pin tanımlarında const int yerine constexpr kullan.')
                }
                rows={10}
                className={cn(girdiSinifi, 'mt-1 font-mono leading-relaxed')}
              />
            </label>

            <Alert tur="info">{t('Kaydedince skills klasörüne .md dosyası olarak yazılır.')}</Alert>

            <div className="flex justify-end gap-2">
              <Tus onClick={onToggleAdd}>{t('Vazgeç')}</Tus>
              <Tus tur="birincil" onClick={onSave} disabled={!title.trim() || !content.trim() || saving}>
                {saving ? t('Kaydediliyor…') : t('Kaydet')}
              </Tus>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <ul className="w-80 shrink-0 divide-y divide-hairline overflow-y-auto border-r border-hairline bg-surface">
            {skills.length === 0 ? (
              <li className="p-6 text-[12px] leading-relaxed text-ink-muted">
                {t('Henüz kuralınız yok. “Yeni kural” ile ekleyebilir ya da skills klasörüne doğrudan .md dosyası bırakabilirsiniz.')}
              </li>
            ) : (
              skills.map((s) => {
                const secili = selectedSkill?.id === s.id
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => onSelectSkill(s)}
                      className={cn(
                        'relative block w-full px-4 py-2.5 text-left transition-colors hover:bg-hover',
                        secili && 'bg-accent-soft'
                      )}
                    >
                      {secili && <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-r bg-accent" />}
                      <p className={cn('truncate text-[12.5px]', secili ? 'font-semibold text-ink' : 'font-medium text-ink-secondary')}>
                        {s.title}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-muted">
                        <span
                          className={cn(
                            'h-1.5 w-1.5 shrink-0 rounded-full',
                            s.type === 'snippet' ? 'bg-status-ok' : 'bg-accent-text'
                          )}
                          aria-hidden="true"
                        />
                        <span>{s.type === 'snippet' ? t('Kod örneği') : t('Kural')}</span>
                        <span className="opacity-50">·</span>
                        <span className="truncate">{t(AILELER.find((a) => a.id === s.boardFamily)?.ad ?? s.boardFamily)}</span>
                      </p>
                    </button>
                  </li>
                )
              })
            )}
          </ul>

          <div className="flex min-w-0 flex-1 flex-col bg-canvas">
            {selectedSkill ? (
              <>
                <div className="flex shrink-0 items-start justify-between gap-3 border-b border-hairline px-6 py-3.5">
                  <div className="min-w-0">
                    <h3 className="truncate text-[13.5px] font-semibold text-ink">{selectedSkill.title}</h3>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted">{selectedSkill.fileName || `${selectedSkill.title}.md`}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Tus onClick={() => void kopyalaMetin(selectedSkill.content)}>
                      {kopyalandi ? <CheckIcon className="h-3.5 w-3.5 text-status-ok" /> : <CopyIcon className="h-3.5 w-3.5 text-ink-muted" />}
                      {kopyalandi ? t('Kopyalandı') : t('Kopyala')}
                    </Tus>
                    <Tus
                      tur="tehlike"
                      onClick={() => {
                        if (window.confirm(t('“{ad}” silinsin mi? .md dosyası da kaldırılır.', { ad: selectedSkill.title }))) onDelete(selectedSkill.id)
                      }}
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                      {t('Sil')}
                    </Tus>
                  </div>
                </div>
                <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap bg-codeblock p-6 font-mono text-[12px] leading-[1.65] text-ink">
                  {selectedSkill.content}
                </pre>
              </>
            ) : (
              <div className="flex h-full items-center justify-center text-[12px] text-ink-muted">{t('Soldan bir kural seçin.')}</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
