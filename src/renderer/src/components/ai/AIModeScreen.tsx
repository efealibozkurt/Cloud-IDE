import { useEffect, useState, type ReactElement } from 'react'
import {
  ArrowUp,
  ArrowUpRight,
  Brain,
  Bug,
  Monitor,
  Settings2,
  Thermometer,
  Wifi,
  X,
  Zap
} from 'lucide-react'
import { useToast } from '../../state/ToastContext'
import { useT } from '../../i18n'
import { DotPattern } from '../ui/DotPattern'
import { BorderBeam } from '../ui/BorderBeam'
import cloudIcon from '../../assets/icon.png'
import { cn } from '../../utils/cn'

const GECIS_SURESI_MS = 380

export interface AIModeOrigin {
  x: number
  y: number
}

interface AIModeScreenProps {
  origin: AIModeOrigin | null
  onClose: () => void
}

type YanitModu = 'hizli' | 'kaliteli'

interface Oneri {
  metin: string
  Ikon: typeof Zap
}

const ONERILER: Oneri[] = [
  { metin: 'Blink LED örneği oluştur', Ikon: Zap },
  { metin: 'Bu derleme hatasını açıkla', Ikon: Bug },
  { metin: 'DHT11 sensöründen sıcaklık oku', Ikon: Thermometer },
  { metin: 'WiFi ile veri gönderen kod yaz', Ikon: Wifi },
  { metin: 'Servo motoru açıyla kontrol et', Ikon: Settings2 },
  { metin: 'OLED ekrana metin yazdır', Ikon: Monitor }
]
const ONERILER_DONGU = [...ONERILER, ...ONERILER]

/**
 * Tam ekran "AI ile Geliştir" gelecek vizyonu önizlemesi.
 * Tel kafes süslemeler ve çoklu rozetler kaldırıldı; yalnızca radyal maskeli
 * `DotPattern`, `Bricolage Grotesque` başlık, sakin Cloud mavisi `BorderBeam`
 * giriş kutusu ve hover'da duran öneri şeridi (manuel Pause düğmesi yok).
 */
function AIModeScreen({ origin, onClose }: AIModeScreenProps): ReactElement {
  const { toastGoster } = useToast()
  const t = useT()
  const [mod, setMod] = useState<YanitModu>('kaliteli')
  const [prompt, setPrompt] = useState('')
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const ilkKare = requestAnimationFrame(() => {
      const ikinciKare = requestAnimationFrame(() => setVisible(true))
      return () => cancelAnimationFrame(ikinciKare)
    })
    return () => cancelAnimationFrame(ilkKare)
  }, [])

  const kapat = (): void => {
    setVisible(false)
    setTimeout(onClose, GECIS_SURESI_MS)
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') kapat()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const gonder = (): void => {
    if (!prompt.trim()) return
    toastGoster(t('AI ile geliştirme yakında geliyor. Bu ekran bir önizlemedir.'), 'bilgi')
  }

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-canvas text-ink transition-[opacity,transform] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
        visible ? 'scale-100 opacity-100' : 'scale-[0.94] opacity-0'
      )}
      style={{ transformOrigin: origin ? `${origin.x}px ${origin.y}px` : '50% 50%' }}
    >
      <DotPattern spacing={24} radius={1.05} className="opacity-[0.36]" />

      {/* Başlık çevresi sade okunabilirlik katmanı — mor/sıcak neon yok */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 52% 40% at 50% 42%, var(--bg-canvas) 0%, transparent 78%)'
        }}
      />

      <button
        type="button"
        onClick={kapat}
        title={t('Kapat (Esc)')}
        aria-label={t('Kapat')}
        className="absolute right-6 top-6 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-strong bg-elevated text-ink-secondary shadow-popover transition-[color,background-color] duration-150 hover:bg-hover hover:text-ink"
      >
        <X className="h-4 w-4" strokeWidth={1.85} />
      </button>

      <div className="relative z-10 flex w-full flex-col items-center gap-7 px-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-hairline bg-elevated px-3 py-1 text-[11.5px] font-medium text-ink-secondary shadow-sm">
            <img src={cloudIcon} alt="" className="h-3.5 w-3.5 object-contain" draggable={false} />
            <span>{t('Önizleme')} · Cloud AI</span>
          </div>

          <h1 className="max-w-3xl font-display text-[clamp(2.2rem,5.2vw,4.25rem)] font-semibold leading-[1.04] tracking-[-0.03em] text-ink">
            {t('Hayalindekini yaz.')}
          </h1>
          <p className="max-w-md text-[13.5px] leading-relaxed text-ink-muted">
            {t('Devre şemasından pin bağlantılarına ve derlemeye kadar uçtan uca donanım geliştirme önizlemesi.')}
          </p>
        </div>

        <div className="relative flex h-[62px] w-[min(660px,92vw)] items-center rounded-full border border-strong bg-elevated px-2 shadow-modal">
          <BorderBeam duration={4.5} borderWidth={1.5} />
          <div className="relative z-10 flex w-full items-center">
            <div className="flex items-center gap-1 pl-1">
              <ModToggleButton aktif={mod === 'hizli'} etiket={t('Hızlı')} onClick={() => setMod('hizli')}>
                <Zap className="h-3.5 w-3.5" strokeWidth={2} />
              </ModToggleButton>
              <ModToggleButton aktif={mod === 'kaliteli'} etiket={t('Kaliteli')} onClick={() => setMod('kaliteli')}>
                <Brain className="h-3.5 w-3.5" strokeWidth={1.9} />
              </ModToggleButton>
            </div>

            <div className="mx-2.5 h-5 w-px bg-hairline" />

            <input
              autoFocus
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') gonder()
              }}
              placeholder={t('Bir şeyler yaz...')}
              className="h-full flex-1 border-0 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-muted focus:outline-none focus-visible:outline-none"
            />

            <button
              type="button"
              onClick={gonder}
              title={t('Gönder')}
              aria-label={t('Gönder')}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow-keycap transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-95"
            >
              <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.2} />
            </button>
          </div>
        </div>

        <div
          className="relative w-full max-w-[880px] overflow-hidden"
          style={{
            maskImage: 'linear-gradient(to right, transparent, black 10%, black 90%, transparent)',
            WebkitMaskImage: 'linear-gradient(to right, transparent, black 10%, black 90%, transparent)'
          }}
        >
          <div className="ai-suggestions-marquee flex w-max gap-3 py-1">
            {ONERILER_DONGU.map(({ metin, Ikon }, i) => (
              <button
                key={`${metin}-${i}`}
                type="button"
                onClick={() => setPrompt(t(metin))}
                className="group flex w-[224px] shrink-0 flex-col gap-3 rounded-panel border border-hairline bg-surface p-4 text-left transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5 hover:border-strong hover:bg-elevated"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-8 w-8 items-center justify-center rounded-control bg-accent-soft text-accent-text">
                    <Ikon className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-ink-muted opacity-0 transition-opacity duration-150 group-hover:opacity-100" />
                </div>
                <span className="text-[13px] font-medium leading-snug text-ink">{t(metin)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

interface ModToggleButtonProps {
  aktif: boolean
  etiket: string
  onClick: () => void
  children: ReactElement
}

function ModToggleButton({ aktif, etiket, onClick, children }: ModToggleButtonProps): ReactElement {
  return (
    <button
      type="button"
      title={etiket}
      onClick={onClick}
      aria-pressed={aktif}
      className={cn(
        'flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-[background-color,color] duration-150',
        aktif ? 'bg-accent text-white shadow-sm' : 'text-ink-muted hover:bg-hover hover:text-ink'
      )}
    >
      {children}
      <span>{etiket}</span>
    </button>
  )
}

export default AIModeScreen
