import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { cokmeAdresleri, type CokmeCozumu } from '@shared/cokme'
import { useAppState } from '../../state/AppStateContext'
import { useT } from '../../i18n'
import { Tus } from '../common/Tus'

/** Seri çıktıda ESP çökmesi görünürse hatanın dosya ve satırını gösterir */
function CokmeSeridi({ satirlar }: { satirlar: string[] }): ReactElement | null {
  const t = useT()
  const { requestReveal } = useAppState()
  const [sonuc, setSonuc] = useState<CokmeCozumu | null>(null)
  const [calisiyor, setCalisiyor] = useState(false)

  // Yalnızca son satırlar: eski çökmeler ekranda kaldıkça şerit onları yeniden taramasın
  const son = useMemo(() => satirlar.slice(-200).map((s) => s.slice(0, 4000)), [satirlar])
  const anahtar = useMemo(() => cokmeAdresleri(son).join(' '), [son])

  useEffect(() => setSonuc(null), [anahtar])

  if (!anahtar) return null

  const coz = async (): Promise<void> => {
    setCalisiyor(true)
    try {
      setSonuc(await window.api.arduinoCli.decodeCrash(son))
    } catch (hata) {
      setSonuc({ kareler: [], neden: hata instanceof Error ? hata.message : String(hata) })
    } finally {
      setCalisiyor(false)
    }
  }

  return (
    <div role="status" className="shrink-0 border-t border-status-err-border bg-status-err-soft px-2.5 py-1.5 text-[11.5px]">
      <div className="flex items-center gap-2">
        <span className="flex-1 font-medium text-ink">{t('Kart çöktü.')}</span>
        <Tus className="h-6 text-[11px]" onClick={() => void coz()} disabled={calisiyor}>
          {calisiyor ? t('Çözülüyor…') : t('Çökme yerini bul')}
        </Tus>
      </div>
      {sonuc?.neden && <p className="mt-1 text-ink-secondary">{t(sonuc.neden)}</p>}
      {sonuc && sonuc.kareler.length > 0 && (
        <ul className="mt-1 max-h-28 overflow-y-auto">
          {sonuc.kareler.map((k, i) => (
            <li key={`${k.adres}-${i}`}>
              <button
                type="button"
                onClick={() => void requestReveal(k.dosya, k.satir)}
                title={k.dosya}
                className="w-full truncate rounded-control px-1 text-left font-mono text-[11px] text-ink-secondary hover:bg-hover hover:text-ink"
              >
                {k.dosya.split(/[\\/]/).pop()}:{k.satir} — {k.islev}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default CokmeSeridi
