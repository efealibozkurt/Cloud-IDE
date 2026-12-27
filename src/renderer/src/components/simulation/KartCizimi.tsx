import { type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactElement } from 'react'
import {
  BILESEN_TANIMLARI,
  bilesenDegerAraligi,
  bilesenKartKutusu,
  bilesenPinHaritasi,
  LED_RENKLERI,
  MODEL_BILESEN_TURLERI,
  simulasyonYuksekligi,
  type KartSimulasyonTanimı,
  type SimBilesen,
  type SimulasyonPini
} from '@shared/kartSimulasyonu'
import { modelDegerMetni, simulasyonModeliBul, type SimulasyonModeli } from '@shared/simulasyonModelleri'
import type { LcdDurumu } from './UnoSimulator'

export interface BuzzerDurumu {
  caliyor: boolean
  frekans: number | null
}

interface Props {
  tanim: KartSimulasyonTanimı
  bilesenler: SimBilesen[]
  seciliPin: string | null
  kullanilanPinler: ReadonlySet<string>
  pinDurumlari: Readonly<Record<string, boolean>>
  parlakliklar: Readonly<Record<string, number>>
  basiliIdler: ReadonlySet<string>
  lcdDurumlari: Readonly<Record<string, LcdDurumu | null>>
  servoAcilari: Readonly<Record<string, number | null>>
  buzzerDurumlari: Readonly<Record<string, BuzzerDurumu>>
  txAktif: boolean
  calisiyor: boolean
  onPinSec: (pinId: string) => void
  onButonBasla: (id: string) => void
  onButonBirak: (id: string) => void
  onBilesenSil: (id: string) => void
  onGerilimDegistir: (id: string) => void
  onDavranisDegistir: (id: string) => void
  onDegerDegistir: (id: string, deger: number) => void
  onModelDegerDegistir: (id: string, anahtar: string, deger: number) => void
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

function kabloRengi(b: SimBilesen, rol?: string): string {
  const model = b.modelId ? simulasyonModeliBul(b.modelId) : undefined
  if (model) return model.renk ?? '#a78bfa'
  if (b.tur === 'led') return LED_RENKLERI[b.renk ?? 'sari'].hex
  if (b.tur === 'buton') return b.gerilim === 'vcc' ? '#f97316' : '#38bdf8'
  if (b.tur === 'rgb-led') {
    if (rol === 'r') return '#ef4444'
    if (rol === 'g') return '#22c55e'
    if (rol === 'b') return '#3b82f6'
  }
  if (b.tur === 'potansiyometre' || b.tur === 'ldr' || b.tur === 'hc-sr04') return '#38bdf8'
  if (b.tur === 'servo' || b.tur === 'buzzer' || b.tur === 'lcd16x2') return '#f59e0b'
  return '#a78bfa'
}

function DegerKaydirici({
  etiket,
  deger,
  min,
  max,
  adim,
  birim,
  onDegistir
}: {
  etiket: string
  deger: number
  min: number
  max: number
  adim: number
  birim: string
  onDegistir: (deger: number) => void
}): ReactElement {
  return (
    <foreignObject x={50} y={47} width={124} height={26}>
      <div className="flex h-full w-full items-center">
        <input
          type="range"
          aria-label={`${etiket} (${birim})`}
          min={min}
          max={max}
          step={adim}
          value={deger}
          onChange={(e) => onDegistir(Number(e.target.value))}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="h-4 w-full cursor-pointer accent-sky-400"
        />
      </div>
    </foreignObject>
  )
}

function ModelIkonu({ model, aktif }: { model?: SimulasyonModeli; aktif?: boolean }): ReactElement {
  const renk = model?.renk ?? '#a78bfa'
  const ikon = model?.ikon ?? 'cips'
  return (
    <g transform="translate(28 42)">
      <circle r={22} fill={renk} opacity={aktif ? 0.25 : 0.12} />
      {ikon === 'isi' && (
        <g>
          <rect x={-4} y={-17} width={8} height={22} rx={4} fill="#1f2937" stroke={renk} strokeWidth={1.4} />
          <circle cy={9} r={8} fill={renk} stroke="#0f172a" strokeWidth={1.1} />
          <line x1={0} y1={-10} x2={0} y2={8} stroke={renk} strokeWidth={2.4} strokeLinecap="round" />
        </g>
      )}
      {ikon === 'alev' && (
        <path d="M 0 -18 C 10 -8 14 0 10 9 C 7 17 -7 17 -10 9 C -14 0 -7 -6 0 -18 Z" fill={renk} opacity={0.85} stroke="#0f172a" strokeWidth={1} />
      )}
      {(ikon === 'nem' || ikon === 'yagmur' || ikon === 'gaz') && (
        <g>
          <path d="M 0 -17 C 8 -5 13 1 13 7 C 13 15 6 18 0 18 C -6 18 -13 15 -13 7 C -13 1 -8 -5 0 -17 Z" fill={renk} opacity={0.8} stroke="#0f172a" strokeWidth={1} />
          {ikon === 'gaz' && (
            <g fill="none" stroke="#e2e8f0" strokeWidth={1.3} strokeLinecap="round" opacity={0.8}>
              <path d="M -7 4 Q 0 0 7 4" />
              <path d="M -8 9 Q 0 5 8 9" />
            </g>
          )}
        </g>
      )}
      {ikon === 'ses' && (
        <g>
          <rect x={-15} y={-10} width={12} height={20} rx={5} fill="#1f2937" stroke={renk} strokeWidth={1.3} />
          <path d="M 0 -11 L 10 -17 L 10 17 L 0 11 Z" fill={renk} opacity={0.8} />
          <path d="M 15 -8 Q 21 0 15 8 M 19 -12 Q 27 0 19 12" fill="none" stroke={renk} strokeWidth={1.5} strokeLinecap="round" />
        </g>
      )}
      {!['isi', 'alev', 'nem', 'yagmur', 'gaz', 'ses'].includes(ikon) && (
        <g>
          <rect x={-14} y={-13} width={28} height={26} rx={4} fill="#1b2430" stroke={renk} strokeWidth={1.4} />
          {[-8, -3, 2, 7].map((x) => (
            <g key={x} stroke={renk} strokeWidth={1.4} strokeLinecap="round">
              <line x1={x} y1={-16} x2={x} y2={-13} />
              <line x1={x} y1={13} x2={x} y2={16} />
            </g>
          ))}
          <circle r={5} fill={renk} opacity={aktif ? 0.95 : 0.5} />
        </g>
      )}
    </g>
  )
}

function ModelSatirKaydirici({
  etiket,
  deger,
  min,
  max,
  adim,
  onDegistir
}: {
  etiket: string
  deger: number
  min: number
  max: number
  adim: number
  onDegistir: (deger: number) => void
}): ReactElement {
  return (
    <foreignObject x={48} y={-4} width={74} height={18}>
      <div className="flex h-full w-full items-center">
        <input
          type="range"
          aria-label={etiket}
          min={min}
          max={max}
          step={adim}
          value={deger}
          onChange={(e) => onDegistir(Number(e.target.value))}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="h-4 w-full cursor-pointer"
          style={{ accentColor: 'var(--accent)' }}
        />
      </div>
    </foreignObject>
  )
}

/** İndirilebilir model bileşenlerinin kartı (analog sensör, dijital sensör, BME280) */
function ModelKarti({
  bilesen,
  sira,
  baslangic,
  onDegerDegistir,
  onModelDegerDegistir,
  onSil
}: {
  bilesen: SimBilesen
  sira: number
  baslangic: number
  onDegerDegistir: (deger: number) => void
  onModelDegerDegistir: (anahtar: string, deger: number) => void
  onSil: () => void
}): ReactElement {
  const kutu = bilesenKartKutusu(sira, baslangic)
  const { x, y, w, h } = kutu
  const model = bilesen.modelId ? simulasyonModeliBul(bilesen.modelId) : undefined
  const harita = bilesenPinHaritasi(bilesen)
  const roller = BILESEN_TANIMLARI[bilesen.tur].pinRolleri
  const pinEtiketi =
    roller.length > 1 ? roller.map((r) => harita[r.rol] ?? '—').join(' · ') : (harita[roller[0]?.rol ?? 'ana'] ?? bilesen.pin)
  const renk = model?.renk ?? '#a78bfa'

  const silDugmesi = (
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
  )

  const i2cModeli = bilesen.tur !== 'analog-sensor' && bilesen.tur !== 'dijital-sensor'
  if (i2cModeli) {
    const alanlar = model?.degerAlanlari ?? []
    return (
      <g transform={`translate(${x} ${y})`}>
        <g>
          <rect width={w} height={h} rx={10} fill="var(--bg-elevated)" stroke="var(--border-strong)" strokeWidth={1.2} />
          <rect x={0} y={10} width={3} height={h - 20} rx={1.5} fill={renk} opacity={0.85} />
          <text x={8} y={14} fill="var(--text-primary)" fontSize={10.5} fontWeight={600} fontFamily="Inter, system-ui, sans-serif">
            {bilesen.etiket}
          </text>
          <text x={w - 26} y={14} textAnchor="end" fill="var(--text-muted)" fontSize={8.5} fontFamily="ui-monospace, monospace">
            {model?.veriyoluEtiketi ?? 'I2C'} {pinEtiketi.replace(' · ', '/')}
          </text>
          {alanlar.map((alan, i) => {
            const satirY = 33 + i * 18
            const deger = bilesen.modelDegerleri?.[alan.anahtar] ?? alan.varsayilan
            const ondalik = alan.adim <= 0.05 ? 2 : alan.adim < 1 ? 1 : 0
            return (
              <g key={alan.anahtar}>
                <text x={8} y={satirY + 3} fill="var(--text-muted)" fontSize={8} fontFamily="Inter, system-ui, sans-serif">
                  {alan.etiket}
                </text>
                <g transform={`translate(0 ${satirY})`}>
                  <ModelSatirKaydirici
                    etiket={`${bilesen.etiket} ${alan.etiket}`}
                    deger={deger}
                    min={alan.min}
                    max={alan.max}
                    adim={alan.adim}
                    onDegistir={(d) => onModelDegerDegistir(alan.anahtar, d)}
                  />
                </g>
                <text x={w - 8} y={satirY + 3} textAnchor="end" fill="var(--accent-text)" fontSize={7.8} fontWeight={600} fontFamily="Inter, system-ui, sans-serif">
                  {deger.toFixed(ondalik)} {alan.birim}
                </text>
              </g>
            )
          })}
          {silDugmesi}
        </g>
      </g>
    )
  }

  const analogMu = bilesen.tur === 'analog-sensor'
  const yuzde = bilesen.deger ?? 50
  const dijitalAktif = !analogMu && yuzde >= 50
  const durumMetni = analogMu ? (model ? modelDegerMetni(model, yuzde) : `%${Math.round(yuzde)}`) : dijitalAktif ? 'Algılandı' : 'Normal'
  const degistir = (): void => {
    if (!analogMu) onDegerDegistir(dijitalAktif ? 0 : 100)
  }
  const pinRozetGenislik = Math.max(34, Math.min(120, pinEtiketi.length * 5.5 + 10))

  return (
    <g transform={`translate(${x} ${y})`}>
      <g
        role={analogMu ? undefined : 'button'}
        tabIndex={analogMu ? undefined : 0}
        aria-label={analogMu ? undefined : `${bilesen.etiket} · ${bilesen.pin} sensörü; durumu değiştirmek için tıkla`}
        aria-pressed={analogMu ? undefined : dijitalAktif}
        onClick={analogMu ? undefined : (e) => {
          e.stopPropagation()
          degistir()
        }}
        onKeyDown={
          analogMu
            ? undefined
            : (e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault()
                  degistir()
                }
              }
        }
        className={analogMu ? undefined : 'cursor-pointer outline-none'}
      >
        <rect
          width={w}
          height={h}
          rx={10}
          fill="var(--bg-elevated)"
          stroke={dijitalAktif ? 'var(--accent)' : 'var(--border-strong)'}
          strokeWidth={1.2}
        />
        <rect x={0} y={10} width={3} height={h - 20} rx={1.5} fill={renk} opacity={0.85} />
        <ModelIkonu model={model} aktif={dijitalAktif || analogMu} />
        <text x={54} y={23} fill="var(--text-primary)" fontSize={11} fontWeight={600} fontFamily="Inter, system-ui, sans-serif">
          {bilesen.etiket}
        </text>
        <g transform="translate(54 29)">
          <rect width={pinRozetGenislik} height={15} rx={4} fill="var(--bg-inset)" stroke="var(--border-hairline)" strokeWidth={1} />
          <text x={pinRozetGenislik / 2} y={11} textAnchor="middle" fill="var(--accent-text)" fontSize={9.2} fontFamily="ui-monospace, monospace" fontWeight={600}>
            {pinEtiketi}
          </text>
        </g>
        {analogMu ? (
          <>
            <text x={w - 12} y={40} textAnchor="end" fill="var(--accent-text)" fontSize={10} fontWeight={600} fontFamily="Inter, system-ui, sans-serif">
              {durumMetni}
            </text>
            <DegerKaydirici
              etiket={bilesen.etiket}
              deger={yuzde}
              min={0}
              max={100}
              adim={1}
              birim="%"
              onDegistir={onDegerDegistir}
            />
          </>
        ) : (
          <text x={54} y={63} fill={dijitalAktif ? 'var(--accent-text)' : 'var(--text-muted)'} fontSize={10} fontFamily="Inter, system-ui, sans-serif">
            {durumMetni}
          </text>
        )}
        {silDugmesi}
      </g>
    </g>
  )
}

function BilesenKarti({
  bilesen,
  sira,
  baslangic,
  parlak,
  pinParlakliklari,
  basili,
  lcdDurumu,
  servoAcisi,
  buzzerDurumu,
  onButonBasla,
  onButonBirak,
  onSil,
  onGerilimDegistir,
  onDavranisDegistir,
  onDegerDegistir,
  onModelDegerDegistir
}: {
  bilesen: SimBilesen
  sira: number
  baslangic: number
  parlak: number
  pinParlakliklari: Readonly<Record<string, number>>
  basili: boolean
  lcdDurumu: LcdDurumu | null | undefined
  servoAcisi: number | null | undefined
  buzzerDurumu: BuzzerDurumu | undefined
  onButonBasla: () => void
  onButonBirak: () => void
  onSil: () => void
  onGerilimDegistir: () => void
  onDavranisDegistir: () => void
  onDegerDegistir: (deger: number) => void
  onModelDegerDegistir: (anahtar: string, deger: number) => void
}): ReactElement {
  if ((MODEL_BILESEN_TURLERI as readonly string[]).includes(bilesen.tur)) {
    return (
      <ModelKarti
        bilesen={bilesen}
        sira={sira}
        baslangic={baslangic}
        onDegerDegistir={onDegerDegistir}
        onModelDegerDegistir={onModelDegerDegistir}
        onSil={onSil}
      />
    )
  }
  const kutu = bilesenKartKutusu(sira, baslangic)
  const { x, y, w, h } = kutu
  const harita = bilesenPinHaritasi(bilesen)
  const roller = BILESEN_TANIMLARI[bilesen.tur].pinRolleri
  const led = bilesen.tur === 'led' ? LED_RENKLERI[bilesen.renk ?? 'sari'] : null
  const relayCekti = bilesen.tur === 'role' && parlak > 0.5
  const aralik = bilesenDegerAraligi(bilesen.tur)
  const deger = bilesen.deger ?? aralik?.varsayilan ?? 0
  const sliderVar = aralik !== null && (bilesen.tur === 'potansiyometre' || bilesen.tur === 'ldr' || bilesen.tur === 'hc-sr04')
  const lcd = bilesen.tur === 'lcd16x2'
  const rgbParlak = {
    r: pinParlakliklari[harita.r ?? ''] ?? 0,
    g: pinParlakliklari[harita.g ?? ''] ?? 0,
    b: pinParlakliklari[harita.b ?? ''] ?? 0
  }
  const rgbRenk = `rgb(${Math.round(rgbParlak.r * 255)}, ${Math.round(rgbParlak.g * 255)}, ${Math.round(rgbParlak.b * 255)})`
  const rgbAcik = Math.max(rgbParlak.r, rgbParlak.g, rgbParlak.b) > 0.08
  const buzzerCalıyor = buzzerDurumu?.caliyor ?? parlak > 0.08

  let durumMetni = ''
  let aktif = false
  if (bilesen.tur === 'led') {
    aktif = parlak > 0.08
    durumMetni = aktif ? `Yanıyor · %${Math.round(Math.min(1, parlak) * 100)}` : 'Sönük'
  } else if (bilesen.tur === 'buton') {
    aktif = basili
    durumMetni = basili ? 'BASILI' : 'bırakıldı'
  } else if (bilesen.tur === 'role') {
    aktif = relayCekti
    durumMetni = relayCekti ? 'ÇEKTİ · kontak kapalı' : 'BIRAKTI · kontak açık'
  } else if (bilesen.tur === 'buzzer') {
    aktif = buzzerCalıyor
    durumMetni = buzzerCalıyor
      ? `Çalıyor${buzzerDurumu?.frekans ? ` · ${buzzerDurumu.frekans} Hz` : ''}`
      : 'Sessiz'
  } else if (bilesen.tur === 'potansiyometre' || bilesen.tur === 'ldr') {
    durumMetni = `%${Math.round(deger)}`
  } else if (bilesen.tur === 'hc-sr04') {
    durumMetni = `${Math.round(deger)} cm`
  } else if (bilesen.tur === 'servo') {
    aktif = servoAcisi !== null && servoAcisi !== undefined
    durumMetni = aktif ? `${servoAcisi}°` : 'sinyal yok'
  } else if (bilesen.tur === 'rgb-led') {
    aktif = rgbAcik
    durumMetni = rgbAcik ? rgbRenk : 'Sönük'
  } else if (bilesen.tur === 'lcd16x2') {
    durumMetni = lcdDurumu?.ekranAcik ? 'açık' : 'kapalı'
  }

  const pinEtiketi =
    roller.length > 1 ? roller.map((r) => harita[r.rol] ?? '—').join(' · ') : (harita[roller[0]?.rol ?? 'ana'] ?? bilesen.pin)
  const pinRozetGenislik = Math.max(34, Math.min(lcd ? 34 : 128, pinEtiketi.length * 5.5 + 10))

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

        {bilesen.tur === 'buzzer' && (
          <g transform="translate(27 42)">
            {buzzerCalıyor && <circle r={22} fill="#f59e0b" opacity={0.12} />}
            <rect x={-16} y={-12} width={21} height={24} rx={4} fill="#1f2937" stroke="#64748b" strokeWidth={1.2} />
            <circle cx={-5.5} cy={0} r={5} fill="#0f172a" stroke="#94a3b8" strokeWidth={0.9} />
            <path d="M 5 -11 L 16 -16 L 16 16 L 5 11 Z" fill="#334155" stroke="#64748b" strokeWidth={1.1} strokeLinejoin="round" />
            {buzzerCalıyor && (
              <g fill="none" stroke="#fbbf24" strokeWidth={1.5} strokeLinecap="round">
                <path d="M 20 -8 Q 25 0 20 8" />
                <path d="M 24 -12 Q 31 0 24 12" opacity={0.65} />
              </g>
            )}
          </g>
        )}

        {bilesen.tur === 'potansiyometre' && (
          <g transform="translate(28 42)">
            <circle r={18} fill="#1f2937" stroke="#64748b" strokeWidth={1.3} />
            <circle r={12} fill="#334155" stroke="#475569" strokeWidth={0.8} />
            <g transform={`rotate(${(deger / 100) * 270 - 135})`}>
              <line x1={0} y1={0} x2={0} y2={-13} stroke="#38bdf8" strokeWidth={2.6} strokeLinecap="round" />
              <circle cy={-13} r={2.2} fill="#e0f2fe" />
            </g>
            <circle r={3} fill="#0f172a" />
          </g>
        )}

        {bilesen.tur === 'ldr' && (
          <g transform="translate(28 42)">
            <circle r={20} fill="#facc15" opacity={0.08 + (deger / 100) * 0.28} />
            <circle r={10} fill="#fde68a" opacity={0.35 + (deger / 100) * 0.5} stroke="#f59e0b" strokeWidth={1.2} />
            <g stroke="#fbbf24" strokeWidth={1.6} strokeLinecap="round">
              {[0, 45, 90, 135, 180, 225, 270, 315].map((derece) => (
                <line key={derece} x1={0} y1={0} x2={0} y2={-16} transform={`rotate(${derece})`} opacity={0.35 + (deger / 100) * 0.6} />
              ))}
            </g>
            <path d="M -6 16 Q 0 20 6 16" fill="none" stroke="#38bdf8" strokeWidth={2} strokeLinecap="round" />
          </g>
        )}

        {bilesen.tur === 'servo' && (
          <g transform="translate(28 42)">
            <rect x={-18} y={-14} width={36} height={28} rx={4} fill="#1e293b" stroke="#64748b" strokeWidth={1.2} />
            <circle r={11} fill="#334155" stroke="#64748b" strokeWidth={1} />
            <g transform={`rotate(${servoAcisi ?? 0})`}>
              <rect x={-2.6} y={-18} width={5.2} height={17} rx={2.2} fill={servoAcisi === null || servoAcisi === undefined ? '#64748b' : '#38bdf8'} />
              <circle cy={-18} r={3.6} fill="#e2e8f0" />
            </g>
            <circle r={3.8} fill="#0f172a" stroke="#94a3b8" strokeWidth={0.7} />
          </g>
        )}

        {bilesen.tur === 'rgb-led' && (
          <g transform="translate(28 42)">
            <circle r={22} fill={rgbRenk} opacity={rgbAcik ? 0.22 : 0.04} />
            <circle r={13} fill={rgbAcik ? rgbRenk : '#334155'} opacity={rgbAcik ? 0.75 : 0.5} stroke="#0f172a" strokeWidth={1.2} />
            <circle r={7.5} fill={rgbAcik ? '#f8fafc' : '#475569'} opacity={rgbAcik ? 0.45 : 0.5} />
            <circle cx={-8} cy={18} r={3} fill="#ef4444" opacity={0.35 + rgbParlak.r * 0.65} />
            <circle cx={0} cy={20} r={3} fill="#22c55e" opacity={0.35 + rgbParlak.g * 0.65} />
            <circle cx={8} cy={18} r={3} fill="#3b82f6" opacity={0.35 + rgbParlak.b * 0.65} />
          </g>
        )}

        {bilesen.tur === 'hc-sr04' && (
          <g transform="translate(28 42)">
            <rect x={-20} y={-15} width={40} height={30} rx={3} fill="#1e293b" stroke="#64748b" strokeWidth={1.2} />
            <circle cx={-9} cy={0} r={9} fill="#0f172a" stroke="#94a3b8" strokeWidth={1.6} />
            <circle cx={9} cy={0} r={9} fill="#0f172a" stroke="#94a3b8" strokeWidth={1.6} />
            <circle cx={-9} cy={0} r={4} fill="none" stroke="#64748b" strokeWidth={0.8} />
            <circle cx={9} cy={0} r={4} fill="none" stroke="#64748b" strokeWidth={0.8} />
            <text x={0} y={19} textAnchor="middle" fontSize={5.5} fill="#94a3b8" fontFamily="ui-monospace, monospace">
              TRIG · ECHO
            </text>
          </g>
        )}

        {/* LCD ekranı ayrı düzen: kartın neredeyse tamamı ekran */}
        {lcd ? (
          <g>
            <text x={10} y={16} fill="var(--text-primary)" fontSize={10.5} fontWeight={600} fontFamily="Inter, system-ui, sans-serif">
              {bilesen.etiket}
            </text>
            <text x={w - 26} y={16} textAnchor="end" fill="var(--text-muted)" fontSize={8.5} fontFamily="ui-monospace, monospace">
              {harita.rs} · {harita.e}
            </text>
            <rect x={8} y={24} width={w - 16} height={h - 32} rx={4} fill={lcdDurumu?.ekranAcik === false ? '#1f2937' : '#173f5f'} stroke="#0f172a" strokeWidth={1.4} />
            {lcdDurumu?.ekranAcik === false ? (
              <text x={w / 2} y={53} textAnchor="middle" fill="#64748b" fontSize={9} fontFamily="Inter, system-ui, sans-serif">
                ekran kapalı
              </text>
            ) : (
              <g fill="#e0f2fe" fontSize={10.5} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
                <text x={13} y={46}>
                  {(lcdDurumu?.satirlar[0] ?? '').padEnd(16, ' ')}
                </text>
                <text x={13} y={64}>
                  {(lcdDurumu?.satirlar[1] ?? '').padEnd(16, ' ')}
                </text>
              </g>
            )}
            <rect x={8} y={24} width={w - 16} height={h - 32} rx={4} fill="url(#lcdParlama)" pointerEvents="none" />
            <defs>
              <linearGradient id="lcdParlama" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.12" />
                <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
            </defs>
          </g>
        ) : (
          <>
            {/* Etiket ve durum */}
            <text x={54} y={23} fill="var(--text-primary)" fontSize={11.5} fontWeight={600} fontFamily="Inter, system-ui, sans-serif">
              {bilesen.etiket}
            </text>
            <g transform="translate(54 29)">
              <rect width={pinRozetGenislik} height={15} rx={4} fill="var(--bg-inset)" stroke="var(--border-hairline)" strokeWidth={1} />
              <text x={pinRozetGenislik / 2} y={11} textAnchor="middle" fill="var(--accent-text)" fontSize={9.2} fontFamily="ui-monospace, monospace" fontWeight={600}>
                {pinEtiketi}
              </text>
            </g>
            {sliderVar ? (
              <>
                <text x={w - 12} y={40} textAnchor="end" fill="var(--accent-text)" fontSize={10} fontWeight={600} fontFamily="Inter, system-ui, sans-serif">
                  {durumMetni}
                </text>
                <DegerKaydirici
                  etiket={bilesen.etiket}
                  deger={deger}
                  min={aralik?.min ?? 0}
                  max={aralik?.max ?? 100}
                  adim={1}
                  birim={aralik?.birim ?? ''}
                  onDegistir={onDegerDegistir}
                />
              </>
            ) : (
              <text
                x={54}
                y={63}
                fill={aktif ? 'var(--accent-text)' : 'var(--text-muted)'}
                fontSize={10}
                fontFamily="Inter, system-ui, sans-serif"
              >
                {durumMetni}
              </text>
            )}
          </>
        )}

        {/* Buton davranışı (anlık / mandallı) */}
        {bilesen.tur === 'buton' && (
          <g
            role="button"
            tabIndex={0}
            aria-label={`Buton davranışı: ${bilesen.davranis === 'mandalli' ? 'Mandallı' : 'Anlık'}; değiştirmek için tıkla`}
            onClick={(e) => {
              e.stopPropagation()
              onDavranisDegistir()
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="cursor-pointer outline-none"
          >
            <rect
              x={94}
              y={28}
              width={76}
              height={19}
              rx={5}
              fill="var(--bg-inset)"
              stroke={bilesen.davranis === 'mandalli' ? '#fb923c' : 'var(--border-strong)'}
              strokeWidth={1}
            />
            <text
              x={132}
              y={40.5}
              textAnchor="middle"
              fill={bilesen.davranis === 'mandalli' ? '#fdba74' : '#7dd3fc'}
              fontSize={8.4}
              fontWeight={700}
              fontFamily="Inter, system-ui, sans-serif"
            >
              {bilesen.davranis === 'mandalli' ? 'MANDAL' : 'ANLIK'}
            </text>
          </g>
        )}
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
            onPointerDown={(e) => e.stopPropagation()}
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

function MegaKarti({
  board,
  parlakliklar,
  calisiyor
}: {
  board: { x: number; y: number; w: number; h: number }
  parlakliklar: Readonly<Record<string, number>>
  calisiyor: boolean
}): ReactElement {
  const d13 = parlakliklar.D13 ?? 0
  const { x, y, w, h } = board
  return (
    <g>
      {/* USB-B ve DC güç girişi */}
      <rect x={x + 20} y={y - 34} width={66} height={40} rx={4} fill="#94a3b8" stroke="#64748b" strokeWidth={1.2} />
      <rect x={x + 28} y={y - 28} width={50} height={16} rx={2} fill="#cbd5e1" />
      <text x={x + 53} y={y - 15} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#334155" fontFamily="Inter, system-ui, sans-serif">
        USB-B
      </text>
      <rect x={x + w - 92} y={y - 22} width={50} height={34} rx={6} fill="#1f2937" stroke="#475569" strokeWidth={1.2} />
      <circle cx={x + w - 67} cy={y - 5} r={8} fill="#0f172a" stroke="#64748b" strokeWidth={1.2} />
      <circle cx={x + w - 67} cy={y - 5} r={2.8} fill="#94a3b8" />
      <rect x={x + w - 136} y={y - 18} width={26} height={26} rx={4} fill="#ef4444" stroke="#b91c1c" strokeWidth={1.2} />
      <text x={x + w - 123} y={y + 20} textAnchor="middle" fontSize={6.5} fill="#d1fae5" fontFamily="ui-monospace, monospace">
        RESET
      </text>

      {/* PCB */}
      <rect x={x} y={y} width={w} height={h} rx={14} fill="#0b6670" stroke="#1ca7b0" strokeWidth={1.6} />
      <rect x={x + 8} y={y + 8} width={w - 16} height={h - 16} rx={10} fill="none" stroke="#0e7f88" strokeWidth={1} />
      <text x={x + w / 2} y={y + 30} textAnchor="middle" fontSize={11.5} fontWeight={800} letterSpacing={1.1} fill="#d1fae5" fontFamily="Inter, system-ui, sans-serif">
        ARDUINO MEGA 2560
      </text>

      {/* L / TX / RX göstergeleri */}
      <g>
        <circle cx={x + 174} cy={y + 48} r={6} fill="#facc15" opacity={calisiyor ? 0.12 + d13 * 0.35 : 0.06} />
        <circle cx={x + 174} cy={y + 48} r={3.8} fill={calisiyor && d13 > 0.08 ? '#fde047' : '#0f3d42'} stroke="#0f172a" strokeWidth={0.8} />
        <text x={x + 174} y={y + 60} textAnchor="middle" fontSize={6} fill="#d1fae5" fontFamily="ui-monospace, monospace">L</text>
        <circle cx={x + 192} cy={y + 48} r={3.8} fill="#0f3d42" stroke="#0f172a" strokeWidth={0.8} />
        <text x={x + 192} y={y + 60} textAnchor="middle" fontSize={6} fill="#d1fae5" fontFamily="ui-monospace, monospace">TX</text>
        <circle cx={x + 210} cy={y + 48} r={3.8} fill="#0f3d42" stroke="#0f172a" strokeWidth={0.8} />
        <text x={x + 210} y={y + 60} textAnchor="middle" fontSize={6} fill="#d1fae5" fontFamily="ui-monospace, monospace">RX</text>
      </g>

      {/* ATmega2560 */}
      <g>
        <rect x={x + 86} y={y + 82} width={136} height={74} rx={4} fill="#141920" stroke="#334155" strokeWidth={1.2} />
        {Array.from({ length: 10 }).map((_, i) => (
          <g key={i}>
            <rect x={x + 78} y={y + 88 + i * 6.4} width={6} height={2.6} fill="#94a3b8" opacity={0.8} />
            <rect x={x + 224} y={y + 88 + i * 6.4} width={6} height={2.6} fill="#94a3b8" opacity={0.8} />
          </g>
        ))}
        <circle cx={x + 94} cy={y + 91} r={2} fill="#475569" />
        <text x={x + 154} y={y + 118} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#cbd5e1" fontFamily="ui-monospace, monospace">
          ATMEGA2560
        </text>
        <text x={x + 154} y={y + 131} textAnchor="middle" fontSize={6.5} fill="#64748b" fontFamily="ui-monospace, monospace">
          16 MHz · 256 KB Flash
        </text>
      </g>

      {/* Kart özellikleri (pin etiketlerinin arasında kalan merkez alan) */}
      <g fill="#d1fae5" fontSize={8} textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" opacity={0.92}>
        <text x={x + w / 2} y={y + 222}>54 dijital G/Ç · 16 analog giriş</text>
        <text x={x + w / 2} y={y + 240}>4 donanımsal UART</text>
        <text x={x + w / 2} y={y + 258}>I2C: D20 (SDA) / D21 (SCL)</text>
        <text x={x + w / 2} y={y + 276}>SPI: D50–D53 (MISO/MOSI/SCK/SS)</text>
        <text x={x + w / 2} y={y + 294}>15 PWM: D2–D13, D44–D46</text>
        <text x={x + w / 2} y={y + 312}>8 KB SRAM · 4 KB EEPROM</text>
        <text x={x + w / 2} y={y + 340}>Güç: 7–12 V (VIN) veya USB 5 V</text>
      </g>
      <text x={x + w / 2} y={y + 600} textAnchor="middle" fontSize={7} fill="#a7f3d0" fontFamily="ui-monospace, monospace">
        ANALOG IN: A0 – A15
      </text>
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
      <rect x={178} y={23} width={56} height={16} rx={8} fill="#cbd5e1" />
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
  lcdDurumlari,
  servoAcilari,
  buzzerDurumlari,
  txAktif,
  calisiyor,
  onPinSec,
  onButonBasla,
  onButonBirak,
  onBilesenSil,
  onGerilimDegistir,
  onDavranisDegistir,
  onDegerDegistir,
  onModelDegerDegistir
}: Props): ReactElement {
  const baslangic = tanim.bilesenBaslangici
  const yukseklik = simulasyonYuksekligi(bilesenler.length, baslangic)
  const pinHaritasi = new Map(tanim.pinler.map((p) => [p.id, p]))
  const d13Parlak = parlakliklar.D13 ?? 0
  const board = tanim.board
  const pinKullanan = (pinId: string): { bilesen: SimBilesen; rol: string } | null => {
    for (const b of bilesenler) {
      const harita = bilesenPinHaritasi(b)
      for (const [rol, p] of Object.entries(harita)) {
        if (p === pinId) return { bilesen: b, rol }
      }
    }
    return null
  }

  return (
    <svg
      viewBox={`0 0 ${tanim.genislik} ${yukseklik}`}
      className="h-auto w-full select-none overflow-visible"
      role="img"
      aria-label={`${tanim.ad} etkileşimli kart simülasyonu`}
    >
      {/* Kart gövdesi */}
      {tanim.tur === 'mega' ? (
        <MegaKarti board={board} parlakliklar={parlakliklar} calisiyor={calisiyor} />
      ) : tanim.tur === 'esp32' ? (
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
        {bilesenler.flatMap((b, i) => {
          const kutu = bilesenKartKutusu(i, baslangic)
          const harita = bilesenPinHaritasi(b)
          const roller = BILESEN_TANIMLARI[b.tur].pinRolleri
          return roller.map((rol) => {
            const pinId = harita[rol.rol]
            const pin = pinId ? pinHaritasi.get(pinId) : undefined
            if (!pin) return null
            const parlak = parlakliklar[pin.id] ?? 0
            const girisBileseni = b.tur === 'potansiyometre' || b.tur === 'ldr' || b.tur === 'hc-sr04'
            const etkin =
              b.tur === 'buton'
                ? basiliIdler.has(b.id)
                : girisBileseni
                  ? false
                  : b.tur === 'buzzer'
                    ? (buzzerDurumlari[b.id]?.caliyor ?? parlak > 0.08)
                    : parlak > 0.08
            return (
              <path
                key={`kablo-${b.id}-${rol.rol}`}
                d={kabloYolu(pin, kutu)}
                stroke={kabloRengi(b, rol.rol)}
                strokeWidth={etkin ? 2.8 : 1.8}
                strokeLinecap="round"
                opacity={etkin ? 0.95 : 0.55}
              />
            )
          })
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
          const bagli = pinKullanan(pin.id)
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
                  stroke={secili ? '#38bdf8' : kabloRengi(bagli!.bilesen, bagli!.rol)}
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
            {tanim.motor === 'avr' ? 'Bir pin seçip bileşen ekleyin.' : 'Bir pin seçip bileşen ekleyin.'}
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
          pinParlakliklari={parlakliklar}
          basili={basiliIdler.has(b.id)}
          lcdDurumu={lcdDurumlari[b.id]}
          servoAcisi={servoAcilari[b.id]}
          buzzerDurumu={buzzerDurumlari[b.id]}
          onButonBasla={() => onButonBasla(b.id)}
          onButonBirak={() => onButonBirak(b.id)}
          onSil={() => onBilesenSil(b.id)}
          onGerilimDegistir={() => onGerilimDegistir(b.id)}
          onDavranisDegistir={() => onDavranisDegistir(b.id)}
          onDegerDegistir={(deger) => onDegerDegistir(b.id, deger)}
          onModelDegerDegistir={(anahtar, deger) => onModelDegerDegistir(b.id, anahtar, deger)}
        />
      ))}
    </svg>
  )
}

export default KartCizimi
