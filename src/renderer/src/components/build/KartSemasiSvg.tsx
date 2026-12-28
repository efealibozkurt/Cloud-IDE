import type { ReactElement } from 'react'
import { useT } from '../../i18n'
import { KABLO_RENK_HEX, type BaglantiHatti, type BaglantiKilavuzu } from '@shared/baglantiKilavuzu'
import { kartSimulasyonuTanimla } from '@shared/kartSimulasyonu'
import GercekKartSemasi from './GercekKartSemasi'

interface KartSemasiSvgProps {
  kilavuz: BaglantiKilavuzu
  vurguluBilesen: string | null
  vurguluHatId: string | null
  tamamlananlar: Set<string>
  onHatHover: (id: string | null) => void
  onHatToggle: (id: string) => void
}

function gucHattiMi(hat: BaglantiHatti): boolean {
  const k = `${hat.kartPini} ${hat.bilesenPini}`.toLowerCase()
  return /\b(5v|3\.3v|3v3|vcc|gnd|vin|toprak)\b/.test(k)
}

function hatlariTarafaBol(baglantilar: BaglantiHatti[]): { sol: BaglantiHatti[]; sag: BaglantiHatti[] } {
  const bilesenSayisi = new Set(baglantilar.map((b) => b.bilesen)).size
  if (bilesenSayisi <= 1) {
    const sol: BaglantiHatti[] = []
    const sag: BaglantiHatti[] = []
    for (const h of baglantilar) {
      if (gucHattiMi(h)) sol.push(h)
      else sag.push(h)
    }
    if (sol.length === 0 && sag.length > 1) {
      const yari = Math.ceil(sag.length / 2)
      return { sol: sag.slice(0, yari), sag: sag.slice(yari) }
    }
    if (sag.length === 0 && sol.length > 1) {
      const yari = Math.ceil(sol.length / 2)
      return { sol: sol.slice(0, yari), sag: sol.slice(yari) }
    }
    return { sol, sag }
  }

  const tarafHaritasi = new Map<string, 'sol' | 'sag'>()
  let solSayi = 0
  let sagSayi = 0
  const sol: BaglantiHatti[] = []
  const sag: BaglantiHatti[] = []

  const gruplar = new Map<string, BaglantiHatti[]>()
  for (const h of baglantilar) {
    const mevcut = gruplar.get(h.bilesen)
    if (mevcut) mevcut.push(h)
    else gruplar.set(h.bilesen, [h])
  }

  for (const [bilesen, liste] of gruplar) {
    const hedef: 'sol' | 'sag' = sagSayi <= solSayi ? 'sag' : 'sol'
    tarafHaritasi.set(bilesen, hedef)
    if (hedef === 'sag') sagSayi += liste.length
    else solSayi += liste.length
  }

  for (const h of baglantilar) {
    if (tarafHaritasi.get(h.bilesen) === 'sol') sol.push(h)
    else sag.push(h)
  }
  return { sol, sag }
}

function kisalt(metin: string, max: number): string {
  return metin.length <= max ? metin : `${metin.slice(0, max - 1)}…`
}

/**
 * Koddan veya Cloud AI verisinden üretilen devre bağlantılarını tema uyumlu
 * etkileşimli SVG kart şeması olarak çizer.
 */
function KartSemasiSvg({
  kilavuz,
  vurguluBilesen,
  vurguluHatId,
  tamamlananlar,
  onHatHover,
  onHatToggle
}: KartSemasiSvgProps): ReactElement {
  const t = useT()
  if (kilavuz.baglantilar.length === 0) {
    return (
      <div className="flex h-full min-h-[160px] flex-col items-center justify-center rounded-panel border border-dashed border-strong bg-inset px-4 py-6 text-center">
        <p className="text-[12px] font-medium text-ink">{t('Çizilecek pin veya kablo bağlantısı bulunamadı')}</p>
        <p className="mt-1 max-w-xs text-[11px] text-ink-muted">
          {t('Kodunuza pin veya sensör ekleyin ya da sağ üstten')}{' '}
          <span className="font-medium text-ink-secondary">{t('AI ile Oluştur')}</span>{' '}
          {t('düğmesiyle tam bağlantı şeması hazırlayın.')}
        </p>
      </div>
    )
  }

  // Çizimi olan kartlarda (Uno, Mega, ESP32, Deneyap Mini) gerçek kart gösterilir
  const tanim = kartSimulasyonuTanimla(kilavuz.fqbn)
  if (tanim) {
    return (
      <GercekKartSemasi
        kilavuz={kilavuz}
        tanim={tanim}
        vurguluBilesen={vurguluBilesen}
        vurguluHatId={vurguluHatId}
        tamamlananlar={tamamlananlar}
        onHatHover={onHatHover}
        onHatToggle={onHatToggle}
      />
    )
  }

  const { sol, sag } = hatlariTarafaBol(kilavuz.baglantilar)
  const satirSayisi = Math.max(sol.length, sag.length, 2)
  const ROW_H = 38
  const TOP_Y = 78
  const svgH = Math.max(196, TOP_Y + satirSayisi * ROW_H + 26)
  const pcbX = 274
  const pcbW = 192
  const pcbY = 24
  const pcbH = svgH - 36
  const vurguluVar = Boolean(vurguluHatId || vurguluBilesen)

  const hatCiz = (hat: BaglantiHatti, idx: number, taraf: 'sol' | 'sag'): ReactElement => {
    const y = TOP_Y + idx * ROW_H
    const renk = KABLO_RENK_HEX[hat.renk]?.hex ?? '#38bdf8'
    const aktifMi = vurguluHatId === hat.id || (vurguluBilesen !== null && hat.bilesen === vurguluBilesen)
    const tamamMi = tamamlananlar.has(hat.id)
    const saydamlik = vurguluVar ? (aktifMi ? 1 : 0.22) : tamamMi ? 0.68 : 0.96

    const disX = taraf === 'sol' ? 174 : 566
    const pedX = taraf === 'sol' ? pcbX : pcbX + pcbW
    const kontrolSapma = (idx % 2 === 0 ? -1 : 1) * 5
    const cx1 = disX + (pedX - disX) * 0.45
    const cx2 = disX + (pedX - disX) * 0.55
    const kabloYolu = `M ${disX} ${y} C ${cx1} ${y + kontrolSapma}, ${cx2} ${y - kontrolSapma}, ${pedX} ${y}`

    const pillX = taraf === 'sol' ? 10 : 566
    const pillW = 164
    const pedKutuX = taraf === 'sol' ? pcbX + 6 : pcbX + pcbW - 84
    const pedYaziX = taraf === 'sol' ? pcbX + 12 : pcbX + pcbW - 12

    return (
      <g
        key={hat.id}
        style={{ opacity: saydamlik, transition: 'opacity 150ms ease' }}
        className="cursor-pointer"
        onMouseEnter={() => onHatHover(hat.id)}
        onMouseLeave={() => onHatHover(null)}
        onClick={() => onHatToggle(hat.id)}
      >
        <title>
          {hat.bilesen} ({hat.bilesenPini}) → {hat.kartPini} · {KABLO_RENK_HEX[hat.renk]?.ad ?? hat.renk} kablo
          {hat.not ? `\n${hat.not}` : ''}
        </title>

        <path d={kabloYolu} fill="none" stroke="transparent" strokeWidth={12} />

        {aktifMi && (
          <path d={kabloYolu} fill="none" stroke={renk} strokeWidth={6} strokeOpacity={0.25} strokeLinecap="round" />
        )}

        <path
          d={kabloYolu}
          fill="none"
          stroke={renk}
          strokeWidth={aktifMi ? 3 : 2.2}
          strokeLinecap="round"
          strokeDasharray={tamamMi && !aktifMi ? '5 3' : undefined}
        />

        <rect
          x={pillX}
          y={y - 14}
          width={pillW}
          height={28}
          rx={6}
          style={{
            fill: aktifMi ? 'var(--accent-soft)' : 'var(--bg-elevated)',
            stroke: tamamMi ? 'var(--status-success)' : aktifMi ? 'var(--accent-text)' : 'var(--border-strong)'
          }}
          strokeWidth={aktifMi || tamamMi ? 1.25 : 0.9}
        />
        <circle cx={taraf === 'sol' ? pillX + pillW - 9 : pillX + 9} cy={y} r={3.5} fill={renk} />
        {tamamMi && (
          <circle
            cx={taraf === 'sol' ? pillX + 9 : pillX + pillW - 9}
            cy={y}
            r={4.2}
            style={{ fill: 'var(--status-success)' }}
          />
        )}
        <text
          x={taraf === 'sol' ? (tamamMi ? pillX + 18 : pillX + 9) : pillX + 18}
          y={y - 2}
          style={{ fill: 'var(--text-primary)' }}
          fontSize="10"
          fontWeight="600"
          fontFamily="Inter, system-ui, sans-serif"
        >
          {kisalt(hat.bilesen, 18)}
        </text>
        <text
          x={taraf === 'sol' ? (tamamMi ? pillX + 18 : pillX + 9) : pillX + 18}
          y={y + 9}
          style={{ fill: 'var(--text-muted)' }}
          fontSize="9"
          fontFamily="JetBrains Mono, ui-monospace, monospace"
        >
          {kisalt(hat.bilesenPini, 20)}
        </text>

        <circle
          cx={pedX}
          cy={y}
          r={4.2}
          style={{ fill: 'var(--bg-canvas)' }}
          stroke={renk}
          strokeWidth={2}
        />
        <rect
          x={pedKutuX}
          y={y - 10}
          width={78}
          height={20}
          rx={4}
          style={{
            fill: aktifMi ? 'var(--accent-soft)' : 'var(--bg-inset)',
            stroke: aktifMi ? 'var(--accent-text)' : 'var(--border-hairline)'
          }}
          strokeWidth={0.8}
        />
        <text
          x={pedYaziX}
          y={y + 3.5}
          textAnchor={taraf === 'sol' ? 'start' : 'end'}
          style={{ fill: aktifMi ? 'var(--accent-text)' : 'var(--text-primary)' }}
          fontSize="9.5"
          fontWeight="500"
          fontFamily="JetBrains Mono, ui-monospace, monospace"
        >
          {kisalt(hat.kartPini, 12)}
        </text>
      </g>
    )
  }

  return (
    <svg
      viewBox={`0 0 740 ${svgH}`}
      className="h-auto w-full select-none rounded-panel border border-hairline"
      role="img"
      aria-label={`${kilavuz.kartAdi} ${t('etkileşimli bağlantı şeması')}`}
    >
      <defs>
        <pattern id="baglanti-izgara" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" style={{ stroke: 'var(--border-hairline)' }} strokeWidth="0.7" />
        </pattern>
      </defs>
      <rect x={0} y={0} width={740} height={svgH} rx={8} style={{ fill: 'var(--bg-inset)' }} />
      <rect x={0} y={0} width={740} height={svgH} rx={8} fill="url(#baglanti-izgara)" />

      <rect
        x={pcbX}
        y={pcbY}
        width={pcbW}
        height={pcbH}
        rx={12}
        style={{ fill: 'var(--bg-elevated)', stroke: 'var(--border-strong)' }}
        strokeWidth={1.3}
      />
      <rect
        x={pcbX + 6}
        y={pcbY + 6}
        width={pcbW - 12}
        height={pcbH - 12}
        rx={9}
        fill="none"
        style={{ stroke: 'var(--border-hairline)' }}
        strokeWidth={0.9}
        strokeDasharray="3 3"
      />

      <rect
        x={342}
        y={pcbY - 10}
        width={56}
        height={18}
        rx={4}
        style={{ fill: 'var(--bg-chrome)', stroke: 'var(--border-strong)' }}
        strokeWidth={1}
      />
      <rect x={352} y={pcbY - 6} width={36} height={6} rx={2} style={{ fill: 'var(--bg-canvas)' }} />

      <text
        x={370}
        y={pcbY + 26}
        textAnchor="middle"
        style={{ fill: 'var(--text-primary)' }}
        fontSize="11.5"
        fontWeight="700"
        fontFamily="Inter, system-ui, sans-serif"
      >
        {kisalt(kilavuz.kartAdi, 22)}
      </text>
      <rect
        x={336}
        y={pcbY + 32}
        width={68}
        height={16}
        rx={8}
        style={{
          fill: kilavuz.mantikVoltaj === '3.3V' ? 'var(--accent-soft)' : 'var(--status-warn-soft)',
          stroke: kilavuz.mantikVoltaj === '3.3V' ? 'var(--accent-border)' : 'var(--status-warn)'
        }}
        strokeWidth={0.8}
      />
      <text
        x={370}
        y={pcbY + 43}
        textAnchor="middle"
        style={{ fill: kilavuz.mantikVoltaj === '3.3V' ? 'var(--accent-text)' : 'var(--status-warn)' }}
        fontSize="8.5"
        fontWeight="600"
        fontFamily="JetBrains Mono, ui-monospace, monospace"
      >
        {kilavuz.mantikVoltaj} {t('LOJİK')}
      </text>

      {sol.map((h, i) => hatCiz(h, i, 'sol'))}
      {sag.map((h, i) => hatCiz(h, i, 'sag'))}
    </svg>
  )
}

export default KartSemasiSvg
