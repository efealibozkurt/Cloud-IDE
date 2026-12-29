import type { ReactElement } from 'react'
import { useT } from '../../i18n'
import { KABLO_RENK_HEX, type BaglantiHatti, type BaglantiKilavuzu } from '@shared/baglantiKilavuzu'
import { kartPinKonumlari, type KartSimulasyonTanimı } from '@shared/kartSimulasyonu'
import KartGovdesi from '../simulation/KartGovdesi'
import { kosemliYol, pinKenari } from '../simulation/kabloYolu'

interface Props {
  kilavuz: BaglantiKilavuzu
  tanim: KartSimulasyonTanimı
  vurguluBilesen: string | null
  vurguluHatId: string | null
  tamamlananlar: Set<string>
  onHatHover: (id: string | null) => void
  onHatToggle: (id: string) => void
}

type Taraf = 'sol' | 'sag'
type Nokta = { x: number; y: number }

const GENISLIK = 740
const SATIR_Y = 38
const ROZET_W = 164
/** Kartın üst kenarı: üstünde ad, voltaj ve üstten dolaşan kablolar için yer kalır */
const KART_UST = 78
/** Kart türüne göre çizim ölçeği; yanlarda kablo şeridi kalacak şekilde */
const OLCEK = { uno: 0.76, mega: 0.8, stm32f407: 0.5, esp32: 1, 'deneyap-mini-v2': 0.92 } as const

function kisalt(metin: string, max: number): string {
  return metin.length <= max ? metin : `${metin.slice(0, max - 1)}…`
}

/** Bileşenleri, pinlerinin kartta durduğu tarafa yakın sütuna dağıtır */
function taraflaraBol(
  baglantilar: BaglantiHatti[],
  konum: (hat: BaglantiHatti) => Nokta | null
): Record<Taraf, BaglantiHatti[]> {
  const gruplar = new Map<string, BaglantiHatti[]>()
  for (const h of baglantilar) gruplar.set(h.bilesen, [...(gruplar.get(h.bilesen) ?? []), h])

  const ortalama = (liste: BaglantiHatti[], eksen: 'x' | 'y'): number => {
    // Güç hatlarının birden çok yeri olduğundan yön, sinyal pinlerinden belirlenir
    const sinyal = liste.filter((h) => !/^(gnd|5v|3\.3v|3v3|vcc|vin)/i.test(h.kartPini))
    const noktalar = (sinyal.length ? sinyal : liste).map(konum).filter((n): n is Nokta => n !== null)
    return noktalar.length ? noktalar.reduce((t, n) => t + n[eksen], 0) / noktalar.length : GENISLIK / 2
  }

  const sirali = [...gruplar.values()].sort((a, b) => ortalama(a, 'x') - ortalama(b, 'x'))
  const sonuc: Record<Taraf, BaglantiHatti[][]> = { sol: [], sag: [] }
  let solSatir = 0
  for (const grup of sirali) {
    const sola = gruplar.size === 1 || solSatir + grup.length / 2 <= baglantilar.length / 2
    sonuc[sola ? 'sol' : 'sag'].push(grup)
    if (sola) solSatir += grup.length
  }
  const duzle = (liste: BaglantiHatti[][]): BaglantiHatti[] => liste.sort((a, b) => ortalama(a, 'y') - ortalama(b, 'y')).flat()
  return { sol: duzle(sonuc.sol), sag: duzle(sonuc.sag) }
}

/** Gerçek kart çizimi üzerinde, kabloların pinlere gittiği bağlantı şeması */
function GercekKartSemasi({
  kilavuz,
  tanim,
  vurguluBilesen,
  vurguluHatId,
  tamamlananlar,
  onHatHover,
  onHatToggle
}: Props): ReactElement {
  const t = useT()
  const olcek = OLCEK[tanim.tur]
  const board = tanim.board
  const kart = { x: GENISLIK / 2 - (board.w * olcek) / 2, y: KART_UST, w: board.w * olcek, h: board.h * olcek }
  const tasi = (n: Nokta): Nokta => ({ x: kart.x + (n.x - board.x) * olcek, y: kart.y + (n.y - board.y) * olcek })
  const adaylar = (hat: BaglantiHatti): Nokta[] => kartPinKonumlari(tanim, hat.kartPini).map(tasi)

  const taraflar = taraflaraBol(kilavuz.baglantilar, (h) => adaylar(h)[0] ?? null)
  const satir = Math.max(taraflar.sol.length, taraflar.sag.length, 1)
  const ilkY = Math.max(KART_UST - 6, kart.y + kart.h / 2 - ((satir - 1) * SATIR_Y) / 2)
  const svgH = Math.max(kart.y + kart.h + 52, ilkY + satir * SATIR_Y + 8)
  const vurguluVar = Boolean(vurguluHatId || vurguluBilesen)
  const kullanim = new Map<string, number>()

  const hatlar = (['sol', 'sag'] as const).flatMap((taraf) =>
    taraflar[taraf].map((hat, sira) => {
      const y = ilkY + sira * SATIR_Y
      const kenarX = taraf === 'sol' ? 10 + ROZET_W : GENISLIK - 10 - ROZET_W
      // GND gibi birden çok yeri olan pinlerde en yakın ve en az dolu olanı seç
      const uygunluk = (n: Nokta): number =>
        Math.abs(n.x - kenarX) + Math.abs(n.y - y) * 0.5 + (kullanim.get(`${n.x}:${n.y}`) ?? 0) * 60
      const pin = adaylar(hat).sort((a, b) => uygunluk(a) - uygunluk(b))[0]
      if (pin) kullanim.set(`${pin.x}:${pin.y}`, (kullanim.get(`${pin.x}:${pin.y}`) ?? 0) + 1)

      let yol: string | null = null
      if (pin) {
        const bosluk = taraf === 'sol' ? kart.x - kenarX : kenarX - (kart.x + kart.w)
        const adim = Math.max(2.5, Math.min(8, (bosluk - 10) / Math.max(1, taraflar[taraf].length)))
        const serit = (yan: Taraf): number =>
          yan === 'sol' ? kart.x - 6 - sira * adim : kart.x + kart.w + 6 + sira * adim
        const yakin = serit(taraf)
        const kenar = pinKenari(tanim.tur === 'mega', pin, kart)
        // Sağ ve sol kablolar aynı şeride binmesin diye sağdakiler yarım adım kaydırılır
        const kaydir = taraf === 'sag' ? 1 : 0
        const ustY = kart.y - 7 - (sira % 6) * 4 - kaydir * 2
        const altY = kart.y + kart.h + 6 + (sira % 8) * 5 + kaydir * 2.5
        const bas: Array<[number, number]> = [
          [kenarX, y],
          [yakin, y]
        ]
        if (kenar === taraf) yol = kosemliYol([...bas, [yakin, pin.y], [pin.x, pin.y]])
        else if (kenar === 'ust') yol = kosemliYol([...bas, [yakin, ustY], [pin.x, ustY], [pin.x, pin.y]])
        else if (kenar === 'alt') yol = kosemliYol([...bas, [yakin, altY], [pin.x, altY], [pin.x, pin.y]])
        else {
          // Karşı kenardaki pin: kartın üstünden ya da altından dolaş
          const araY = pin.y < kart.y + kart.h / 2 ? ustY : altY
          yol = kosemliYol([...bas, [yakin, araY], [serit(kenar), araY], [serit(kenar), pin.y], [pin.x, pin.y]])
        }
      }
      return { hat, taraf, y, pin, yol }
    })
  )

  const durum = (hat: BaglantiHatti): { renk: string; aktif: boolean; tamam: boolean; saydamlik: number } => {
    const aktif = vurguluHatId === hat.id || (vurguluBilesen !== null && hat.bilesen === vurguluBilesen)
    const tamam = tamamlananlar.has(hat.id)
    return {
      renk: KABLO_RENK_HEX[hat.renk]?.hex ?? '#38bdf8',
      aktif,
      tamam,
      saydamlik: vurguluVar ? (aktif ? 1 : 0.2) : tamam ? 0.68 : 0.96
    }
  }
  const olaylar = (hat: BaglantiHatti): { onMouseEnter: () => void; onMouseLeave: () => void; onClick: () => void } => ({
    onMouseEnter: () => onHatHover(hat.id),
    onMouseLeave: () => onHatHover(null),
    onClick: () => onHatToggle(hat.id)
  })
  const ipucu = (hat: BaglantiHatti): string =>
    `${hat.bilesen} (${hat.bilesenPini}) → ${hat.kartPini} · ${KABLO_RENK_HEX[hat.renk]?.ad ?? hat.renk} kablo${hat.not ? `\n${hat.not}` : ''}`

  return (
    <svg
      viewBox={`0 0 ${GENISLIK} ${svgH}`}
      className="h-auto w-full select-none rounded-panel border border-hairline"
      role="img"
      aria-label={`${kilavuz.kartAdi} ${t('etkileşimli bağlantı şeması')}`}
    >
      <rect x={0} y={0} width={GENISLIK} height={svgH} rx={8} style={{ fill: 'var(--bg-inset)' }} />

      <text x={GENISLIK / 2} y={20} textAnchor="middle" style={{ fill: 'var(--text-primary)' }} fontSize="12" fontWeight="700" fontFamily="Inter, system-ui, sans-serif">
        {kisalt(kilavuz.kartAdi, 34)}
      </text>
      <text x={GENISLIK / 2} y={34} textAnchor="middle" style={{ fill: kilavuz.mantikVoltaj === '3.3V' ? 'var(--accent-text)' : 'var(--status-warn)' }} fontSize="9" fontWeight="600" fontFamily="JetBrains Mono, ui-monospace, monospace">
        {kilavuz.mantikVoltaj} {t('LOJİK')}
      </text>

      <g transform={`translate(${kart.x} ${kart.y}) scale(${olcek}) translate(${-board.x} ${-board.y})`}>
        <KartGovdesi tanim={tanim} />
      </g>

      {/* Kablolar ve pin işaretleri, kartın üstünde */}
      {hatlar.map(({ hat, pin, yol }) => {
        if (!pin || !yol) return null
        const { renk, aktif, tamam, saydamlik } = durum(hat)
        return (
          <g key={`kablo-${hat.id}`} style={{ opacity: saydamlik, transition: 'opacity 150ms ease' }} className="cursor-pointer" {...olaylar(hat)}>
            <title>{ipucu(hat)}</title>
            <path d={yol} fill="none" stroke="transparent" strokeWidth={9} />
            {aktif && <path d={yol} fill="none" stroke={renk} strokeWidth={6} strokeOpacity={0.3} strokeLinecap="round" />}
            <path d={yol} fill="none" stroke={renk} strokeWidth={aktif ? 2.8 : 1.8} strokeLinecap="round" strokeDasharray={tamam && !aktif ? '5 3' : undefined} />
            <circle cx={pin.x} cy={pin.y} r={aktif ? 5.5 : 4} fill={renk} fillOpacity={0.35} stroke={renk} strokeWidth={1.8} />
          </g>
        )
      })}

      {/* Bileşen rozetleri */}
      {hatlar.map(({ hat, taraf, y, pin }) => {
        const { renk, aktif, tamam, saydamlik } = durum(hat)
        const x = taraf === 'sol' ? 10 : GENISLIK - 10 - ROZET_W
        // Kartta olmayan pinde nokta çizilmez; uyarı yazısına yer açılır
        const yaziX = tamam ? x + 18 : taraf === 'sol' || !pin ? x + 7 : x + 18
        return (
          <g key={hat.id} style={{ opacity: saydamlik, transition: 'opacity 150ms ease' }} className="cursor-pointer" {...olaylar(hat)}>
            <title>{ipucu(hat)}</title>
            <rect
              x={x}
              y={y - 15}
              width={ROZET_W}
              height={30}
              rx={6}
              style={{
                fill: aktif ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                stroke: tamam ? 'var(--status-success)' : aktif ? 'var(--accent-text)' : 'var(--border-strong)'
              }}
              strokeWidth={aktif || tamam ? 1.25 : 0.9}
              strokeDasharray={pin ? undefined : '4 3'}
            />
            {pin && <circle cx={taraf === 'sol' ? x + ROZET_W - 9 : x + 9} cy={y} r={3.5} fill={renk} />}
            {tamam && <circle cx={taraf === 'sol' ? x + 9 : x + ROZET_W - 9} cy={y} r={4.2} style={{ fill: 'var(--status-success)' }} />}
            <text x={yaziX} y={y - 2} style={{ fill: 'var(--text-primary)' }} fontSize="10" fontWeight="600" fontFamily="Inter, system-ui, sans-serif">
              {kisalt(hat.bilesen, 24)}
            </text>
            <text x={yaziX} y={y + 10} style={{ fill: 'var(--text-muted)' }} fontSize={pin ? 9 : 8.4} fontFamily="JetBrains Mono, ui-monospace, monospace">
              {kisalt(hat.bilesenPini, 10)} → <tspan style={{ fill: 'var(--accent-text)' }} fontWeight="700">{kisalt(hat.kartPini, 14)}</tspan>
              {!pin && <tspan style={{ fill: 'var(--status-warn)' }}> · {t('kartta yok')}</tspan>}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export default GercekKartSemasi
