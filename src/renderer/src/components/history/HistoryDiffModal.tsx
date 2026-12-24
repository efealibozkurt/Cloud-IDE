import { DiffEditor } from '@monaco-editor/react'
import type * as monaco from 'monaco-editor'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { X } from 'lucide-react'
import { useAppState } from '../../state/AppStateContext'
import { useT } from '../../i18n'
import { DEFAULT_EDITOR_THEME, type HistoryDiffFile } from '@shared/types'
import { cn } from '../../utils/cn'

interface HistoryDiffModalProps {
  baslik: string
  dosyalar: HistoryDiffFile[]
  onKapat: () => void
}

const DURUM_ETIKETI: Record<HistoryDiffFile['durum'], string> = {
  eklendi: 'yeni',
  silindi: 'silindi',
  degisti: 'değişti'
}

const DURUM_RENK: Record<HistoryDiffFile['durum'], string> = {
  eklendi: 'text-status-ok',
  silindi: 'text-status-err',
  degisti: 'text-status-warn'
}

function dilAl(ad: string): string {
  return /\.(ino|cpp|c|h|hpp)$/i.test(ad) ? 'cpp' : 'plaintext'
}

function HistoryDiffModal({ baslik, dosyalar, onKapat }: HistoryDiffModalProps): ReactElement {
  const t = useT()
  const { state } = useAppState()
  const [secili, setSecili] = useState(dosyalar[0]?.ad ?? '')
  const dosya = dosyalar.find((d) => d.ad === secili) ?? dosyalar[0]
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
      if (e.key === 'Escape') onKapat()
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [onKapat])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="cloud-modal-scrim fixed inset-0 z-[60] flex items-center justify-center p-5"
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
        aria-label={t('Sürüm karşılaştırma')}
        className="flex h-full max-h-[720px] w-full max-w-5xl flex-col overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-hairline bg-chrome px-4">
          <h2 className="truncate text-[13px] font-semibold tracking-[-0.01em] text-ink">{baslik}</h2>
          <button
            type="button"
            onClick={onKapat}
            aria-label={t('Kapat')}
            className="flex h-7 w-7 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </div>
        {dosyalar.length === 0 || !dosya ? (
          <div className="flex flex-1 items-center justify-center text-[12.5px] text-ink-muted">{t('Fark yok: dosyalar aynı.')}</div>
        ) : (
          <div className="flex min-h-0 flex-1">
            <ul className="w-52 shrink-0 divide-y divide-hairline overflow-y-auto border-r border-hairline bg-chrome">
              {dosyalar.map((d) => (
                <li key={d.ad}>
                  <button
                    type="button"
                    onClick={() => setSecili(d.ad)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[12px] transition-colors',
                      d.ad === dosya.ad ? 'bg-accent-soft font-medium text-ink' : 'text-ink-secondary hover:bg-hover hover:text-ink'
                    )}
                  >
                    <span className="truncate font-mono">{d.ad}</span>
                    <span className={cn('shrink-0 text-[10.5px] font-medium', DURUM_RENK[d.durum])}>{t(DURUM_ETIKETI[d.durum])}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="min-w-0 flex-1 bg-canvas">
              <DiffEditor
                original={dosya.eski}
                modified={dosya.yeni}
                language={dilAl(dosya.ad)}
                theme={tema}
                keepCurrentOriginalModel
                keepCurrentModifiedModel
                onMount={(editor) => {
                  modellerRef.current = editor.getModel()
                }}
                options={{ readOnly: true, renderSideBySide: true, minimap: { enabled: false }, scrollBeyondLastLine: false, fontSize: 13, automaticLayout: true }}
              />
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}

export default HistoryDiffModal
