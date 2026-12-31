import { type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { TriangleAlert, X } from 'lucide-react'
import { eklentiBasligi, type Eklenti } from '@shared/eklenti'
import { useT } from '../../i18n'
import { EklentiSimgeKutusu } from './EklentiListesi'
import type { EklentiKurulumu } from './eklentiKurulumu'

interface Props {
  eklenti: Eklenti
  kurulum: EklentiKurulumu
  onOnayla: () => void
  onKapat: () => void
}

/**
 * Dosyadan yüklenen eklentinin onay penceresi: ne kurulacağı ve hangi kodun üretileceği ekranda yazar.
 * Yan panel dar olduğu için pencere gövdeye açılır.
 */
function EklentiOnizleme({ eklenti, kurulum, onOnayla, onKapat }: Props): ReactElement {
  const t = useT()
  const eksik = kurulum.eksikMi(eklenti)
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4" onClick={onKapat}>
      <div
        role="dialog"
        aria-label={eklenti.ad}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-[560px] max-w-full flex-col overflow-hidden rounded-[10px] border border-strong bg-elevated shadow-popover"
      >
        <header className="flex items-start gap-3 border-b border-hairline px-4 py-3">
          <EklentiSimgeKutusu eklenti={eklenti} />
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold leading-tight tracking-[-0.015em] text-ink">{eklenti.ad}</h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">{eklenti.aciklama}</p>
          </div>
          <button
            type="button"
            onClick={onKapat}
            aria-label={t('Kapat')}
            title={t('Kapat')}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-control text-ink-muted hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </header>

        <div className="min-h-0 select-text space-y-3 overflow-auto px-4 py-3 text-[12px] text-ink">
          <p className="flex gap-2 rounded-control border border-status-warn bg-status-warn-soft px-2.5 py-2">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-warn" strokeWidth={2} aria-hidden="true" />
            {t('Doğrulanmamış eklenti: Cloud IDE ekibi incelemedi. Yalnızca güvendiğin kaynaktan gelen dosyayı ekle; kütüphane ve aşağıdaki kod karta yüklenir.')}
          </p>
          <p>
            {eksik
              ? t('Kurulacak kütüphane: {kutuphane}', { kutuphane: kurulum.kutuphaneAdi(eklenti) })
              : t('Kütüphane zaten kurulu: {kutuphane}', { kutuphane: kurulum.kutuphaneAdi(eklenti) })}
          </p>
          <ul className="divide-y divide-hairline border-y border-hairline">
            {eklenti.komutlar.map((k) => (
              <li key={k.ad} className="flex justify-between gap-3 py-1.5">
                <span>{k.blok}</span>
                <span className="shrink-0 font-mono text-[11px] text-ink-muted">{k.ad}</span>
              </li>
            ))}
          </ul>
          <div>
            <p className="mb-1 font-medium">{t('Üretilecek C++ kodu')}</p>
            <pre className="max-h-44 overflow-auto rounded-control bg-inset p-2 font-mono text-[11px] leading-[1.6]">
              {eklentiBasligi(eklenti)}
            </pre>
          </div>
        </div>

        {kurulum.hata && <p className="border-t border-hairline px-4 py-2 text-[11.5px] text-status-err">{kurulum.hata}</p>}
        <footer className="flex justify-end gap-2 border-t border-hairline px-4 py-2.5 text-[12px]">
          <button type="button" onClick={onKapat} className="rounded-control px-2.5 py-1 text-ink-secondary hover:bg-hover">
            {t('Vazgeç')}
          </button>
          <button
            type="button"
            disabled={!kurulum.hazir || kurulum.kurulan !== null}
            onClick={onOnayla}
            className="rounded-control bg-accent px-3 py-1 font-medium text-white hover:bg-accent-hover disabled:opacity-60"
          >
            {kurulum.kurulan ? t('Kuruluyor…') : eksik ? t('Kütüphaneyi kur ve ekle') : t('Ekle')}
          </button>
        </footer>
      </div>
    </div>,
    document.body
  )
}

export default EklentiOnizleme
