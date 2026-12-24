import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactElement,
  type ReactNode
} from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '../utils/cn'

export type ToastTuru = 'basari' | 'hata' | 'bilgi'

interface ToastGirdisi {
  id: number
  tur: ToastTuru
  mesaj: string
}

interface ToastBaglami {
  toastGoster: (mesaj: string, tur?: ToastTuru) => void
}

const ToastContext = createContext<ToastBaglami | null>(null)

const TUR_STILI: Record<ToastTuru, string> = {
  basari: 'border-status-ok text-ink',
  hata: 'border-status-err text-ink',
  bilgi: 'border-strong text-ink'
}

/**
 * Uygulama genelinde `motion` animasyonlu kısa ömürlü bildirimler.
 * Durum yalnızca renkle değil, simgeyle de ayrıştırılır (WCAG 1.4.1).
 */
export function ToastProvider({ children }: { children: ReactNode }): ReactElement {
  const [toastlar, setToastlar] = useState<ToastGirdisi[]>([])
  const sayacRef = useRef(0)

  const kapat = useCallback((id: number) => {
    setToastlar((onceki) => onceki.filter((t) => t.id !== id))
  }, [])

  const toastGoster = useCallback((mesaj: string, tur: ToastTuru = 'bilgi') => {
    const id = ++sayacRef.current
    setToastlar((onceki) => [...onceki.slice(-3), { id, tur, mesaj }])
    setTimeout(() => {
      setToastlar((onceki) => onceki.filter((t) => t.id !== id))
    }, 5000)
  }, [])

  return (
    <ToastContext.Provider value={{ toastGoster }}>
      {children}
      <div
        role="region"
        aria-live="polite"
        aria-label="Bildirimler"
        className="pointer-events-none fixed bottom-9 right-4 z-[45] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
      >
        <AnimatePresence initial={false}>
          {toastlar.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                'pointer-events-auto flex max-h-40 items-start gap-2.5 overflow-y-auto rounded-[9px] border bg-elevated px-3 py-2.5 text-[12px] leading-snug shadow-popover [overflow-wrap:anywhere]',
                TUR_STILI[t.tur]
              )}
            >
              {t.tur === 'basari' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-ok" aria-hidden="true" />
              ) : t.tur === 'hata' ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-err" aria-hidden="true" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1">{t.mesaj}</span>
              <button
                type="button"
                onClick={() => kapat(t.id)}
                aria-label="Bildirimi kapat"
                className="shrink-0 rounded p-0.5 text-ink-muted transition-colors hover:bg-hover hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastBaglami {
  const baglam = useContext(ToastContext)
  if (!baglam) throw new Error('useToast, ToastProvider içinde kullanılmalıdır')
  return baglam
}
