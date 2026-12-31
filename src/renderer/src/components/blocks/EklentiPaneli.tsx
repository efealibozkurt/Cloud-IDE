import { useMemo, useRef, useState, type ChangeEvent, type ReactElement } from 'react'
import { FileUp, Search } from 'lucide-react'
import { blokDosyasiOku } from '@shared/bloktanKod'
import { eklentiDosyasiOku, gecerliEklentiler, type Eklenti } from '@shared/eklenti'
import { useBasitMod } from '../../hooks/useBasitMod'
import { useAppState } from '../../state/AppStateContext'
import { useT } from '../../i18n'
import { ayniDosyaMi } from '../../utils/paths'
import { GIRDI_SINIFI, Tus } from '../common/Tus'
import { cn } from '../../utils/cn'
import EklentiListesi from './EklentiListesi'
import EklentiOnizleme from './EklentiOnizleme'
import { eklentileriBirlestir, eklentiSakla, useEklentiDeposu } from './eklentiDeposu'
import { useEklentiKurulumu } from './eklentiKurulumu'

/** Kütüphane panelindeki blok eklentileri; dosyadan yükleme yalnızca Gelişmiş moddadır */
function EklentiPaneli(): ReactElement {
  const t = useT()
  const basit = useBasitMod()
  const { tabs, activeTabPath } = useAppState().state.sketch
  const icerik = (tabs.find((s) => ayniDosyaMi(s.path, activeTabPath || '')) || tabs[0])?.content ?? ''
  const blokDosyasi = useMemo(() => blokDosyasiOku(icerik), [icerik])
  const projedekiler = gecerliEklentiler(blokDosyasi?.durum.eklentiler)
  const { yuklenenler } = useEklentiDeposu()
  const kurulum = useEklentiKurulumu()
  const [onizleme, setOnizleme] = useState<Eklenti | null>(null)
  const dosyaRef = useRef<HTMLInputElement>(null)
  const [arama, setArama] = useState('')
  const aranan = arama.trim().toLocaleLowerCase('tr-TR')
  const gosterilen = eklentileriBirlestir(projedekiler, basit ? [] : yuklenenler).filter((e) =>
    `${t(e.ad)} ${t(e.aciklama)}`.toLocaleLowerCase('tr-TR').includes(aranan)
  )

  const dosyaSecildi = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const dosya = e.target.files?.[0]
    // Aynı dosya düzeltilip yeniden seçilebilsin
    e.target.value = ''
    if (!dosya) return
    kurulum.setHata('')
    try {
      setOnizleme(eklentiDosyasiOku(await dosya.text(), yuklenenler))
    } catch (err) {
      kurulum.setHata(err instanceof Error ? err.message : String(err))
    }
  }

  const onayla = async (eklenti: Eklenti): Promise<void> => {
    if (!(await kurulum.kur(eklenti))) return
    setOnizleme(null)
    eklentiSakla(eklenti)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Yükleme düğmesi listenin üstünde durur; liste ne kadar uzarsa uzasın görünür kalır */}
      <div className="shrink-0 border-b border-hairline p-2">
        {basit ? (
          <p className="px-1 text-[11px] text-ink-muted">{t('Dosyadan eklenti yüklemek Gelişmiş modda.')}</p>
        ) : (
          <>
            <Tus onClick={() => dosyaRef.current?.click()} className="w-full" title={t('Kendi eklentin: .json tarif dosyası')}>
              <FileUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {t('Dosyadan eklenti yükle')}
            </Tus>
            <input ref={dosyaRef} type="file" accept=".json,application/json" hidden onChange={(e) => void dosyaSecildi(e)} />
          </>
        )}
        <div className="relative mt-2 flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
          <input
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            placeholder={t('Eklenti ara…')}
            aria-label={t('Eklenti ara')}
            className={cn(GIRDI_SINIFI, 'w-full pl-8')}
          />
        </div>
        {kurulum.hata && <p role="alert" className="px-1 pt-1.5 text-[11.5px] text-status-err">{kurulum.hata}</p>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {!blokDosyasi && (
          <p className="px-1 pt-2 text-[11.5px] leading-relaxed text-ink-muted">{t('Eklentinin bloklarını kullanmak için bir blok projesi aç.')}</p>
        )}
        {gosterilen.length > 0 ? (
          <EklentiListesi eklentiler={gosterilen} projedekiler={projedekiler} kurulum={kurulum} basit={basit} />
        ) : (
          <p className="px-1 pt-3 text-[11.5px] text-ink-muted">{t('“{arama}” ile eşleşen eklenti yok.', { arama: arama.trim() })}</p>
        )}
      </div>
      {onizleme && (
        <EklentiOnizleme
          eklenti={onizleme}
          kurulum={kurulum}
          onOnayla={() => void onayla(onizleme)}
          onKapat={() => setOnizleme(null)}
        />
      )}
    </div>
  )
}

export default EklentiPaneli
