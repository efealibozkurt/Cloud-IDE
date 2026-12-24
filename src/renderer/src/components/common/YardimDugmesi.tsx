import type { ReactElement } from 'react'
import { CircleHelp } from 'lucide-react'
import { useYardim } from '../../state/HelpContext'
import { useT } from '../../i18n'
import type { YardimKonuId } from '../help/yardimKonulari'

/** Bölüm başlıklarının yanına konan küçük yardım düğmesi: ilgili konuyu açar. */
export function YardimDugmesi({ konu, baslik = 'Bu bölüm nasıl kullanılır?' }: { konu: YardimKonuId; baslik?: string }): ReactElement {
  const { yardimAc } = useYardim()
  const t = useT()
  return (
    <button
      type="button"
      onClick={() => yardimAc(konu)}
      aria-label={t(baslik)}
      title={t(baslik)}
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-control text-ink-muted transition-colors duration-150 hover:bg-hover hover:text-ink"
    >
      <CircleHelp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
    </button>
  )
}
