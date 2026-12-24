import { useEffect, useState, type ReactElement } from 'react'
import { surumAdiBul } from '@shared/surumAdlari'
import { DotPattern } from '../ui/DotPattern'
import cloudIcon from '../../assets/icon.png'
import { useT } from '../../i18n'
import { cn } from '../../utils/cn'

const KAPANIS_SURESI_MS = 480
const SON_BEKLEME_MS = 400
const PIN_ARALIGI_MS = 165

const PINLER: Array<{ x: number; y: number; yol: string; uc?: [number, number] }> = [
  { x: 248, y: 108, yol: 'M248 108 H190 L160 78 H90', uc: [90, 78] },
  { x: 248, y: 129, yol: 'M248 129 H120', uc: [120, 129] },
  { x: 248, y: 150, yol: 'M248 150 H100', uc: [100, 150] },
  { x: 248, y: 171, yol: 'M248 171 H130 L105 196 H70', uc: [70, 196] },
  { x: 248, y: 192, yol: 'M248 192 H196 L166 222 H110', uc: [110, 222] },
  { x: 392, y: 108, yol: 'M392 108 H450 L480 78 H550', uc: [550, 78] },
  { x: 392, y: 129, yol: 'M392 129 H520', uc: [520, 129] },
  { x: 392, y: 150, yol: 'M392 150 H531' },
  { x: 392, y: 171, yol: 'M392 171 H500 L525 196 H570', uc: [570, 196] },
  { x: 392, y: 192, yol: 'M392 192 H444 L474 222 H530', uc: [530, 222] }
]
const LED_PINI = 7
const YANMA_SIRASI = [0, 1, 2, 3, 4, 9, 8, 6, 5, LED_PINI]

const DURUMLAR = ['Derleyici hazırlanıyor', 'Kartlar ve portlar taranıyor', 'Ayarlar ve proje geçmişi yükleniyor', 'Arayüz başlatılıyor']

interface SplashScreenProps {
  hazir: boolean
  onTamamlandi: () => void
  surum?: string
}

/**
 * Açılış ekranı: D13 LED PCB çip animasyonu, radyal maskeli `DotPattern` ve
 * `Bricolage Grotesque` marka başlığıyla.
 */
function SplashScreen({ hazir, onTamamlandi, surum }: SplashScreenProps): ReactElement {
  const t = useT()
  const [yanan, setYanan] = useState(0)
  const [basladi, setBasladi] = useState(false)
  const [kapaniyor, setKapaniyor] = useState(false)
  const tamam = yanan >= YANMA_SIRASI.length

  useEffect(() => {
    const kare = requestAnimationFrame(() => setBasladi(true))
    return () => cancelAnimationFrame(kare)
  }, [])

  useEffect(() => {
    if (tamam || (!hazir && yanan >= YANMA_SIRASI.length - 1)) return
    const zamanlayici = setTimeout(() => setYanan((y) => y + 1), hazir ? 70 : PIN_ARALIGI_MS)
    return () => clearTimeout(zamanlayici)
  }, [yanan, hazir, tamam])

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

  const yananPinler = new Set(YANMA_SIRASI.slice(0, yanan))
  const ilerleme = Math.round((yanan / YANMA_SIRASI.length) * 100)
  const durum = tamam ? 'Hazır' : DURUMLAR[Math.min(DURUMLAR.length - 1, Math.floor((yanan / YANMA_SIRASI.length) * DURUMLAR.length))]

  return (
    <div
      role="status"
      aria-label={t('Cloud IDE başlatılıyor')}
      className={cn(
        'fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-canvas transition-opacity duration-[480ms] ease-out motion-reduce:transition-none',
        kapaniyor ? 'opacity-0' : 'opacity-100'
      )}
    >
      <DotPattern spacing={24} radius={1} className="opacity-[0.26]" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 56% 48% at 50% 48%, var(--bg-canvas) 0%, transparent 78%)'
        }}
      />

      <div className="relative z-10 flex flex-col items-center">
        <svg viewBox="40 55 560 190" className="w-[540px] max-w-[92vw] select-none" aria-hidden="true">
          {PINLER.map((p, i) => (
            <g key={p.yol} fill="none" strokeWidth="2">
              <path d={p.yol} style={{ stroke: 'var(--border-strong)' }} />
              {p.uc && (
                <circle
                  cx={p.uc[0]}
                  cy={p.uc[1]}
                  r="3"
                  style={{ fill: yananPinler.has(i) ? '#38bdf8' : 'var(--border-strong)' }}
                  className="transition-[fill] delay-300"
                />
              )}
              <path
                d={p.yol}
                stroke={i === LED_PINI ? '#38bdf8' : '#0e7fc4'}
                pathLength={100}
                strokeDasharray={100}
                strokeDashoffset={yananPinler.has(i) ? 0 : 100}
                className="transition-[stroke-dashoffset] duration-300 ease-linear motion-reduce:transition-none"
              />
            </g>
          ))}
          {PINLER.map((p, i) => (
            <rect
              key={`pin-${p.y}-${p.x}`}
              x={p.x}
              y={p.y - 4}
              width="12"
              height="8"
              rx="2"
              style={{ fill: yananPinler.has(i) ? '#38bdf8' : 'var(--border-strong)' }}
            />
          ))}

          <rect
            x="260"
            y="90"
            width="120"
            height="120"
            rx="14"
            style={{ fill: 'var(--bg-elevated)', stroke: 'var(--border-strong)' }}
            strokeWidth="1.4"
          />
          <rect
            x="266"
            y="96"
            width="108"
            height="108"
            rx="10"
            fill="none"
            style={{ stroke: 'var(--border-hairline)' }}
            strokeWidth="1"
          />
          <circle cx="277" cy="107" r="2.6" style={{ fill: 'var(--accent-text)' }} opacity="0.85" />
          <image
            href={cloudIcon}
            x="288"
            y="112"
            width="64"
            height="64"
            className={cn('transition-opacity duration-700 motion-reduce:transition-none', basladi ? 'opacity-100' : 'opacity-0')}
          />
          <text
            x="320"
            y="193"
            style={{ fill: 'var(--text-muted)' }}
            fontSize="8.5"
            letterSpacing="0.14em"
            textAnchor="middle"
            opacity="0.78"
            className="font-mono"
          >
            CLOUD-MCU
          </text>

          <circle
            cx="540"
            cy="150"
            r="16"
            fill="#3ddc84"
            className={cn('transition-opacity delay-300 duration-300', tamam ? 'opacity-20' : 'opacity-0')}
          />
          <circle
            cx="540"
            cy="150"
            r="9"
            style={{ fill: tamam ? '#3ddc84' : 'var(--border-strong)' }}
            className="transition-[fill] delay-300"
          />
          <text x="540" y="178" style={{ fill: 'var(--text-muted)' }} fontSize="11" textAnchor="middle" className="font-mono">
            D13
          </text>
        </svg>

        <p className="mt-5 select-none font-display text-[28px] font-semibold leading-none tracking-[-0.03em] text-ink">
          Cloud <span className="font-normal text-accent-text">IDE</span>
        </p>

        <div className="mt-4 h-[2px] w-44 overflow-hidden rounded-full bg-hairline" aria-hidden="true">
          <div
            className="h-full rounded-full bg-accent-text transition-[width] duration-200 ease-out motion-reduce:transition-none"
            style={{ width: `${ilerleme}%` }}
          />
        </div>

        <p className="mt-2.5 h-4 font-mono text-[11.5px] text-ink-muted" aria-live="polite">
          {t(durum)}
        </p>
      </div>

      <p className="absolute bottom-7 z-10 font-mono text-[11px] text-ink-muted">
        {t('Efe Ali Bozkurt tarafından geliştirildi')}
        {surum ? ` · v${surum} ${surumAdiBul(surum).ad}` : ''}
      </p>
    </div>
  )
}

export default SplashScreen
