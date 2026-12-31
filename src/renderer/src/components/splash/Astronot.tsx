import { useId, type ReactElement } from 'react'

/** Açılış ekranındaki astronot: 240×300 birimlik elle çizilmiş SVG. */

type Nokta = [number, number]

const CIZGI = '#8e98ae'
const KUMAS = '#f1f3f8'
const GOLGE = '#dde1eb'
const EKLEM = '#a9b2c6'

const SOL_KOL: Nokta[] = [[92, 140], [52, 144], [40, 104]]
const SAG_KOL: Nokta[] = [[148, 140], [186, 162], [194, 200]]
const SOL_BACAK: Nokta[] = [[104, 188], [90, 222], [68, 246]]
const SAG_BACAK: Nokta[] = [[136, 188], [156, 220], [161, 252]]

const derece = (radyan: number): string => ((radyan * 180) / Math.PI).toFixed(1)

/** Önce kalın dış çizgi, üstüne dolgu: kol ve bacaklar tek parça görünür. */
function Uzuv({ noktalar, kalinlik }: { noktalar: Nokta[]; kalinlik: number }): ReactElement {
  const yol = `M${noktalar.map((n) => n.join(' ')).join('L')}`
  return (
    <>
      <path d={yol} stroke={CIZGI} strokeWidth={kalinlik + 5} />
      <path d={yol} stroke={KUMAS} strokeWidth={kalinlik} />
    </>
  )
}

/** Eldiven, önkolun yönüne döner. */
function Eldiven({ dirsek, bilek, ayna }: { dirsek: Nokta; bilek: Nokta; ayna: 1 | -1 }): ReactElement {
  const aci = derece(Math.atan2(bilek[0] - dirsek[0], dirsek[1] - bilek[1]))
  return (
    <g
      transform={`translate(${bilek[0]} ${bilek[1]}) rotate(${aci}) scale(${ayna} 1)`}
      fill={GOLGE}
      stroke={CIZGI}
      strokeWidth="2.5"
      strokeLinejoin="round"
    >
      <rect x="7" y="-17" width="12" height="23" rx="6" transform="rotate(38 13 -5)" />
      <path d="M-14 6V-10C-14 -30 14 -30 14 -10V6Z" />
      <rect x="-16" y="1" width="32" height="10" rx="4" fill={EKLEM} />
    </g>
  )
}

/** Bot, baldırın yönüne döner. */
function Bot({ diz, ayakBilegi, ayna }: { diz: Nokta; ayakBilegi: Nokta; ayna: 1 | -1 }): ReactElement {
  const aci = derece(Math.atan2(diz[0] - ayakBilegi[0], ayakBilegi[1] - diz[1]))
  return (
    <g
      transform={`translate(${ayakBilegi[0]} ${ayakBilegi[1]}) rotate(${aci}) scale(${ayna} 1)`}
      stroke={CIZGI}
      strokeWidth="2.5"
      strokeLinejoin="round"
    >
      <path d="M-18 -4H18V17C18 25 13 29 5 29H-20C-31 29 -33 15 -24 11C-20 9 -18 8 -18 4Z" fill={GOLGE} />
      <path d="M-28 21C-24 27 -22 29 -18 29H5C11 29 16 27 18 21Z" fill="#5f697f" />
      <rect x="-20" y="-6" width="40" height="11" rx="4" fill={EKLEM} />
    </g>
  )
}

function Astronot({ className }: { className?: string }): ReactElement {
  const kimlik = useId()
  const vizorGecisi = `${kimlik}vizor`
  const camKirpma = `${kimlik}cam`

  return (
    // Görünüm kutusunun merkezi (120,150): döndürme gövdenin ortasından olur
    <svg viewBox="-30 -10 300 320" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={vizorGecisi} gradientUnits="userSpaceOnUse" x1="86" y1="0" x2="154" y2="0">
          <stop offset="0" stopColor="#22c3f3" />
          <stop offset="0.55" stopColor="#b184f5" />
          <stop offset="1" stopColor="#ff9d93" />
        </linearGradient>
        <clipPath id={camKirpma}>
          <rect x="84" y="46" width="72" height="56" rx="27" />
        </clipPath>
      </defs>

      {/* Sırt çantası */}
      <rect x="70" y="112" width="100" height="84" rx="22" fill="#9aa4b9" stroke={CIZGI} strokeWidth="2.5" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Uzuv noktalar={SOL_BACAK} kalinlik={33} />
        <Uzuv noktalar={SAG_BACAK} kalinlik={33} />
        <Uzuv noktalar={SOL_KOL} kalinlik={27} />
        <Uzuv noktalar={SAG_KOL} kalinlik={27} />
      </g>
      <Bot diz={SOL_BACAK[1]} ayakBilegi={SOL_BACAK[2]} ayna={1} />
      <Bot diz={SAG_BACAK[1]} ayakBilegi={SAG_BACAK[2]} ayna={-1} />
      <Eldiven dirsek={SOL_KOL[1]} bilek={SOL_KOL[2]} ayna={1} />
      <Eldiven dirsek={SAG_KOL[1]} bilek={SAG_KOL[2]} ayna={-1} />

      {/* Gövde */}
      <path
        d="M84 146C84 128 96 120 120 120S156 128 156 146L153 184C152 195 144 200 134 200H106C96 200 88 195 87 184Z"
        fill={KUMAS}
        stroke={CIZGI}
        strokeWidth="2.5"
      />
      <path
        d="M141 126C151 130 155 137 154.6 146L152 184C151 193 145 198 137 199C142 193 143 186 143 178V144C143 136 142 130 141 126Z"
        fill={GOLGE}
      />
      <rect x="99" y="140" width="42" height="30" rx="7" fill="#262b3a" />
      <circle cx="109" cy="150" r="3.6" fill="#22c3f3" />
      <circle cx="120" cy="150" r="3.6" fill="#b184f5" />
      <circle cx="131" cy="150" r="3.6" fill="#ff9d93" />
      <rect x="108" y="160" width="24" height="4" rx="2" fill="#626c83" />
      <rect x="86.5" y="178" width="67" height="11" rx="3" fill={EKLEM} stroke={CIZGI} strokeWidth="2" />
      <rect x="113" y="177" width="14" height="13" rx="3" fill={GOLGE} stroke={CIZGI} strokeWidth="2" />
      <circle cx="96" cy="183.5" r="5.5" fill="#3a4258" stroke={CIZGI} strokeWidth="2.5" />

      {/* Kask */}
      <g stroke={CIZGI} strokeWidth="2.5">
        <rect x="90" y="113" width="60" height="15" rx="7" fill={EKLEM} />
        <rect x="65" y="62" width="13" height="28" rx="5" fill={EKLEM} />
        <rect x="162" y="62" width="13" height="28" rx="5" fill={EKLEM} />
        <circle cx="120" cy="72" r="48" fill={KUMAS} />
      </g>
      <rect x="82" y="44" width="76" height="60" rx="29" fill="#111631" stroke={EKLEM} strokeWidth="4" />
      <g clipPath={`url(#${camKirpma})`}>
        <ellipse cx="128" cy="132" rx="66" ry="44" fill={`url(#${vizorGecisi})`} opacity="0.92" />
      </g>
      <path d="M93 66C96 57 102 53 110 52" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" fill="none" opacity="0.85" />
      <circle cx="92" cy="75" r="2.4" fill="#fff" opacity="0.85" />
    </svg>
  )
}

export default Astronot
