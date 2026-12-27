import { type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactElement } from 'react'
import {
  bilesenKartKutusu,
  LED_RENKLERI,
  simulasyonYuksekligi,
  type KartSimulasyonTanimı,
  type SimBilesen,
  type SimulasyonPini
} from '@shared/kartSimulasyonu'

interface Props {
  tanim: KartSimulasyonTanimı
  bilesenler: SimBilesen[]
  seciliPin: string | null
  kullanilanPinler: ReadonlySet<string>
  pinDurumlari: Readonly<Record<string, boolean>>
  parlakliklar: Readonly<Record<string, number>>
  basiliIdler: ReadonlySet<string>
  txAktif: boolean
  calisiyor: boolean
  onPinSec: (pinId: string) => void
  onButonBasla: (id: string) => void
  onButonBirak: (id: string) => void
  onBilesenSil: (id: string) => void
  onGerilimDegistir: (id: string) => void
}

function kabloYolu(pin: SimulasyonPini, kart: { x: number; y: number; w: number; h: number }): string {
  const hedefX = kart.x + kart.w / 2
  const hedefY = kart.y
  if (pin.x < 100) {
    return `M ${pin.x} ${pin.y} C ${pin.x - 30} ${pin.y + 6}, ${hedefX - 26} ${hedefY - 54}, ${hedefX} ${hedefY}`
  }
  if (pin.x > 320) {
    return `M ${pin.x} ${pin.y} C ${pin.x + 30} ${pin.y + 6}, ${hedefX + 26} ${hedefY - 54}, ${hedefX} ${hedefY}`
  }
  return `M ${pin.x} ${pin.y} C ${pin.x} ${pin.y + 26}, ${hedefX} ${hedefY - 30}, ${hedefX} ${hedefY}`
}

function kabloRengi(b: SimBilesen): string {
  if (b.tur === 'led') return LED_RENKLERI[b.renk ?? 'sari'].hex
  if (b.tur === 'buton') return b.gerilim === 'vcc' ? '#f97316' : '#38bdf8'
  return '#a78bfa'
}

function BilesenKarti({
  bilesen,
  sira,
  baslangic,
  parlak,
  basili,
  onButonBasla,
  onButonBirak,
  onSil,
  onGerilimDegistir
}: {
  bilesen: SimBilesen
  sira: number
  baslangic: number
  parlak: number
  basili: boolean
  onButonBasla: () => void
  onButonBirak: () => void
  onSil: () => void
  onGerilimDegistir: () => void
}): ReactElement {
  const kutu = bilesenKartKutusu(sira, baslangic)
  const { x, y, w, h } = kutu
  const led = bilesen.tur === 'led' ? LED_RENKLERI[bilesen.renk ?? 'sari'] : null
  const relayCekti = bilesen.tur === 'role' && parlak > 0.5
  let durumMetni = ''
  if (bilesen.tur === 'led') durumMetni = parlak > 0.08 ? `Yanıyor · %${Math.round(Math.min(1, parlak) * 100)}` : 'Sönük'
  else if (bilesen.tur === 'buton') durumMetni = basili ? 'BASILI' : 'bırakıldı'
  else durumMetni = relayCekti ? 'ÇEKTİ · kontak kapalı' : 'BIRAKTI · kontak açık'

  const butonBasla = (e: ReactPointerEvent<SVGGElement>): void => {
    if (bilesen.tur !== 'buton') return
    e.preventDefault()
    e.stopPropagation()
    onButonBasla()
  }
  const butonBirak = (e: ReactPointerEvent<SVGGElement>): void => {
    if (bilesen.tur !== 'buton') return
    e.stopPropagation()
    onButonBirak()
  }
  const tusBas = (e: ReactKeyboardEvent<SVGGElement>): void => {
    if (bilesen.tur !== 'buton') return
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      onButonBasla()
    }
  }
  const tusBirak = (e: ReactKeyboardEvent<SVGGElement>): void => {
    if (bilesen.tur !== 'buton') return
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      onButonBirak()
    }
  }

  return (
    <g transform={`translate(${x} ${y})`}>
      <g
        role={bilesen.tur === 'buton' ? 'button' : undefined}
        tabIndex={bilesen.tur === 'buton' ? 0 : undefined}
        aria-label={bilesen.tur === 'buton' ? `${bilesen.etiket} · ${bilesen.pin} butonu; basılı tutmak için bas` : undefined}
        aria-pressed={bilesen.tur === 'buton' ? basili : undefined}
        onPointerDown={butonBasla}
        onPointerUp={butonBirak}
        onPointerLeave={butonBirak}
        onPointerCancel={butonBirak}
        onKeyDown={tusBas}
        onKeyUp={tusBirak}
        className={bilesen.tur === 'buton' ? 'cursor-pointer outline-none' : undefined}
      >
        <rect
          width={w}
          height={h}
          rx={10}
          fill="var(--bg-elevated)"
          stroke={basili && bilesen.tur === 'buton' ? 'var(--accent)' : 'var(--border-strong)'}
          strokeWidth={1.2}
        />
        {/* Sürükleme tutamağı gibi duran ince renk şeridi */}
        <rect x={0} y={10} width={3} height={h - 20} rx={1.5} fill={kabloRengi(bilesen)} opacity={0.85} />

        {/* Bileşen görseli */}
        {bilesen.tur === 'led' && led && (
          <g transform="translate(28 42)">
            <circle r={23} fill={led.hex} opacity={0.08 + parlak * 0.3} />
            <circle r={14} fill={led.hex} opacity={0.18 + parlak * 0.5} />
            <circle r={10} fill={parlak > 0.04 ? led.parlakHex : '#475569'} opacity={0.45 + parlak * 0.55} stroke="#0f172a" strokeWidth={1.2} />
            <path d="M -16 6 L -23 12 M -16 12 L -23 18" stroke={kabloRengi(bilesen)} strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
          </g>
        )}

        {bilesen.tur === 'buton' && (
          <g transform="translate(28 42)">
            <rect x={-19} y={-13} width={38} height={26} rx={5} fill="#1f2937" stroke="#64748b" strokeWidth={1.2} />
            <rect x={-10} y={basili ? -8 : -15} width={20} height={22} rx={4} fill={basili ? 'var(--accent)' : '#94a3b8'} stroke="#0f172a" strokeWidth={1} />
            <circle cx={0} cy={basili ? -2 : -9} r={4.5} fill={basili ? '#e0f2fe' : '#334155'} />
            {basili && <circle cx={0} cy={-2} r={11} fill="var(--accent)" opacity={0.18} />}
          </g>
        )}

        {bilesen.tur === 'role' && (
          <g transform="translate(28 42)">
            <rect x={-19} y={-17} width={38} height={34} rx={5} fill="#1e293b" stroke={relayCekti ? 'var(--accent)' : '#64748b'} strokeWidth={1.3} />
            <circle cx={-7} cy={-5} r={6} fill="none" stroke={relayCekti ? '#fbbf24' : '#64748b'} strokeWidth={1.5} />
            <path d="M -2 4 L 6 -4" stroke={relayCekti ? '#fbbf24' : '#64748b'} strokeWidth={1.7} strokeLinecap="round" />
            <circle cx={-2} cy={5} r={2} fill="#94a3b8" />
            <circle cx={8} cy={5} r={2} fill="#94a3b8" />
            <line x1={-2} y1={4} x2={relayCekti ? 8 : 9} y2={relayCekti ? 5 : -5} stroke={relayCekti ? '#fbbf24' : '#94a3b8'} strokeWidth={1.5} strokeLinecap="round" />
            <circle cx={12} cy={-9} r={2.5} fill={relayCekti ? '#22c55e' : '#334155'} />
          </g>
        )}

        {/* Etiket ve durum */}
        <text x={54} y={26} fill="var(--text-primary)" fontSize={11.5} fontWeight={600} fontFamily="Inter, system-ui, sans-serif">
          {bilesen.etiket}
        </text>
        <g transform="translate(54 33)">
          <rect width={34} height={15} rx={4} fill="var(--bg-inset)" stroke="var(--border-hairline)" strokeWidth={1} />
          <text x={17} y={11} textAnchor="middle" fill="var(--accent-text)" fontSize={9.5} fontFamily="ui-monospace, monospace" fontWeight={600}>
            {bilesen.pin}
          </text>
        </g>
        <text x={54} y={64} fill={basili || (bilesen.tur === 'role' && relayCekti) || (bilesen.tur === 'led' && parlak > 0.08) ? 'var(--accent-text)' : 'var(--text-muted)'} fontSize={10} fontFamily="Inter, system-ui, sans-serif">
          {durumMetni}
        </text>

        {/* Buton gerilim seçimi (GND/VCC) */}
        {bilesen.tur === 'buton' && (
          <g
            role="button"
            tabIndex={0}
            aria-label={`Buton bağlantısı: ${bilesen.gerilim === 'vcc' ? 'VCC' : 'GND'}; değiştirmek için tıkla`}
            onClick={(e) => {
              e.stopPropagation()
              onGerilimDegistir()
            }}
            className="cursor-pointer outline-none"
          >
            <rect x={112} y={53} width={58} height={21} rx={5} fill="var(--bg-inset)" stroke="var(--border-strong)" strokeWidth={1} />
            <text x={141} y={67} textAnchor="middle" fill={bilesen.gerilim === 'vcc' ? '#fdba74' : '#7dd3fc'} fontSize={9.5} fontWeight={600} fontFamily="Inter, system-ui, sans-serif">
              {bilesen.gerilim === 'vcc' ? 'VCC ↔ GND' : 'GND ↔ VCC'}
            </text>
          </g>
        )}
        {/* Kaldır düğmesi */}
        <g
          role="button"
          aria-label={`${bilesen.etiket} bileşenini kaldır`}
          onClick={(e) => {
            e.stopPropagation()
            onSil()
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="cursor-pointer"
        >
          <circle cx={w - 14} cy={14} r={9} fill="var(--bg-inset)" stroke="var(--border-hairline)" strokeWidth={1} />
          <text x={w - 14} y={18.5} textAnchor="middle" fontSize={14} fill="var(--text-muted)">
            ×
          </text>
        </g>
      </g>
    </g>
  )
}

function Esp32Karti({
  board,
  parlakliklar,
  calisiyor
}: {
  board: { x: number; y: number; w: number; h: number }
  parlakliklar: Readonly<Record<string, number>>
  calisiyor: boolean
}): ReactElement {
  const gpio2 = parlakliklar.GPIO2 ?? 0
  return (
    <g>
      {/* USB (üstte) ve anten bölgesi */}
      <rect x={164} y={14} width={92} height={38} rx={5} fill="#94a3b8" stroke="#64748b" strokeWidth={1.2} />
      <rect x={176} y={20} width={68} height={20} rx={2} fill="#cbd5e1" />
      <text x={210} y={34} textAnchor="middle" fontSize={8.5} fontWeight={700} fill="#334155" fontFamily="Inter, system-ui, sans-serif">
        USB
      </text>
      <rect x={board.x} y={board.y} width={board.w} height={board.h} rx={14} fill="#17212b" stroke="#475569" strokeWidth={1.6} />
      <rect x={board.x + 8} y={board.y + 8} width={board.w - 16} height={board.h - 16} rx={10} fill="none" stroke="#273548" strokeWidth={1} />
      <text x={210} y={73} textAnchor="middle" fontSize={12.5} fontWeight={800} letterSpacing={1.4} fill="#e2e8f0" fontFamily="Inter, system-ui, sans-serif">
        ESP32 DEVKIT
      </text>

      {/* Anten + ESP32-WROOM-32 modülü */}
      <g>
        <rect x={158} y={84} width={104} height={28} rx={3} fill="#0f172a" stroke="#cbd5e1" strokeWidth={1.1} />
        <path d="M 166 104 L 166 92 L 176 92 L 176 104 L 186 104 L 186 92 L 196 92 L 196 104 L 206 104 L 206 92 L 216 92 L 216 104 L 226 104 L 226 92 L 236 92 L 236 104 L 246 104 L 246 92 L 254 92 L 254 104" fill="none" stroke="#fbbf24" strokeWidth={1.5} strokeLinejoin="round" />
        <rect x={156} y={118} width={108} height={168} rx={6} fill="#111820" stroke="#64748b" strokeWidth={1.2} />
        <text x={210} y={136} textAnchor="middle" fontSize={8.5} fontWeight={700} fill="#cbd5e1" fontFamily="ui-monospace, monospace">
          ESP32-WROOM-32
        </text>
        <rect x={176} y={148} width={68} height={30} rx={2} fill="#1f2937" stroke="#475569" strokeWidth={0.8} />
        <text x={210} y={166} textAnchor="middle" fontSize={7} fill="#94a3b8" fontFamily="ui-monospace, monospace">
          240 MHz · Wi-Fi
        </text>
        <rect x={252} y={270} width={8} height={8} rx={2} fill="#334155" />
        <circle cx={188} cy={248} r={3} fill="#0f172a" stroke="#64748b" strokeWidth={0.8} />
        <text x={210} y={278} textAnchor="middle" fontSize={7} fill="#94a3b8" fontFamily="ui-monospace, monospace">
          CP2102 · 3.3V
        </text>
      </g>

      {/* Dahili LED: çoğu ESP32 kartında GPIO2 */}
      <circle cx={132} cy={112} r={9} fill="#3b82f6" opacity={calisiyor ? 0.12 + gpio2 * 0.35 : 0.06} />
      <circle cx={132} cy={112} r={5.5} fill={calisiyor && gpio2 > 0.08 ? '#60a5fa' : '#0f172a'} stroke="#475569" strokeWidth={1} />
      <text x={132} y={128} textAnchor="middle" fontSize={7} fill="#94a3b8" fontFamily="ui-monospace, monospace">
        GPIO2
      </text>

      {/* Alt güç etiketi */}
      <rect x={168} y={416} width={84} height={18} rx={3} fill="#0f172a" stroke="#334155" strokeWidth={0.8} />
      <text x={210} y={428} textAnchor="middle" fontSize={7} fill="#94a3b8" fontFamily="ui-monospace, monospace">
        3V3 · GND · VIN
      </text>
    </g>
  )
}

function DeneyapKarti({
  board,
  parlakliklar,
  calisiyor
}: {
  board: { x: number; y: number; w: number; h: number }
  parlakliklar: Readonly<Record<string, number>>
  calisiyor: boolean
}): ReactElement {
  const rgb = parlakliklar.D14 ?? 0
  return (
    <g>
      {/* USB-C (üstte) */}
      <rect x={168} y={16} width={84} height={38} rx={12} fill="#94a3b8" stroke="#64748b" strokeWidth={1.2} />
      <rect x={178} y={23} width={64} height={16} rx={8} fill="#cbd5e1" />
      <text x={210} y={48} textAnchor="middle" fontSize={6.5} fontWeight={700} fill="#334155" fontFamily="Inter, system-ui, sans-serif">
        USB-C
      </text>
      {/* Kırmızı PCB */}
      <rect x={board.x} y={board.y} width={board.w} height={board.h} rx={14} fill="#8b1e26" stroke="#f87171" strokeWidth={1.6} />
      <rect x={board.x + 8} y={board.y + 8} width={board.w - 16} height={board.h - 16} rx={10} fill="none" stroke="#a52a33" strokeWidth={1} />
      <text x={210} y={77} textAnchor="middle" fontSize={12} fontWeight={800} letterSpacing={1.2} fill="#fff1f2" fontFamily="Inter, system-ui, sans-serif">
        DENEYAP MINI v2
      </text>

      {/* ESP32-S2 modülü + anten */}
      <g>
        <rect x={152} y={92} width={116} height={198} rx={7} fill="#111827" stroke="#6b7280" strokeWidth={1.2} />
        <path d="M 164 116 L 164 102 L 176 102 L 176 116 L 188 116 L 188 102 L 200 102 L 200 116 L 212 116 L 212 102 L 224 102 L 224 116 L 236 116 L 236 102 L 248 102 L 248 116 L 258 116 L 258 102" fill="none" stroke="#fbbf24" strokeWidth={1.5} strokeLinejoin="round" />
        <text x={210} y={140} textAnchor="middle" fontSize={8.5} fontWeight={700} fill="#cbd5e1" fontFamily="ui-monospace, monospace">
          ESP32-S2
        </text>
        <rect x={168} y={154} width={84} height={34} rx={3} fill="#1f2937" stroke="#475569" strokeWidth={0.8} />
        <text x={210} y={170} textAnchor="middle" fontSize={6.5} fill="#94a3b8" fontFamily="ui-monospace, monospace">
          240 MHz · Wi-Fi
        </text>
        <text x={210} y={181} textAnchor="middle" fontSize={6} fill="#64748b" fontFamily="ui-monospace, monospace">
          T3 Deneyap Kart
        </text>
        <rect x={162} y={204} width={96} height={66} rx={3} fill="#0f172a" stroke="#334155" strokeWidth={0.8} />
        <text x={210} y={232} textAnchor="middle" fontSize={7} fill="#94a3b8" fontFamily="ui-monospace, monospace">
          Deneyap_IMU
        </text>
        <text x={210} y={244} textAnchor="middle" fontSize={6.5} fill="#64748b" fontFamily="ui-monospace, monospace">
          LSM6DSM · sensörler
        </text>
      </g>

      {/* Dahili RGB LED (D14 / GPIO33) */}
      <circle cx={210} cy={356} r={15} fill={rgb > 0.08 ? '#38bdf8' : '#3b0d11'} opacity={calisiyor ? 0.18 + rgb * 0.45 : 0.12} />
      <circle cx={210} cy={356} r={8} fill={calisiyor && rgb > 0.08 ? '#7dd3fc' : '#1f2937'} stroke="#fca5a5" strokeWidth={1} />
      <text x={210} y={380} textAnchor="middle" fontSize={7} fill="#fecaca" fontFamily="ui-monospace, monospace">
        RGB LED · D14
      </text>

      {/* GPKEY (D13 / GPIO0) butonu */}
      <g>
        <rect x={278} y={330} width={44} height={34} rx={5} fill="#1f2937" stroke="#9ca3af" strokeWidth={1} />
        <circle cx={300} cy={347} r={8} fill="#6b7280" stroke="#e5e7eb" strokeWidth={1} />
        <text x={300} y={378} textAnchor="middle" fontSize={6.5} fill="#fecaca" fontFamily="ui-monospace, monospace">
          GPKEY · D13
        </text>
      </g>

      {/* Analog pin grubu etiketi */}
      <rect x={152} y={396} width={116} height={15} rx={3} fill="#5c1218" stroke="#a52a33" strokeWidth={0.8} />
      <text x={210} y={407} textAnchor="middle" fontSize={6.5} fill="#fecaca" fontFamily="ui-monospace, monospace">
        A0 – A7 · 12 bit ADC
      </text>
    </g>
  )
}

/** Uno kartı, pinler, kablolar ve bileşenlerden oluşan SVG görünüm */
function KartCizimi({
  tanim,
  bilesenler,
  seciliPin,
  kullanilanPinler,
  pinDurumlari,
  parlakliklar,
  basiliIdler,
  txAktif,
  calisiyor,
  onPinSec,
  onButonBasla,
  onButonBirak,
  onBilesenSil,
  onGerilimDegistir
}: Props): ReactElement {
  const baslangic = tanim.bilesenBaslangici
  const yukseklik = simulasyonYuksekligi(bilesenler.length, baslangic)
  const pinHaritasi = new Map(tanim.pinler.map((p) => [p.id, p]))
  const d13Parlak = parlakliklar.D13 ?? 0
  const board = tanim.board

  return (
    <svg
      viewBox={`0 0 ${tanim.genislik} ${yukseklik}`}
      className="h-auto w-full select-none overflow-visible"
      role="img"
      aria-label={`${tanim.ad} etkileşimli kart simülasyonu`}
    >
      {/* Kart gövdesi */}
      {tanim.tur === 'esp32' ? (
        <Esp32Karti board={board} parlakliklar={parlakliklar} calisiyor={calisiyor} />
      ) : tanim.tur === 'deneyap-mini-v2' ? (
        <DeneyapKarti board={board} parlakliklar={parlakliklar} calisiyor={calisiyor} />
      ) : (
      <g>
        {/* USB ve güç girişi */}
        <rect x={76} y={16} width={66} height={38} rx={4} fill="#94a3b8" stroke="#64748b" strokeWidth={1.2} />
        <rect x={84} y={23} width={50} height={21} rx={2} fill="#cbd5e1" />
        <text x={109} y={38} textAnchor="middle" fontSize={8.5} fontWeight={700} fill="#334155" fontFamily="Inter, system-ui, sans-serif">
          USB
        </text>
        <rect x={280} y={22} width={52} height={32} rx={4} fill="#1f2937" stroke="#475569" strokeWidth={1.2} />
        <circle cx={306} cy={38} r={9} fill="#0f172a" stroke="#64748b" strokeWidth={1.2} />
        <circle cx={306} cy={38} r={3} fill="#94a3b8" />
        <rect x={board.x} y={board.y} width={board.w} height={board.h} rx={16} fill="#0b6670" stroke="#1ca7b0" strokeWidth={1.6} />
        <rect x={board.x + 8} y={board.y + 8} width={board.w - 16} height={board.h - 16} rx={11} fill="none" stroke="#0e7f88" strokeWidth={1} />
        <text x={210} y={74} textAnchor="middle" fontSize={13} fontWeight={800} letterSpacing={1.6} fill="#d1fae5" fontFamily="Inter, system-ui, sans-serif">
          ARDUINO UNO
        </text>

        {/* On-board LED'ler: L (D13), TX, RX */}
        <g>
          <circle cx={110} cy={98} r={8} fill="#facc15" opacity={calisiyor ? 0.12 + d13Parlak * 0.35 : 0.06} />
          <circle cx={110} cy={98} r={5} fill={calisiyor && d13Parlak > 0.08 ? '#fde047' : '#0f3d42'} stroke="#0f172a" strokeWidth={1} />
          <text x={110} y={111} textAnchor="middle" fontSize={7.5} fill="#d1fae5" fontFamily="ui-monospace, monospace">
            L
          </text>
          <circle cx={132} cy={98} r={8} fill="#f97316" opacity={txAktif ? 0.4 : 0.06} />
          <circle cx={132} cy={98} r={5} fill={txAktif ? '#fb923c' : '#0f3d42'} stroke="#0f172a" strokeWidth={1} />
          <text x={132} y={111} textAnchor="middle" fontSize={7.5} fill="#d1fae5" fontFamily="ui-monospace, monospace">
            TX
          </text>
          <circle cx={154} cy={98} r={5} fill="#0f3d42" stroke="#0f172a" strokeWidth={1} />
          <text x={154} y={111} textAnchor="middle" fontSize={7.5} fill="#d1fae5" fontFamily="ui-monospace, monospace">
            RX
          </text>
        </g>

        {/* ATmega328P */}
        <g>
          <rect x={176} y={108} width={76} height={50} rx={4} fill="#141920" stroke="#334155" strokeWidth={1.2} />
          {Array.from({ length: 8 }).map((_, i) => (
            <g key={i}>
              <rect x={170} y={114 + i * 5.2} width={6} height={2.4} fill="#94a3b8" opacity={0.8} />
              <rect x={252} y={114 + i * 5.2} width={6} height={2.4} fill="#94a3b8" opacity={0.8} />
            </g>
          ))}
          <circle cx={184} cy={116} r={2} fill="#475569" />
          <text x={214} y={136} textAnchor="middle" fontSize={9} fontWeight={700} fill="#cbd5e1" fontFamily="ui-monospace, monospace">
            ATMEGA328P
          </text>
          <text x={214} y={147} textAnchor="middle" fontSize={6.5} fill="#64748b" fontFamily="ui-monospace, monospace">
            16 MHz
          </text>
        </g>

        {/* SMD parçalar / süs */}
        <rect x={272} y={186} width={44} height={18} rx={2} fill="#0e4f57" stroke="#14b8a6" strokeWidth={0.8} opacity={0.8} />
        <text x={294} y={198} textAnchor="middle" fontSize={6.5} fill="#99f6e4" fontFamily="ui-monospace, monospace">
          DIGITAL
        </text>
        <rect x={102} y={186} width={54} height={18} rx={2} fill="#0e4f57" stroke="#14b8a6" strokeWidth={0.8} opacity={0.8} />
        <text x={129} y={198} textAnchor="middle" fontSize={6.5} fill="#99f6e4" fontFamily="ui-monospace, monospace">
          5V / GND
        </text>
      </g>
      )}

      {/* Kablolar (pinlerden bileşen kartlarına) */}
      <g fill="none">
        {bilesenler.map((b, i) => {
          const pin = pinHaritasi.get(b.pin)
          if (!pin) return null
          const kutu = bilesenKartKutusu(i, baslangic)
          const parlak = parlakliklar[b.pin] ?? 0
          const etkin = b.tur === 'buton' ? basiliIdler.has(b.id) : parlak > 0.08
          return (
            <path
              key={`kablo-${b.id}`}
              d={kabloYolu(pin, kutu)}
              stroke={kabloRengi(b)}
              strokeWidth={etkin ? 2.8 : 1.8}
              strokeLinecap="round"
              opacity={etkin ? 0.95 : 0.55}
            />
          )
        })}
      </g>

      {/* Pinler */}
      <g>
        {tanim.pinler.map((pin) => {
          const sol = pin.x < board.x
          const sag = pin.x > board.x + board.w
          const etiketX = sol ? board.x + 16 : sag ? board.x + board.w - 16 : pin.x
          const etiketY = sol || sag ? pin.y + 3.5 : pin.y + 20
          const anchor = sol ? 'start' : sag ? 'end' : 'middle'
          const secili = seciliPin === pin.id
          const kullanildi = kullanilanPinler.has(pin.id)
          const bagli = bilesenler.some((b) => b.pin === pin.id)
          const parlak = parlakliklar[pin.id] ?? 0
          const yuksek = pinDurumlari[pin.id] ?? false
          const stroke = secili ? '#38bdf8' : kullanildi ? '#fbbf24' : '#94a3b8'
          return (
            <g
              key={pin.id}
              role="button"
              tabIndex={0}
              aria-label={`${pin.etiket} pini${kullanildi ? ', kodda kullanılıyor' : ''}${bagli ? ', bileşen bağlı' : ''}`}
              aria-pressed={secili}
              onClick={() => onPinSec(pin.id)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault()
                  onPinSec(pin.id)
                }
              }}
              className="cursor-pointer outline-none"
            >
              {parlak > 0.05 && <circle cx={pin.x} cy={pin.y} r={11} fill="#facc15" opacity={parlak * 0.35} />}
              {calisiyor && kullanildi && pin.ozellikler.some((o) => o === 'uart' || o === 'i2c' || o === 'spi') && (
                <circle cx={pin.x} cy={pin.y} r={10.5} fill="none" stroke="#22d3ee" strokeWidth={1.4} className="animate-pulse" />
              )}
              {(secili || bagli) && (
                <circle
                  cx={pin.x}
                  cy={pin.y}
                  r={secili ? 9.5 : 8.5}
                  fill="none"
                  stroke={secili ? '#38bdf8' : kabloRengi(bilesenler.find((b) => b.pin === pin.id)!)}
                  strokeWidth={secili ? 2.2 : 1.3}
                  opacity={secili ? 1 : 0.75}
                />
              )}
              <circle cx={pin.x} cy={pin.y} r={6.2} fill={yuksek && calisiyor ? '#fde047' : '#1e293b'} stroke={stroke} strokeWidth={1.4} />
              <text
                x={etiketX}
                y={etiketY}
                textAnchor={anchor}
                fontSize={9.5}
                fontWeight={secili || kullanildi ? 700 : 500}
                fill={secili ? '#7dd3fc' : kullanildi ? '#fde68a' : '#e2e8f0'}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {pin.etiket}
              </text>
            </g>
          )
        })}
      </g>

      {/* Bileşen kartları */}
      {bilesenler.length === 0 && (
        <g>
          <text x={210} y={baslangic + 8} textAnchor="middle" fontSize={11} fill="var(--text-muted)" fontFamily="Inter, system-ui, sans-serif">
            Bir pin seçip LED, buton veya röle ekleyin.
          </text>
        </g>
      )}
      {bilesenler.map((b, i) => (
        <BilesenKarti
          key={b.id}
          bilesen={b}
          sira={i}
          baslangic={baslangic}
          parlak={parlakliklar[b.pin] ?? 0}
          basili={basiliIdler.has(b.id)}
          onButonBasla={() => onButonBasla(b.id)}
          onButonBirak={() => onButonBirak(b.id)}
          onSil={() => onBilesenSil(b.id)}
          onGerilimDegistir={() => onGerilimDegistir(b.id)}
        />
      ))}
    </svg>
  )
}

export default KartCizimi
