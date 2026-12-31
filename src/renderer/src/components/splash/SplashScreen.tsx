import { useEffect, useState, type ReactElement } from 'react'
import { surumAdiBul } from '@shared/surumAdlari'
import Astronot from './Astronot'
import cloudIcon from '../../assets/icon.png'
import { cevir, useT } from '../../i18n'
import { cn } from '../../utils/cn'

const KAPANIS_SURESI_MS = 480
const SON_BEKLEME_MS = 400
const ADIM_ARALIGI_MS = 380
const HAZIR_ADIM_ARALIGI_MS = 180

const DURUMLAR = [
  'Derleyici hazırlanıyor',
  'Kartlar ve portlar taranıyor',
  'Ayarlar ve proje geçmişi yükleniyor',
  'Arayüz başlatılıyor',
  'Hazır'
]
const SON_ADIM = DURUMLAR.length - 1
/** Her adımda ufuk çizgisinin ne kadarının dolduğu. */
const ILERLEME = [0.12, 0.38, 0.62, 0.84, 1]

/** Gezegen ufku: 960×220'lik kutu pencere genişliğine yayılır, yüksekliği sabit kalır. */
const UFUK = 'M-80 560Q480 372 1040 560'

// Her açılışta aynı gökyüzü: basit sabit dizi
const YILDIZLAR = (() => {
  let tohum = 11
  const rastgele = (): number => (tohum = (tohum * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 120 }, () => ({
    x: `${(rastgele() * 100).toFixed(2)}%`,
    y: `${(rastgele() * 100).toFixed(2)}%`,
    r: rastgele() < 0.08 ? 1.3 : 0.7,
    opaklik: Number((0.1 + rastgele() * 0.45).toFixed(2))
  }))
})()

interface SplashScreenProps {
  hazir: boolean
  onTamamlandi: () => void
  surum?: string
}

/**
 * Açılış ekranı "Yörünge": yıldızlı zemin, yükleme çubuğunun yerini tutan gezegen
 * ufku ve uzakta süzülen astronot.
 */
function SplashScreen({ hazir, onTamamlandi, surum }: SplashScreenProps): ReactElement {
  const t = useT()
  const [adim, setAdim] = useState(0)
  const [basladi, setBasladi] = useState(false)
  const [kapaniyor, setKapaniyor] = useState(false)
  const tamam = adim >= SON_ADIM

  useEffect(() => {
    const kare = requestAnimationFrame(() => setBasladi(true))
    return () => cancelAnimationFrame(kare)
  }, [])

  // Uygulama hazır olana dek son adımdan bir önceki adımda bekler
  useEffect(() => {
    if (tamam || (!hazir && adim >= SON_ADIM - 1)) return
    const zamanlayici = setTimeout(() => setAdim((a) => a + 1), hazir ? HAZIR_ADIM_ARALIGI_MS : ADIM_ARALIGI_MS)
    return () => clearTimeout(zamanlayici)
  }, [adim, hazir, tamam])

  useEffect(() => {
    if (!tamam) return
    const baslat = setTimeout(() => setKapaniyor(true), SON_BEKLEME_MS)
    return () => clearTimeout(baslat)
  }, [tamam])

  useEffect(() => {
    if (!kapaniyor) return
    const bitir = setTimeout(onTamamlandi, KAPANIS_SURESI_MS)
    return () => clearTimeout(bitir)
  }, [kapaniyor, onTamamlandi])

  return (
    <div
      role="status"
      aria-label={t('Cloud IDE başlatılıyor')}
      className={cn(
        'acilis fixed inset-0 z-[60] select-none overflow-hidden transition-opacity duration-[480ms] ease-out motion-reduce:transition-none',
        kapaniyor ? 'opacity-0' : 'opacity-100'
      )}
    >
      <svg className="acilis-gok pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        {YILDIZLAR.map((y) => (
          <circle key={`${y.x}-${y.y}`} cx={y.x} cy={y.y} r={y.r} fill="#fff" opacity={y.opaklik} />
        ))}
      </svg>

      <svg
        viewBox="0 380 960 220"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[220px] w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="acilis-ufuk" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="960" y2="0">
            <stop offset="0" stopColor="#22c3f3" />
            <stop offset="0.55" stopColor="#b184f5" />
            <stop offset="1" stopColor="#ff9d93" />
          </linearGradient>
        </defs>
        <path className="acilis-gezegen" d={`${UFUK}V620H-80Z`} />
        <g fill="none" stroke="url(#acilis-ufuk)">
          <path d={UFUK} strokeWidth="46" opacity="0.06" />
          <path d={UFUK} strokeWidth="16" opacity="0.14" />
          <path
            d={UFUK}
            strokeWidth="2"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={basladi ? 1 - ILERLEME[adim] : 1}
            className="transition-[stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none"
          />
        </g>
      </svg>

      <div className="acilis-suzulen pointer-events-none absolute">
        <Astronot className="acilis-astronot block h-auto w-full" />
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center pb-[13vh]">
        <p
          className={cn(
            'acilis-marka flex items-center font-sans font-semibold leading-none tracking-[-0.05em] text-ink',
            'transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none',
            basladi ? 'translate-y-0 opacity-100' : 'translate-y-2.5 opacity-0'
          )}
        >
          <img src={cloudIcon} alt="" className="h-[0.98em] w-[0.98em]" />
          <span>Cloud IDE</span>
        </p>
        <p
          className={cn(
            'mt-7 text-[23px] leading-tight text-ink-secondary transition-opacity duration-700 motion-reduce:transition-none',
            adim >= 1 ? 'opacity-100' : 'opacity-0'
          )}
        >
          {t('Herkes için IDE')}
        </p>
      </div>

      <p className="absolute inset-x-0 bottom-[82px] text-center text-[13px] text-ink-secondary" aria-live="polite">
        {cevir(DURUMLAR[adim])}
      </p>
      <p className="absolute inset-x-0 bottom-[42px] text-center text-[12.5px] text-ink-muted">
        {t('Efe Ali Bozkurt tarafından geliştirildi')}
      </p>
      {surum && (
        <p className="absolute inset-x-0 bottom-5 text-center text-[11.5px] text-ink-muted opacity-80">
          v{surum} {surumAdiBul(surum).ad}
        </p>
      )}
    </div>
  )
}

export default SplashScreen
