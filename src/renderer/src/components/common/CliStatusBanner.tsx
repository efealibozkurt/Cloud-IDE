import type { ReactElement } from 'react'
import { AlertTriangle, ExternalLink, FolderSearch, RotateCw } from 'lucide-react'
import { ARDUINO_CLI_DOWNLOAD_URL } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import { useT } from '../../i18n'
import { Tus } from './Tus'

/** arduino-cli bulunamadığında görünen sakin, eyleme geçirilebilir uyarı şeridi. */
function CliStatusBanner(): ReactElement | null {
  const t = useT()
  const { state, browseForCliPath, yenidenDenearduinoCli } = useAppState()
  const durum = state.arduinoCli.status

  if (!durum || durum.found) return null

  return (
    <div
      role="alert"
      className="flex shrink-0 flex-wrap items-center gap-2.5 border-b border-status-warn bg-status-warn-soft px-3 py-1.5 text-[12px] text-ink"
    >
      <AlertTriangle className="h-4 w-4 shrink-0 text-status-warn" aria-hidden="true" />
      <span className="min-w-0 flex-1">{durum.message ? t(durum.message) : t('arduino-cli bulunamadı.')}</span>
      <div className="flex shrink-0 items-center gap-1.5">
        <Tus onClick={() => void browseForCliPath()}>
          <FolderSearch className="h-3.5 w-3.5" aria-hidden="true" />
          {t('arduino-cli yolunu seç')}
        </Tus>
        <Tus onClick={() => void yenidenDenearduinoCli()}>
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          {t('Yeniden dene')}
        </Tus>
        <a
          href={ARDUINO_CLI_DOWNLOAD_URL}
          onClick={(e) => {
            e.preventDefault()
            window.open(ARDUINO_CLI_DOWNLOAD_URL)
          }}
          className="inline-flex h-7 items-center gap-1.5 rounded-control border border-strong bg-surface px-2.5 text-[11.5px] font-medium text-ink transition-colors hover:bg-hover"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          {t('İndirme sayfası')}
        </a>
      </div>
    </div>
  )
}

export default CliStatusBanner
