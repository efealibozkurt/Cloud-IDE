import type { ReactElement } from 'react'

interface Stm32KartiDisiProps {
  board: { x: number; y: number; w: number; h: number }
  parlakliklar: Readonly<Record<string, number>>
  calisiyor: boolean
  sabitButonlar?: Readonly<Record<string, boolean>>
  onSabitButonBasla?: (ad: string) => void
  onSabitButonBirak?: (ad: string) => void
}

export function Stm32Karti({
  board,
  parlakliklar,
  calisiyor,
  sabitButonlar = {},
  onSabitButonBasla = () => {},
  onSabitButonBirak = () => {}
}: Stm32KartiDisiProps): ReactElement {
  const { x, y, w, h } = board
  return (
    <g>
      {/* USB micro-B */}
      <rect x={x + 20} y={y - 26} width={46} height={32} rx={5} fill="#94a3b8" stroke="#64748b" strokeWidth={1.2} />
      <rect x={x + 27} y={y - 20} width={32} height={12} rx={2} fill="#cbd5e1" />
      <text x={x + 43} y={y - 2} textAnchor="middle" fontSize={6.5} fontWeight={700} fill="#334155" fontFamily="Inter, system-ui, sans-serif">USB</text>
      {/* SWD başlığı */}
      <rect x={x + 170} y={y - 20} width={60} height={26} rx={4} fill="#0f172a" stroke="#475569" strokeWidth={1.2} />
      <text x={x + 200} y={y - 3} textAnchor="middle" fontSize={6.5} fontWeight={700} fill="#cbd5e1" fontFamily="ui-monospace, monospace">SWD</text>
      {/* PCB */}
      <rect x={x} y={y} width={w} height={h} rx={14} fill="#1b2433" stroke="#3b82f6" strokeWidth={1.6} />
      <rect x={x + 8} y={y + 8} width={w - 16} height={h - 16} rx={10} fill="none" stroke="#2b3a52" strokeWidth={1} />
      <text x={x + w / 2} y={y + 30} textAnchor="middle" fontSize={11.5} fontWeight={800} letterSpacing={1.1} fill="#dbeafe" fontFamily="Inter, system-ui, sans-serif">STM32F407</text>
      {/* Sabit kullanıcı LED'leri: LD3–LD6 (PD12–PD15), pin HIGH olunca yanar */}
      {[
        { ad: 'LD3', pin: 'PD12', renk: 'Yeşil', hex: '#22c55e', parlak: '#86efac', dx: 94 },
        { ad: 'LD4', pin: 'PD13', renk: 'Turuncu', hex: '#f97316', parlak: '#fdba74', dx: 144 },
        { ad: 'LD5', pin: 'PD14', renk: 'Kırmızı', hex: '#ef4444', parlak: '#fca5a5', dx: 194 },
        { ad: 'LD6', pin: 'PD15', renk: 'Mavi', hex: '#3b82f6', parlak: '#93c5fd', dx: 244 }
      ].map((led) => {
        const p = parlakliklar[led.pin] ?? 0
        const yanik = calisiyor && p > 0.08
        return (
          <g key={led.ad}>
            <circle cx={x + led.dx} cy={y + 50} r={7} fill={led.hex} opacity={yanik ? 0.15 + p * 0.35 : 0.07} />
            <circle
              cx={x + led.dx}
              cy={y + 50}
              r={4}
              fill={yanik ? led.parlak : '#1e293b'}
              stroke="#0f172a"
              strokeWidth={0.8}
            />
            <text
              x={x + led.dx}
              y={y + 61}
              textAnchor="middle"
              fontSize={5.6}
              fontWeight={700}
              fill="#cbd5e1"
              fontFamily="ui-monospace, monospace"
            >
              {led.ad} · {led.pin}
            </text>
            <text
              x={x + led.dx}
              y={y + 69.5}
              textAnchor="middle"
              fontSize={5.2}
              fill={led.hex}
              fontFamily="Inter, system-ui, sans-serif"
            >
              {led.renk}
            </text>
          </g>
        )
      })}
      {/* LQFP100 çip */}
      <g>
        <rect x={x + 86} y={y + 84} width={136} height={136} rx={6} fill="#0b1220" stroke="#475569" strokeWidth={1.3} />
        {Array.from({ length: 20 }).map((_, i) => (
          <g key={i}>
            <rect x={x + 92 + i * 6.2} y={y + 78} width={3} height={6} fill="#94a3b8" opacity={0.85} />
            <rect x={x + 92 + i * 6.2} y={y + 220} width={3} height={6} fill="#94a3b8" opacity={0.85} />
            <rect x={x + 78} y={y + 90 + i * 6.2} width={6} height={3} fill="#94a3b8" opacity={0.85} />
            <rect x={x + 224} y={y + 90 + i * 6.2} width={6} height={3} fill="#94a3b8" opacity={0.85} />
          </g>
        ))}
        <circle cx={x + 98} cy={y + 96} r={3} fill="#475569" />
        <text x={x + 154} y={y + 146} textAnchor="middle" fontSize={12} fontWeight={700} fill="#e2e8f0" fontFamily="ui-monospace, monospace">STM32F407</text>
        <text x={x + 154} y={y + 161} textAnchor="middle" fontSize={7} fill="#94a3b8" fontFamily="ui-monospace, monospace">CORTEX-M4F · 168 MHz</text>
        <text x={x + 154} y={y + 174} textAnchor="middle" fontSize={6.5} fill="#64748b" fontFamily="ui-monospace, monospace">LQFP100 · 1 MB Flash</text>
      </g>
      {/* Kart özellikleri */}
      <g fill="#dbeafe" fontSize={8} textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" opacity={0.92}>
        <text x={x + w / 2} y={y + 250}>1 MB Flash · 192 KB SRAM</text>
        <text x={x + w / 2} y={y + 270}>82 GPIO · 3×12-bit ADC · 2× DAC</text>
        <text x={x + w / 2} y={y + 290}>3× I2C · 6× SPI · 4× UART</text>
        <text x={x + w / 2} y={y + 310}>2× CAN · USB OTG · SWD</text>
        <text x={x + w / 2} y={y + 330}>3.3 V lojik · 5 V USB girişi</text>
      </g>
      <text x={x + w / 2} y={y + 372} textAnchor="middle" fontSize={7.5} fill="#93c5fd" fontFamily="ui-monospace, monospace">SWD: PA13 (SWDIO) / PA14 (SWCLK)</text>
      <text x={x + w / 2} y={y + 392} textAnchor="middle" fontSize={7.5} fill="#93c5fd" fontFamily="ui-monospace, monospace">UART: PA9/PA10 (USART1) · PA2/PA3 (USART2)</text>
      <text x={x + w / 2} y={y + 412} textAnchor="middle" fontSize={7.5} fill="#93c5fd" fontFamily="ui-monospace, monospace">I2C: PB6/PB7 (I2C1) · SPI: PA5–PA7 (SPI1)</text>
      {/* Sabit butonlar: B1 (PA0 kullanıcı butonu) ve B2 (NRST reset) */}
      {[
        { ad: 'PA0', etiket: 'B1 · PA0', alt: 'Kullanıcı butonu', dx: 86, renk: '#3b82f6', basRenk: '#93c5fd' },
        { ad: 'NRST', etiket: 'B2 · NRST', alt: 'Reset', dx: 214, renk: '#64748b', basRenk: '#fca5a5' }
      ].map((b) => {
        const basili = Boolean(sabitButonlar[b.ad])
        return (
          <g
            key={b.ad}
            role="button"
            tabIndex={0}
            aria-label={`${b.etiket} butonu (${b.alt})`}
            aria-pressed={basili}
            onPointerDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onSabitButonBasla(b.ad)
            }}
            onPointerUp={(e) => {
              e.stopPropagation()
              onSabitButonBirak(b.ad)
            }}
            onPointerLeave={() => onSabitButonBirak(b.ad)}
            onPointerCancel={() => onSabitButonBirak(b.ad)}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault()
                onSabitButonBasla(b.ad)
              }
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault()
                onSabitButonBirak(b.ad)
              }
            }}
            className="cursor-pointer outline-none"
          >
            <rect
              x={x + b.dx - 42}
              y={y + 446}
              width={84}
              height={62}
              rx={8}
              fill="var(--bg-elevated)"
              stroke={basili ? '#fbbf24' : 'var(--border-strong)'}
              strokeWidth={1.2}
            />
            <text
              x={x + b.dx}
              y={y + 459}
              textAnchor="middle"
              fontSize={6.2}
              fontWeight={700}
              fill="#e2e8f0"
              fontFamily="ui-monospace, monospace"
            >
              {b.etiket}
            </text>
            <circle
              cx={x + b.dx}
              cy={y + 478}
              r={9}
              fill={basili ? b.basRenk : b.renk}
              stroke="#0f172a"
              strokeWidth={1}
            />
            <circle cx={x + b.dx} cy={y + 478} r={3.5} fill={basili ? '#ffffff' : '#0f172a'} opacity={0.6} />
            <text
              x={x + b.dx}
              y={y + 500}
              textAnchor="middle"
              fontSize={5.4}
              fill="#94a3b8"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {b.alt}
            </text>
          </g>
        )
      })}
      <text x={x + w / 2} y={y + 660} textAnchor="middle" fontSize={6.2} fill="#bfdbfe" fontFamily="ui-monospace, monospace">GPIO: PA0–PA15 · PB0–PB15 · PC0–PC15 · PD0–PD15 · PE0–PE15 · PH0–PH1</text>
    </g>
  )
}

export default Stm32Karti
