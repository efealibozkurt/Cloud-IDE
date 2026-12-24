import { useEffect, useRef, useState, type ReactElement } from 'react'
import { KART_TESTI_BAUD, kartTestiCoz, type KartTestSonucu } from '@shared/kartTesti'
import { seriCiktiAnalizEt } from '@shared/seriTeshis'
import { useAppState } from '../../state/AppStateContext'
import { useT } from '../../i18n'
import { Tus } from '../common/Tus'
import AracPenceresi from './AracPenceresi'

const DINLEME_SURESI = 25_000

type Asama = 'onay' | 'derleniyor' | 'yukleniyor' | 'dinleniyor' | 'bitti'

/** Sorun kodda mı kartta mı: bilinen sağlam bir program yükleyip kartın cevabını gösterir */
function KartTestiModal({ onClose }: { onClose: () => void }): ReactElement {
  const t = useT()
  const { state, efektifFqbnAl } = useAppState()
  const [asama, setAsama] = useState<Asama>('onay')
  const [sonuc, setSonuc] = useState<KartTestSonucu | null>(null)
  const [teshis, setTeshis] = useState<string[]>([])
  const [hata, setHata] = useState<string | null>(null)
  const iptalRef = useRef<(() => void) | null>(null)
  const fqbn = efektifFqbnAl()
  const port = state.arduinoCli.selectedPort

  useEffect(() => () => iptalRef.current?.(), [])

  const dinle = (hedef: string): Promise<void> =>
    new Promise((resolve) => {
      const satirlar: string[] = []
      let bitti = false
      const tamamla = (): void => {
        if (bitti) return
        bitti = true
        clearTimeout(zaman)
        birak()
        setTeshis(seriCiktiAnalizEt(satirlar))
        resolve()
      }
      const birak = window.api.serial.onData((parca) => {
        if (parca.port !== hedef) return
        satirlar.push(parca.data)
        const okunan = kartTestiCoz(satirlar)
        setSonuc(okunan)
        if (okunan?.bitti) tamamla()
      })
      const zaman = setTimeout(tamamla, DINLEME_SURESI)
      iptalRef.current = tamamla
    })

  const baslat = async (): Promise<void> => {
    if (!fqbn || !port) return
    setHata(null)
    setSonuc(null)
    setTeshis([])
    try {
      setAsama('derleniyor')
      const klasor = await window.api.arduinoCli.prepareBoardTest(fqbn)
      const derleme = await window.api.arduinoCli.compile(klasor, fqbn, crypto.randomUUID())
      if (!derleme.success) throw new Error(t('Test programı derlenemedi. Kart paketi kurulu mu?'))
      setAsama('yukleniyor')
      const yukleme = await window.api.arduinoCli.upload(klasor, fqbn, port, crypto.randomUUID())
      if (!yukleme.success) throw new Error(t('Test programı yüklenemedi. Kabloyu ve seçili portu kontrol edin.'))
      setAsama('dinleniyor')
      const bekle = dinle(port)
      // Yükleme sonrası USB portu birkaç saniye kaybolabilir
      for (let deneme = 1; ; deneme++) {
        try {
          await window.api.serial.open(port, KART_TESTI_BAUD)
          break
        } catch (h) {
          if (deneme >= 6) {
            iptalRef.current?.()
            throw h
          }
          await new Promise((r) => setTimeout(r, 1000))
        }
      }
      await bekle
    } catch (h) {
      setHata(h instanceof Error ? h.message : String(h))
    }
    setAsama('bitti')
  }

  const calisiyor = asama !== 'onay' && asama !== 'bitti'

  return (
    <AracPenceresi baslik={t('Kartımı test et')} onClose={onClose}>
      {asama === 'onay' && (
        <p className="mb-3">
          {t('Karttaki program silinir ve yerine kısa bir test programı yüklenir: LED, I2C taraması ve Wi-Fi taraması. Kendi kodunuzu sonra yeniden yükleyebilirsiniz.')}
        </p>
      )}
      {(!fqbn || !port) && <p className="mb-3 text-status-warn">{t('Önce üst çubuktan kartı ve portu seçin.')}</p>}
      {calisiyor && (
        <p role="status" className="mb-3 text-ink">
          {asama === 'derleniyor' ? t('Derleniyor…') : asama === 'yukleniyor' ? t('Yükleniyor…') : t('Karttan sonuç bekleniyor…')}
        </p>
      )}
      {hata && <p className="mb-3 text-status-err">{hata}</p>}
      {sonuc && (
        <dl className="mb-3 space-y-2">
          {sonuc.cip && <Satir ad={t('Çip')}>{sonuc.cip}</Satir>}
          {sonuc.led !== undefined && (
            <Satir ad="LED">{sonuc.led ? t('Karta bakın: LED üç kez yanıp sönmeli.') : t('Bu kartta tanımlı bir LED yok.')}</Satir>
          )}
          {sonuc.i2c && (
            <Satir ad="I2C">{sonuc.i2c.length ? sonuc.i2c.join(', ') : t('Bağlı cihaz bulunamadı.')}</Satir>
          )}
          {sonuc.wifi && (
            <Satir ad="Wi-Fi">
              {sonuc.wifi.sayi > 0 ? (
                <>
                  <span>{t('Kart {sayi} ağ görüyor. Ağınız listede yoksa 5 GHz olabilir; kart yalnızca 2.4 GHz görür.', { sayi: sonuc.wifi.sayi })}</span>
                  <ul className="mt-1 font-mono text-[11px]">
                    {sonuc.wifi.aglar.map((a, i) => (
                      <li key={i}>
                        {a.ad || t('(gizli ağ)')} <span className="text-ink-muted">{a.sinyal} dBm</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <span className="text-status-err">{t('Hiç ağ görünmüyor: anten, besleme ya da kart ayarı sorunlu olabilir.')}</span>
              )}
            </Satir>
          )}
        </dl>
      )}
      {teshis.map((s) => (
        <p key={s} className="mb-2 text-status-warn">{s}</p>
      ))}
      {asama === 'bitti' && !hata && (
        <p className="mb-3 font-medium text-ink">
          {sonuc?.bitti
            ? t('Kart çalışıyor. Kendi kodunuzda sorun sürüyorsa büyük ihtimalle koddadır.')
            : sonuc
              ? t('Test yarıda kaldı: {adim} adımında takıldı.', { adim: sonuc.adim === 'wifi' ? 'Wi-Fi' : 'I2C' })
              : t('Karttan cevap gelmedi. Portu kontrol edin, karttaki sıfırlama düğmesine basıp testi yineleyin.')}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Tus onClick={onClose}>{t('Kapat')}</Tus>
        {!calisiyor && (
          <Tus tur="birincil" onClick={() => void baslat()} disabled={!fqbn || !port}>
            {asama === 'bitti' ? t('Yeniden dene') : t('Testi başlat')}
          </Tus>
        )}
      </div>
    </AracPenceresi>
  )
}

function Satir({ ad, children }: { ad: string; children: ReactElement | string }): ReactElement {
  return (
    <div className="flex gap-3">
      <dt className="w-12 shrink-0 font-medium text-ink">{ad}</dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  )
}

export default KartTestiModal
