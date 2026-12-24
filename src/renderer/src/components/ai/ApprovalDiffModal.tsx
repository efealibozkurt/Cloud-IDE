import { DiffEditor } from '@monaco-editor/react'
import type * as monaco from 'monaco-editor'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { Columns2, Rows2, X } from 'lucide-react'
import { DEFAULT_EDITOR_THEME, type AgentDiffPreview } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import { useT } from '../../i18n'
import { Tus } from '../common/Tus'
import { cn } from '../../utils/cn'

interface ApprovalDiffModalProps {
  diff: AgentDiffPreview
  eklenen: number
  silinen: number
  onKapat: () => void
  onCevap: (approved: boolean) => void
}

function dosyaAdi(yol: string): string {
  return yol.replace(/\\/g, '/').split('/').pop() ?? yol
}

function dilAl(ad: string): string {
  if (/\.(json)$/i.test(ad)) return 'json'
  if (/\.(ino|cpp|c|h|hpp)$/i.test(ad)) return 'cpp'
  return 'plaintext'
}

/**
 * Agent onay kartından açılan tam ekran Monaco `DiffEditor` görünümü.
 * Yan yana / satır içi karşılaştırma geçişi ve doğrudan Uygula / Reddet denetimi sunar.
 */
function ApprovalDiffModal({ diff, eklenen, silinen, onKapat, onCevap }: ApprovalDiffModalProps): ReactElement {
  const t = useT()
  const { state } = useAppState()
  const [yanYana, setYanYana] = useState(true)
  const tema = state.settings?.editorTheme ?? DEFAULT_EDITOR_THEME

  const modellerRef = useRef<monaco.editor.IDiffEditorModel | null>(null)
  useEffect(
    () => () => {
      const modeller = modellerRef.current
      modellerRef.current = null
      setTimeout(() => {
        modeller?.original.dispose()
        modeller?.modified.dispose()
      }, 0)
    },
    []
  )

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onKapat()
      }
    }
    window.addEventListener('keydown', tus, true)
    return () => window.removeEventListener('keydown', tus, true)
  }, [onKapat])

  const ad = dosyaAdi(diff.filePath)

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="cloud-modal-scrim fixed inset-0 z-[70] flex items-center justify-center p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onKapat()
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label={t('Değişiklik karşılaştırma')}
        className="flex h-full max-h-[760px] w-full max-w-6xl flex-col overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        <div className="flex h-11 shrink-0 items-center gap-3 border-b border-hairline bg-chrome px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <h2 className="truncate text-[13px] font-semibold tracking-[-0.01em] text-ink">
              {diff.isNew ? t('Yeni dosya önizleme') : t('Değişiklik karşılaştırma')}
            </h2>
            <span className="truncate rounded-control border border-hairline bg-elevated px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
              {ad}
            </span>
            <span className="shrink-0 font-mono text-[11px] tabular-nums">
              <span className="text-status-ok">+{eklenen}</span>{' '}
              <span className="text-status-err">−{silinen}</span>
            </span>
          </div>

          <div role="group" aria-label={t('Görünüm')} className="flex gap-0.5 rounded-control border border-hairline bg-inset p-0.5">
            <button
              type="button"
              onClick={() => setYanYana(true)}
              aria-pressed={yanYana}
              className={cn(
                'flex h-6 items-center gap-1 rounded-[4px] px-2 text-[11px] font-medium transition-colors',
                yanYana ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink-secondary'
              )}
            >
              <Columns2 className="h-3 w-3" strokeWidth={1.8} />
              <span>{t('Yan yana')}</span>
            </button>
            <button
              type="button"
              onClick={() => setYanYana(false)}
              aria-pressed={!yanYana}
              className={cn(
                'flex h-6 items-center gap-1 rounded-[4px] px-2 text-[11px] font-medium transition-colors',
                !yanYana ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink-secondary'
              )}
            >
              <Rows2 className="h-3 w-3" strokeWidth={1.8} />
              <span>{t('Satır içi')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onKapat}
            aria-label={t('Kapat')}
            className="flex h-7 w-7 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </div>

        <div className="min-h-0 flex-1 bg-canvas">
          <DiffEditor
            original={diff.before}
            modified={diff.after}
            language={dilAl(ad)}
            theme={tema}
            keepCurrentOriginalModel
            keepCurrentModifiedModel
            onMount={(editor) => {
              modellerRef.current = editor.getModel()
            }}
            options={{
              readOnly: true,
              renderSideBySide: yanYana,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              fontSize: state.settings?.editorFontSize ?? 13,
              automaticLayout: true
            }}
          />
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-hairline bg-chrome px-4 py-2.5">
          <span className="truncate font-mono text-[11px] text-ink-muted">{diff.filePath}</span>
          <div className="flex shrink-0 items-center gap-1.5">
            <Tus
              onClick={() => {
                onKapat()
                onCevap(false)
              }}
            >
              {t('Reddet')}
            </Tus>
            <Tus
              tur="birincil"
              onClick={() => {
                onKapat()
                onCevap(true)
              }}
            >
              {t('Uygula')}
            </Tus>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default ApprovalDiffModal
