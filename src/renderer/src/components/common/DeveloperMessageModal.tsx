import { useEffect, useState, type CSSProperties, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { ArrowUpRight, Globe, X } from 'lucide-react'
import cloudIcon from '../../assets/icon.png'
import { surumAdiBul } from '@shared/surumAdlari'
import { Tus } from './Tus'
import { useT } from '../../i18n'

interface DeveloperMessageModalProps {
  onClose: () => void
}

interface SocialLink {
  id: string
  name: string
  url: string
  label: string
  icon: () => ReactElement
}

const SOSYAL_MEDYA_BAGLANTILARI: SocialLink[] = [
  { id: 'github', name: 'GitHub', url: 'https://github.com/efealibozkurt/Cloud-IDE', label: 'efealibozkurt/Cloud-IDE', icon: GithubIcon },
  { id: 'linkedin', name: 'LinkedIn', url: 'https://www.linkedin.com/in/efealibozkurt', label: 'Efe Ali Bozkurt', icon: LinkedinIcon },
  { id: 'twitter', name: 'X', url: 'https://x.com/EfeAliBozkurt_', label: '@EfeAliBozkurt_', icon: XTwitterIcon },
  { id: 'instagram', name: 'Instagram', url: 'https://instagram.com/efealibozkurt', label: '@efealibozkurt', icon: InstagramIcon },
  { id: 'youtube', name: 'YouTube', url: 'https://youtube.com/@efealibozkurt', label: '@efealibozkurt', icon: YoutubeIcon },
  { id: 'website', name: 'Web sitesi', url: 'https://efealibozkurt.com.tr', label: 'efealibozkurt.com.tr', icon: WebsiteIcon }
]

export const DEVELOPER_MESSAGE_STORAGE_KEY = 'cloud_ide_hide_developer_modal'

const MEKTUP_YAZISI: CSSProperties = { fontFamily: "Georgia, 'Palatino Linotype', 'Book Antiqua', Cambria, serif" }

/**
 * Açılışta gösterilen geliştirici notu. Orijinal Türkçe mektup ve imza korunur;
 * renk paleti Cloud IDE tasarım sistemiyle (`--bg-chrome`, `--bg-surface`, Cloud mavisi) uyumludur.
 */
function DeveloperMessageModal({ onClose }: DeveloperMessageModalProps): ReactElement {
  const t = useT()
  const [birDahaGosterme, setBirDahaGosterme] = useState(false)
  const [surum, setSurum] = useState('0.1.8')

  useEffect(() => {
    window.api.app.getVersion().then(setSurum).catch(() => undefined)
  }, [])

  const kapat = (): void => {
    if (birDahaGosterme) {
      try {
        localStorage.setItem(DEVELOPER_MESSAGE_STORAGE_KEY, 'true')
      } catch {
        // depolama kapalıysa yine kapanır
      }
    }
    onClose()
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') kapat()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [birDahaGosterme])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) kapat()
      }}
    >
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.14 }}
        className="cloud-modal-scrim pointer-events-none fixed inset-0"
      />
      <motion.div
        initial={{ opacity: 1, scale: 0.98, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gelistirici-notu-baslik"
        className="relative isolate flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-modal border border-strong bg-surface text-ink shadow-modal"
      >
        <button
          type="button"
          onClick={kapat}
          title={t('Kapat (Esc)')}
          aria-label={t('Kapat')}
          className="absolute right-3.5 top-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink"
        >
          <X className="h-4 w-4" strokeWidth={1.85} />
        </button>

        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <aside className="shrink-0 border-b border-hairline bg-chrome p-6 sm:w-60 sm:border-b-0 sm:border-r">
            <div className="flex items-center gap-3 sm:block">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-modal border border-hairline bg-elevated shadow-popover">
                <img src={cloudIcon} alt="Cloud IDE" className="h-9 w-9 object-contain" draggable={false} />
              </span>
              <div className="sm:mt-4">
                <p className="text-[17px] leading-tight text-ink" style={MEKTUP_YAZISI}>
                  Efe Ali Bozkurt
                </p>
                <p className="mt-0.5 text-[12px] text-ink-muted">{t('Cloud IDE’nin yapımcısı')}</p>
              </div>
            </div>

            <p
              className="mt-4 inline-flex items-center gap-1.5 rounded-control border border-hairline bg-elevated px-2.5 py-1 font-mono text-[11px] tabular-nums text-ink-secondary"
              title={t('Uygulamanın şu anki sürümü')}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-status-ok" aria-hidden="true" />
              <span>v{surum} · {surumAdiBul(surum).ad}</span>
            </p>

            <ul className="mt-6 hidden space-y-0.5 sm:block">
              {SOSYAL_MEDYA_BAGLANTILARI.map((b) => {
                const Ikon = b.icon
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => window.open(b.url, '_blank')}
                      title={`${b.name}: ${b.label}`}
                      className="group flex w-full items-center gap-2.5 rounded-control px-2 py-1.5 text-left text-ink-muted transition-colors hover:bg-hover hover:text-ink"
                    >
                      <Ikon />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12px] font-medium text-ink-secondary group-hover:text-ink">{t(b.name)}</span>
                        <span className="block truncate font-mono text-[10.5px] text-ink-muted">{b.label}</span>
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                  </li>
                )
              })}
            </ul>
          </aside>

          <div className="min-h-0 flex-1 overflow-y-auto px-8 py-7">
            <h2 id="gelistirici-notu-baslik" className="text-[26px] leading-tight text-ink" style={MEKTUP_YAZISI}>
              {t('Merhaba,')}
            </h2>

            <div className="mt-4 max-w-[58ch] space-y-4 text-[15px] leading-[1.75] text-ink-secondary" style={MEKTUP_YAZISI}>
              <p>
                {t('Yapay zekâ sayesinde artık kodlama ve gömülü sistem bilmeyen insanların da aklındaki fiziksel projeleri yapabileceğine inanıyorum. Cloud IDE’yi bu düşünceyle geliştirdim: donanım ve yazılım önündeki teknik engellerin kalkması için.')}
              </p>
              <p>
                {t('Fikir geçen yıldan kalma, ama uygulamanın kendisi son bir ayın yoğun çalışmasıyla çıktı. Bu sürümde kendi içinde gelen derleyici, kartınızı tanıyan bir yapay zekâ asistanı ve kütüphane bilginizi tarayan yerel bir bilgi tabanı var.')}
              </p>
              <blockquote className="border-l-2 border-accent py-0.5 pl-4 text-[16.5px] italic text-ink">
                {t('Yapay zekâ ile artık her şeyi yapabilirsiniz, ama en önemli olan şey hâlâ sizin yönlendirmeniz ve özgünlüğünüz.')}
              </blockquote>
              <p>{t('İyi kullanmalar. Geri bildirimleriniz bir sonraki sürümleri şekillendiriyor.')}</p>
            </div>

            <p className="mt-5 text-[21px] italic text-accent-text" style={MEKTUP_YAZISI}>
              — Efe
            </p>

            <div className="mt-8 border-t border-hairline pt-5">
              <h3 className="text-[11.5px] font-semibold text-ink-muted">{t('Sürüm durumu')}</h3>
              <ol className="relative mt-3 space-y-4 pl-6 before:absolute before:bottom-1 before:left-[5px] before:top-1.5 before:w-px before:bg-hairline">
                <li className="relative">
                  <span className="absolute -left-6 top-1 h-[11px] w-[11px] rounded-full border-2 border-status-ok bg-surface" />
                  <p className="text-[12px] font-semibold text-status-ok">{t('Şimdi')}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-ink-muted">
                    {t('Yerleşik Arduino CLI, çoklu yapay zekâ sağlayıcısı (Gemini, OpenAI, Claude, DeepSeek, Kimi, NVIDIA, Ollama, LM Studio), kod düzenleyip derleyebilen asistan ve yerel bilgi tabanı.')}
                  </p>
                </li>
                <li className="relative">
                  <span className="absolute -left-6 top-1 h-[11px] w-[11px] rounded-full border-2 border-dashed border-strong bg-surface" />
                  <p className="text-[12px] font-semibold text-ink-secondary">{t('Sırada')}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-ink-muted">
                    {t('Devre şemasından pin bağlantılarına ve donanım testine kadar uçtan uca yapay zekâ destekli geliştirme modu.')}
                  </p>
                </li>
              </ol>
            </div>

            <ul className="mt-6 flex flex-wrap gap-x-4 gap-y-1 text-[12px] sm:hidden">
              {SOSYAL_MEDYA_BAGLANTILARI.map((b) => (
                <li key={b.id}>
                  <button
                    type="button"
                    onClick={() => window.open(b.url, '_blank')}
                    className="text-ink-muted underline-offset-2 hover:text-ink hover:underline"
                  >
                    {t(b.name)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-hairline bg-chrome px-6 py-3">
          <label className="flex cursor-pointer items-center gap-2 text-[12px] text-ink-muted transition-colors hover:text-ink">
            <input
              type="checkbox"
              checked={birDahaGosterme}
              onChange={(e) => setBirDahaGosterme(e.target.checked)}
              className="h-3.5 w-3.5 cursor-pointer accent-accent"
            />
            {t('Açılışta bir daha gösterme')}
          </label>
          <Tus tur="birincil" onClick={kapat} className="h-8 px-5 text-[12.5px]">
            {t('Başlayalım')}
          </Tus>
        </div>
      </motion.div>
    </div>
  )
}

function GithubIcon(): ReactElement {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  )
}

function LinkedinIcon(): ReactElement {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  )
}

function XTwitterIcon(): ReactElement {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

function InstagramIcon(): ReactElement {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  )
}

function YoutubeIcon(): ReactElement {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.5 12 3.5 12 3.5s-7.505 0-9.377.55a3.016 3.016 0 0 0-2.122 2.136C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.55 9.376.55 9.376.55s7.505 0 9.377-.55a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  )
}

function WebsiteIcon(): ReactElement {
  return <Globe className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
}

export default DeveloperMessageModal
