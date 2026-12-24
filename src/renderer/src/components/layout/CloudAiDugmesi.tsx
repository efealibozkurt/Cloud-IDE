import type { ReactElement } from 'react'
import { useAgent } from '../../state/AgentContext'
import cloudIcon from '../../assets/icon.png'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'

interface CloudAiDugmesiProps {
  aktif: boolean
  onClick: () => void
}

/**
 * Üst çubuktaki Cloud AI tetikleyicisi.
 * `uiverse.io/SelfMadeSystem/weak-mole-88` tekniğinden uyarlandı:
 * sol sıcak amber (#ff8b3d) ve sağ Cloud mavisi (#0e7fc4 / #7cc4f0) çift kenar ışığı
 * orijinal `icon.png` logosunun doğal renk geçişiyle eşleşir; mor/menekşe kullanılmaz.
 * Boşta sakin sol-sıcak / sağ-mavi durur; hover veya çalışırken katmanlar yavaşça döner.
 */
function CloudAiDugmesi({ aktif, onClick }: CloudAiDugmesiProps): ReactElement {
  const t = useT()
  const agent = useAgent()
  const calisiyor = agent.calisiyor
  const onayBekliyor = Boolean(agent.calisma?.onay)

  return (
    <button
      type="button"
      data-tur="cloudai"
      onClick={onClick}
      aria-pressed={aktif}
      data-state={onayBekliyor ? 'warn' : calisiyor ? 'working' : aktif ? 'active' : 'idle'}
      title={
        onayBekliyor
          ? t('Cloud AI onayınızı bekliyor')
          : calisiyor
            ? t('Cloud AI çalışıyor — paneli aç/kapat')
            : t('Cloud AI asistanını aç/kapat')
      }
      className="cloud-ai-btn group relative ml-0.5 inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] p-[1.5px] outline-none transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] sm:w-auto"
    >
      {/* Dış ortam yansıması (sol sıcak amber / sağ Cloud mavisi) */}
      <span aria-hidden="true" className="cloud-ai-aura pointer-events-none absolute -inset-[2px] rounded-[11px]" />

      {/* Keskin 1.5px çift renkli çerçeve */}
      <span aria-hidden="true" className="cloud-ai-rim pointer-events-none absolute inset-0 overflow-hidden rounded-[9px]" />

      {/* Mat dokulu iç düğme yüzeyi */}
      <span
        className={cn(
          'cloud-ai-face relative z-10 inline-flex h-full w-full items-center justify-center whitespace-nowrap rounded-[7.5px] px-0 text-[12px] font-medium text-ink transition-colors duration-150 sm:gap-2 sm:px-2.5'
        )}
      >
        <img
          src={cloudIcon}
          alt=""
          aria-hidden="true"
          className="h-4 w-4 shrink-0 object-contain"
          draggable={false}
        />

        <span className="hidden tracking-[-0.01em] sm:inline">Cloud AI</span>

        {onayBekliyor ? (
          <>
            <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-status-warn sm:hidden" aria-hidden="true" />
            <span className="hidden items-center gap-1 text-[10.5px] font-medium text-status-warn sm:inline-flex" aria-label={t('Onay bekliyor')}>
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-status-warn" />
              {t('onay')}
            </span>
          </>
        ) : null}
      </span>
    </button>
  )
}

export default CloudAiDugmesi
