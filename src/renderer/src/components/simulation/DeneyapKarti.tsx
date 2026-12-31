import { useId, type ReactElement } from 'react'
import { cevir } from '../../i18n'

/**
 * Deneyap Mini v2 kart çizimi. Yerleşim, resmi pin diyagramına
 * (github.com/deneyapkart/deneyapkart-arduino-core, docs) bakılarak sıfırdan çizildi.
 * Koordinatlar 227×575'lik yerel alandadır; pin yerleri kartSimulasyonu.ts ile aynıdır.
 */

const YEREL_GENISLIK = 227
const SATIR_Y = (satir: number): number => 81 + satir * 28.36

/** Pin baskıları: [kart üzerindeki ad, koddaki D adı] */
const SOL_PINLER: Array<[string, string?]> = [
  ['A0'], ['A1'], ['A2'], ['A3'], ['A4'], ['A5'], ['A6'], ['A7'],
  ['DA0', 'D12'], ['DA1', 'D11'], ['D10'], ['D9'], ['GND'], ['3V3'], ['5V']
]
const SAG_PINLER: Array<[string, string?]> = [
  ['EN'], ['RX', 'D0'], ['TX', 'D1'], ['D2'], ['D3'], ['MO', 'D4'], ['MI', 'D5'],
  ['MC', 'D6'], ['SC', 'D7'], ['SD', 'D8'], ['3V3'], ['GND']
]

/** Küçük SMD parçalar: [x, y, dikey mi] */
const SMD: Array<[number, number, boolean?]> = [
  [52, 84, true], [63, 84, true], [52, 104, true], [72, 95, true], [88, 98, true], [101, 92],
  [101, 104], [120, 92, true], [133, 92, true], [146, 118], [146, 128], [160, 128, true],
  [66, 232, true], [78, 232, true], [96, 232], [96, 244], [112, 238, true],
  [62, 276, true], [72, 276, true], [62, 292, true], [72, 292, true], [44, 322],
  [80, 418, true], [92, 418, true], [104, 418, true], [58, 494, true],
  [150, 172, true], [158, 228]
]

function Smd({ x, y, dikey }: { x: number; y: number; dikey?: boolean }): ReactElement {
  return (
    <g transform={`translate(${x} ${y})${dikey ? ' rotate(90)' : ''}`}>
      <rect x={-6} y={-3} width={12} height={6} rx={0.8} fill="#d8d3c4" />
      <rect x={-3} y={-3} width={6} height={6} fill="#8a6a45" />
    </g>
  )
}

function Buton({ x, y, metal }: { x: number; y: number; metal: string }): ReactElement {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-25} y={-18} width={8} height={9} fill="#d9a441" />
      <rect x={17} y={-18} width={8} height={9} fill="#d9a441" />
      <rect x={-25} y={9} width={8} height={9} fill="#d9a441" />
      <rect x={17} y={9} width={8} height={9} fill="#d9a441" />
      <rect x={-21} y={-25} width={42} height={50} rx={4} fill={metal} stroke="#8b929c" strokeWidth={1} />
      <rect x={-13} y={-16} width={26} height={32} rx={5} fill="#f4f5f7" stroke="#aab0b8" strokeWidth={1} />
      <ellipse cx={0} cy={0} rx={8} ry={10} fill="#e2e5e9" stroke="#9aa1ab" strokeWidth={0.8} />
    </g>
  )
}

interface Props {
  board: { x: number; y: number; w: number; h: number }
  parlakliklar: Readonly<Record<string, number>>
  calisiyor: boolean
}

function DeneyapKarti({ board, parlakliklar, calisiyor }: Props): ReactElement {
  const olcek = board.w / YEREL_GENISLIK
  // Simülasyon ve bağlantı şeması aynı anda açık olabilir: gradyan kimlikleri ayrı olmalı
  const kimlik = useId()
  const rgb = calisiyor ? Math.min(1, parlakliklar.D14 ?? 0) : 0
  const yazi = 'ui-monospace, SFMono-Regular, Menlo, monospace'

  return (
    <g transform={`translate(${board.x} ${board.y}) scale(${olcek})`}>
      <defs>
        <linearGradient id={`${kimlik}pcb`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#97202f" />
          <stop offset="55%" stopColor="#85182a" />
          <stop offset="100%" stopColor="#6d1020" />
        </linearGradient>
        <linearGradient id={`${kimlik}metal`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f1f2f5" />
          <stop offset="50%" stopColor="#c3c7d1" />
          <stop offset="100%" stopColor="#9a9fac" />
        </linearGradient>
        <linearGradient id={`${kimlik}cip`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4a4c52" />
          <stop offset="100%" stopColor="#23252a" />
        </linearGradient>
      </defs>

      {/* PCB: dört köşede vida yarıkları */}
      <path
        d="M 9 0 H 218 Q 227 0 227 9 V 21 H 211 a 12.5 12.5 0 0 0 0 25 H 227 V 509 H 211 a 14 14 0 0 0 0 28 H 227 V 549 Q 227 558 218 558 H 9 Q 0 558 0 549 V 537 H 16 a 14 14 0 0 0 0 -28 H 0 V 46 H 16 a 12.5 12.5 0 0 0 0 -25 H 0 V 9 Q 0 0 9 0 Z"
        fill={`url(#${kimlik}pcb)`}
        stroke="#b4394a"
        strokeWidth={1.5}
      />

      {/* Üstte PCB anten izi ve kart adı */}
      <path d="M 66 34 V 12 H 82 V 30 H 98 V 12 H 114 V 30 H 130 V 12 H 146 V 30 H 162 V 12" fill="none" stroke="#b4394a" strokeWidth={4} />
      <text x={113.5} y={54} textAnchor="middle" fontSize={17} fontWeight={800} letterSpacing={2} fill="#ffffff" fontFamily="Inter, system-ui, sans-serif">
        DENEYAP
      </text>
      <text x={113.5} y={70} textAnchor="middle" fontSize={11} fontWeight={600} letterSpacing={1.5} fill="#f6d7db" fontFamily="Inter, system-ui, sans-serif">
        MİNİ v2
      </text>

      {/* Bakır yollar */}
      <g fill="none" stroke="#a62c3d" strokeWidth={1.4} opacity={0.8}>
        <path d="M 24 109 H 40 L 56 125 V 140 M 24 137 H 34 L 56 159 M 203 166 H 190 L 176 180 H 142 M 203 222 H 184 L 162 200 H 142" />
        <path d="M 72 222 V 262 L 56 278 V 340 M 126 222 V 252 L 160 286 V 330 M 90 456 V 480 M 138 456 V 480" />
      </g>

      {SMD.map(([x, y, dikey]) => (
        <Smd key={`${x}-${y}`} x={x} y={y} dikey={dikey} />
      ))}

      {/* ESP32-S2: dört kenarı bacaklı işlemci */}
      <g transform="translate(99 180)">
        {Array.from({ length: 11 }).map((_, i) => (
          <g key={i} fill="#d9c27a">
            <rect x={-32 + i * 6} y={-47} width={3.4} height={8} />
            <rect x={-32 + i * 6} y={39} width={3.4} height={8} />
            <rect x={-47} y={-32 + i * 6} width={8} height={3.4} />
            <rect x={39} y={-32 + i * 6} width={8} height={3.4} />
          </g>
        ))}
        <rect x={-41} y={-41} width={82} height={82} rx={4} fill={`url(#${kimlik}cip)`} stroke="#16181c" strokeWidth={1} />
        <circle cx={29} cy={-29} r={3} fill="#8d9099" />
        <text y={-2} textAnchor="middle" fontSize={12} fontWeight={700} fill="#d5d8de" fontFamily={yazi}>
          ESP32-S2
        </text>
        <text y={13} textAnchor="middle" fontSize={8} fill="#9ca0a9" fontFamily={yazi}>
          Wi-Fi
        </text>
      </g>

      {/* Kristal ve test noktası */}
      <rect x={152} y={186} width={26} height={36} rx={4} fill="#d9a441" />
      <rect x={154} y={189} width={22} height={30} rx={5} fill={`url(#${kimlik}metal)`} stroke="#8b929c" strokeWidth={0.8} />
      <circle cx={158} cy={244} r={9} fill="#e3c06a" />
      <circle cx={158} cy={244} r={4} fill="#fff1c4" />

      {/* Adreslenebilir RGB LED (D14) */}
      <g transform="translate(114 301)">
        <rect x={-34} y={-22} width={9} height={11} fill="#d9a441" />
        <rect x={25} y={-22} width={9} height={11} fill="#d9a441" />
        <rect x={-34} y={11} width={9} height={11} fill="#d9a441" />
        <rect x={25} y={11} width={9} height={11} fill="#d9a441" />
        <rect x={-29} y={-29} width={58} height={58} rx={5} fill="#f6f6f4" stroke="#b9bcc2" strokeWidth={1.2} />
        <circle r={21} fill="#e7e8e4" stroke="#7d828c" strokeWidth={2} />
        {rgb > 0.04 && <circle r={40} fill="#38bdf8" opacity={0.15 + rgb * 0.25} />}
        {rgb > 0.04 && <circle r={20} fill="#7dd3fc" opacity={0.35 + rgb * 0.6} />}
        <rect x={-4} y={-4} width={8} height={8} rx={1} fill="#c9cbb8" />
      </g>

      {/* BUTON (D13 / GPIO0) ve RESET */}
      <Buton x={73} y={368} metal={`url(#${kimlik}metal)`} />
      <Buton x={155} y={368} metal={`url(#${kimlik}metal)`} />
      <g fill="#ffffff" fontSize={11} fontWeight={700} textAnchor="middle" fontFamily={yazi}>
        <text x={73} y={409}>BUTON</text>
        <text x={155} y={409}>RESET</text>
      </g>

      {/* Gerilim düzenleyici ve küçük entegre */}
      <g transform="translate(10 0)">
        <rect x={50} y={434} width={20} height={38} rx={2} fill="#2b2d33" />
        <g fill="#cfd2d8">
          <rect x={44} y={438} width={6} height={5} />
          <rect x={44} y={451} width={6} height={5} />
          <rect x={44} y={464} width={6} height={5} />
          <rect x={70} y={450} width={6} height={7} />
        </g>
        <rect x={91} y={440} width={20} height={17} rx={2} fill="#2b2d33" />
        <circle cx={96} cy={445} r={1.8} fill="#9ca0a9" />
      </g>

      {/* Güç LED'i */}
      {calisiyor && <circle cx={141} cy={449} r={13} fill="#4ade80" opacity={0.35} />}
      <rect x={135} y={442} width={12} height={15} rx={1.5} fill="#d8d3c4" />
      <rect x={137} y={445} width={8} height={9} fill={calisiyor ? '#86efac' : '#e9e6da'} />
      <text x={141} y={472} textAnchor="middle" fontSize={11} fontWeight={700} fill="#ffffff" fontFamily={yazi}>
        {cevir('GÜÇ')}
      </text>

      {/* I2C konnektörü (JST SH) */}
      <g>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={164} y={424 + i * 15} width={14} height={6} fill="#d9a441" />
        ))}
        <path d="M 174 415 H 222 V 482 H 174 V 470 H 180 V 427 H 174 Z" fill="#efe6c8" stroke="#bfb392" strokeWidth={1.2} />
        <rect x={188} y={423} width={28} height={51} rx={2} fill="#f8f2dc" stroke="#cabf9d" strokeWidth={1} />
        <text transform="translate(206 449) rotate(90)" textAnchor="middle" fontSize={11} fontWeight={700} fill="#8a7d55" fontFamily={yazi}>
          I2C
        </text>
      </g>

      {/* USB Tip-C */}
      <rect x={56} y={505} width={10} height={24} rx={2} fill="#d9a441" />
      <rect x={161} y={505} width={10} height={24} rx={2} fill="#d9a441" />
      <g fill="#d9a441">
        {Array.from({ length: 10 }).map((_, i) => (
          <rect key={i} x={80 + i * 7} y={482} width={3.5} height={10} />
        ))}
      </g>
      <rect x={63} y={489} width={101} height={84} rx={9} fill={`url(#${kimlik}metal)`} stroke="#7f8593" strokeWidth={1.5} />
      <rect x={71} y={497} width={85} height={68} rx={6} fill="none" stroke="#aeb3bf" strokeWidth={1} />
      <rect x={88} y={510} width={6} height={16} rx={3} fill="#8b909d" />
      <rect x={133} y={510} width={6} height={16} rx={3} fill="#8b909d" />

      {/* Kenar pinleri ve baskıları */}
      {SOL_PINLER.map(([ad, d], i) => (
        <g key={`sol-${i}`}>
          {i === 0 ? (
            <rect x={3.5} y={SATIR_Y(i) - 10.5} width={21} height={21} rx={3} fill="#e0b052" />
          ) : (
            <circle cx={14} cy={SATIR_Y(i)} r={10} fill="#e0b052" />
          )}
          <circle cx={14} cy={SATIR_Y(i)} r={5} fill="#2a1014" />
          <text x={28} y={SATIR_Y(i) + 4} fontSize={11.5} fontWeight={700} fill="#ffffff" fontFamily={yazi}>
            {ad}
            {d && (
              <tspan dx={3} fontSize={9} fill="#f3b9c1">
                {d}
              </tspan>
            )}
          </text>
        </g>
      ))}
      {SAG_PINLER.map(([ad, d], i) => (
        <g key={`sag-${i}`}>
          <circle cx={212.5} cy={SATIR_Y(i)} r={10} fill="#e0b052" />
          <circle cx={212.5} cy={SATIR_Y(i)} r={5} fill="#2a1014" />
          <text x={199} y={SATIR_Y(i) + 4} textAnchor="end" fontSize={11.5} fontWeight={700} fill="#ffffff" fontFamily={yazi}>
            {d && (
              <tspan fontSize={9} fill="#f3b9c1">
                {d}
              </tspan>
            )}
            <tspan dx={d ? 3 : 0}>{ad}</tspan>
          </text>
        </g>
      ))}
    </g>
  )
}

export default DeneyapKarti
