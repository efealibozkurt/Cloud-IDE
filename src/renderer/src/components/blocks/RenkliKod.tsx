import type { CSSProperties, ReactElement } from 'react'
import { kodParcalari, type KodParcasi } from './kodRenkleri'
import { RENKLER } from './blokRenkleri'

// Ton, yazı rengiyle karıştırılır: koyu temada açılır, açık temada koyulaşır ve ikisinde de okunur
const tonla = (renk: string): string => `color-mix(in srgb, ${renk} var(--kod-ton, 62%), var(--text-primary))`

function stil({ grup, renk }: KodParcasi): CSSProperties | undefined {
  if (renk) return { color: tonla(renk) }
  if (!grup) return undefined
  if (grup === 'yorum') return { color: 'var(--text-muted)', fontStyle: 'italic' }
  if (grup === 'sayi') return { color: tonla('#ff7a1a') }
  if (grup === 'yazi') return { color: tonla('#12b886') }
  return { color: tonla(RENKLER[grup]), fontWeight: 500 }
}

/** Tek satır kod; her komut blok menüsündeki kategorisinin rengindedir */
function RenkliKod({ satir, adRenkleri }: { satir: string; adRenkleri?: ReadonlyMap<string, string> }): ReactElement {
  return (
    <>
      {kodParcalari(satir, adRenkleri).map((p, i) => (
        <span key={i} style={stil(p)}>
          {p.metin}
        </span>
      ))}
    </>
  )
}

export default RenkliKod
