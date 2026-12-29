import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { BookOpen, ChevronRight, Cpu, Search, Sparkles } from 'lucide-react'
import type { ExampleGroup, ExampleItem } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'

interface ExamplesMenuProps {
  onClose: () => void
}

/**
 * Kurulu kütüphanelerin ve kart platformlarının örnek sketch'lerini arayıp açan popover.
 */
function ExamplesMenu({ onClose }: ExamplesMenuProps): ReactElement {
  const t = useT()
  const { openExample, selectFqbn, setBoardOption } = useAppState()
  const [gruplar, setGruplar] = useState<ExampleGroup[] | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [arama, setArama] = useState('')

  useEffect(() => {
    let iptalEdildi = false
    window.api.arduinoCli
      .listExamples()
      .then((sonuc) => {
        if (!iptalEdildi) setGruplar(sonuc)
      })
      .catch((h) => {
        if (!iptalEdildi) setHata(h instanceof Error ? h.message : t('Örnekler yüklenemedi'))
      })
    return () => {
      iptalEdildi = true
    }
  }, [t])

  const filtrelenmis = useMemo(() => {
    if (!gruplar) return []
    const q = arama.trim().toLowerCase()
    if (!q) return gruplar
    return gruplar
      .map((g) => ({
        ...g,
        examples: g.examples.filter(
          (o) => o.name.toLowerCase().includes(q) || g.ownerName.toLowerCase().includes(q)
        )
      }))
      .filter((g) => g.examples.length > 0)
  }, [gruplar, arama])

  const demoGruplari = filtrelenmis.filter((g) => g.source === 'demo')
  const kutuphaneGruplari = filtrelenmis.filter((g) => g.source === 'library')
  const cekirdekGruplari = filtrelenmis.filter((g) => g.source === 'core')
  const aramaAktif = arama.trim().length > 0

  const secildi = (ornek: ExampleItem): void => {
    void openExample(ornek.folderPath, ornek.name)
    if (ornek.fqbn) {
      selectFqbn(ornek.fqbn)
      for (const [anahtar, deger] of Object.entries(ornek.boardOptions ?? {})) {
        void setBoardOption(ornek.fqbn, anahtar, deger)
      }
    }
    onClose()
  }

  return (
    <motion.div
      role="menu"
      aria-label={t('Örnekler')}
      initial={{ opacity: 0, y: -4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.98 }}
      transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
      className="absolute left-0 top-full z-50 mt-2 w-80 origin-top-left overflow-hidden rounded-[10px] border border-strong bg-elevated shadow-popover"
    >
      <div className="relative border-b border-hairline p-2">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
        <input
          autoFocus
          value={arama}
          onChange={(e) => setArama(e.target.value)}
          placeholder={t('Örnek ara...')}
          aria-label={t('Örnek ara...')}
          className="h-8 w-full rounded-control border border-hairline bg-inset pl-8 pr-2.5 text-[12px] text-ink outline-none placeholder:text-ink-muted focus:border-accent-text"
        />
      </div>
      <div className="max-h-96 overflow-y-auto p-1.5 text-[12px]">
        {!gruplar && !hata && (
          <div className="space-y-1.5 p-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-6 animate-pulse rounded bg-hover" />
            ))}
          </div>
        )}
        {hata && <div className="p-3 text-center text-status-err">{hata}</div>}
        {gruplar && filtrelenmis.length === 0 && (
          <div className="p-4 text-center text-ink-muted">
            {aramaAktif ? t('Eşleşen örnek yok') : t('Kurulu kütüphane/kart örneği yok')}
          </div>
        )}
        {demoGruplari.length > 0 && (
          <div className="mb-1.5">
            <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-ink-muted">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {t('Demolar')}
            </div>
            {demoGruplari.map((g) => (
              <ExampleGroupItem key={`demo-${g.ownerName}`} grup={g} zorlaAcik={aramaAktif} onSelect={secildi} />
            ))}
          </div>
        )}
        {kutuphaneGruplari.length > 0 && (
          <div className="mb-1.5">
            <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-ink-muted">
              <BookOpen className="h-3 w-3" aria-hidden="true" />
              {t('Kütüphanelerim')}
            </div>
            {kutuphaneGruplari.map((g) => (
              <ExampleGroupItem key={`library-${g.ownerName}`} grup={g} zorlaAcik={aramaAktif} onSelect={secildi} />
            ))}
          </div>
        )}
        {cekirdekGruplari.length > 0 && (
          <div>
            <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-ink-muted">
              <Cpu className="h-3 w-3" aria-hidden="true" />
              {t('Kart Örnekleri')}
            </div>
            {cekirdekGruplari.map((g) => (
              <ExampleGroupItem
                key={`core-${g.coreName}-${g.ownerName}`}
                grup={g}
                zorlaAcik={aramaAktif}
                onSelect={secildi}
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  )
}

interface ExampleGroupItemProps {
  grup: ExampleGroup
  zorlaAcik: boolean
  onSelect: (ornek: ExampleItem) => void
}

function ExampleGroupItem({ grup, zorlaAcik, onSelect }: ExampleGroupItemProps): ReactElement {
  const [acik, setAcik] = useState(false)
  const gosterilecekAcik = zorlaAcik || acik

  return (
    <div>
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        className="flex w-full items-center gap-1.5 rounded-control px-2 py-1.5 text-left text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
      >
        <ChevronRight className={cn('h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform duration-150', gosterilecekAcik && 'rotate-90')} />
        <span className="truncate font-medium">{grup.ownerName}</span>
        {grup.source === 'core' && grup.coreName && (
          <span className="ml-auto shrink-0 truncate pl-1 font-mono text-[11px] text-ink-muted">{grup.coreName}</span>
        )}
      </button>
      {gosterilecekAcik && (
        <div className="ml-3.5 border-l border-hairline pl-2">
          {grup.examples.map((o) => (
            <button
              key={o.folderPath}
              type="button"
              role="menuitem"
              onClick={() => onSelect(o)}
              title={o.aciklama ?? o.name}
              className="block w-full truncate rounded-control px-2 py-1 text-left text-ink-muted transition-colors hover:bg-hover hover:text-ink"
            >
              {o.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default ExamplesMenu
