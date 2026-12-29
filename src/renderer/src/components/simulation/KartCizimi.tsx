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
  type PinModu,
  type SimBilesen,
  type SimulasyonPini
} from '@shared/kartSimulasyonu'
import { modelDegerMetni, simulasyonModeliBul, type SimulasyonModeli } from '@shared/simulasyonModelleri'
import type { LcdDurumu } from './UnoSimulator'
import WokwiParca from './WokwiParca'
import KartGovdesi from './KartGovdesi'
import Stm32Karti from './Stm32Karti'
import { kosemliYol, pinKenari } from './kabloYolu'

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
  /** Pin modları (STM32: IN/OUT · dijital/analog/PWM) */
  pinModlari?: Readonly<Record<string, PinModu>>
  /** Kart üstü sabit butonlar (STM32: B1→PA0, B2→NRST) */
  sabitButonlar?: Readonly<Record<string, boolean>>
  onSabitButonBasla?: (ad: string) => void
  onSabitButonBirak?: (ad: string) => void
}

/** Kablo kart çiziminin üstünden geçmez: pinin baktığı kenardan çıkıp dolaşır */
function kartKabloYolu(
  tur: KartSimulasyonTanimı['tur'],
  pin: SimulasyonPini,
  kart: { x: number; y: number; w: number; h: number },
  board: { x: number; y: number; w: number; h: number },
  sira: number
): string {
  const serit = sira % 5
  const hedefX = kart.x + kart.w / 2
  const altY = board.y + board.h + 12 + serit * 5
  const son: Array<[number, number]> = [
    [hedefX, altY],
    [hedefX, kart.y]
  ]
  const sagKenar = board.x + board.w
  const kenar = pinKenari(tur === 'mega', pin, board)
  if (kenar === 'alt') return kosemliYol([[pin.x, pin.y], [pin.x, altY], ...son])

  // Kartın yanında yer genişse kablolar daha seyrek dizilir
  const genis = board.x > 60
  const bosluk = genis ? 12 + (sira % 8) * 8 : 6 + (sira % 4) * 3
  if (kenar === 'ust') {
    const ustY = board.y - 6 - serit * 4
    const yanX = pin.x < board.x + board.w / 2 ? board.x - bosluk : sagKenar + bosluk
    return kosemliYol([[pin.x, pin.y], [pin.x, ustY], [yanX, ustY], [yanX, altY], ...son])
  }
  const yanX = kenar === 'sol' ? board.x - bosluk : sagKenar + bosluk
  // Mega'nın iç sütunu dış sütunun pinine değmesin: iki satırın arasından çıkar
  if (tur === 'mega' && sagKenar - pin.x > 22) {
    const araY = pin.y + 4.8
    return kosemliYol([[pin.x, pin.y], [pin.x + 5, araY], [yanX, araY], [yanX, altY], ...son], 3)
  }
  return kosemliYol([[pin.x, pin.y], [yanX, pin.y], [yanX, altY], ...son])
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
  const relayCekti = bilesen.tur === 'role' && parlak > 0.5
  const aralik = bilesenDegerAraligi(bilesen.tur)
  const deger = bilesen.deger ?? aralik?.varsayilan ?? 0
  const sliderVar = aralik !== null && (bilesen.tur === 'potansiyometre' || bilesen.tur === 'ldr' || bilesen.tur === 'hc-sr04' || bilesen.tur === 'servo')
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
        {bilesen.tur === 'led' && (
          <WokwiParca
            etiket="wokwi-led"
            x={5} y={18} w={46} h={48}
            ozellikler={{
              color: { kirmizi: 'red', yesil: 'green', sari: 'yellow', mavi: 'blue' }[bilesen.renk ?? 'sari'],
              value: parlak > 0.04,
              brightness: Math.min(1, parlak)
            }}
          />
        )}

        {bilesen.tur === 'buton' && (
          <WokwiParca etiket="wokwi-pushbutton" x={5} y={18} w={46} h={48} ozellikler={{ color: 'blue', pressed: basili }} />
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
          <WokwiParca etiket="wokwi-buzzer" x={5} y={18} w={46} h={48} ozellikler={{ hasSignal: buzzerCalıyor }} />
        )}

        {bilesen.tur === 'potansiyometre' && (
          <WokwiParca etiket="wokwi-potentiometer" x={5} y={18} w={46} h={48} ozellikler={{ min: 0, max: 100, value: deger }} />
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
          <WokwiParca etiket="wokwi-servo" x={5} y={18} w={46} h={48} ozellikler={{ angle: servoAcisi ?? 0 }} />
        )}

        {bilesen.tur === 'rgb-led' && (
          <WokwiParca
            etiket="wokwi-rgb-led"
            x={5} y={18} w={46} h={48}
            ozellikler={{ ledRed: rgbParlak.r, ledGreen: rgbParlak.g, ledBlue: rgbParlak.b }}
          />
        )}

        {bilesen.tur === 'hc-sr04' && <WokwiParca etiket="wokwi-hc-sr04" x={5} y={18} w={46} h={48} />}

        {/* LCD ekranı ayrı düzen: kartın neredeyse tamamı ekran */}
        {lcd ? (
          <g>
            <text x={10} y={16} fill="var(--text-primary)" fontSize={10.5} fontWeight={600} fontFamily="Inter, system-ui, sans-serif">
              {bilesen.etiket}
            </text>
            <text x={w - 26} y={16} textAnchor="end" fill="var(--text-muted)" fontSize={8.5} fontFamily="ui-monospace, monospace">
              {harita.rs} · {harita.e}
            </text>
            <WokwiParca
              etiket="wokwi-lcd1602"
              x={8}
              y={24}
              w={w - 16}
              h={h - 32}
              ozellikler={{
                screenOnly: true,
                backlight: lcdDurumu?.ekranAcik !== false,
                text: [0, 1]
                  .map((i) => (lcdDurumu?.ekranAcik === false ? '' : (lcdDurumu?.satirlar[i] ?? '')).padEnd(16, ' ').slice(0, 16))
                  .join('')
              }}
            />
            {lcdDurumu?.ekranAcik === false && (
              <text x={w / 2} y={24 + (h - 32) / 2 + 3} textAnchor="middle" fill="#1f2937" fontSize={9} fontFamily="Inter, system-ui, sans-serif">
                ekran kapalı
              </text>
            )}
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

/** Kartın pin halkalarının yarıçapı; çizimdeki pin aralığına göre */
const HALKA_YARICAPI = { uno: 6, mega: 4.7, stm32f407: 5.8, esp32: 8, 'deneyap-mini-v2': 9.5 } as const

/** Kart, pinler, kablolar ve bileşenlerden oluşan SVG görünüm */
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
  onModelDegerDegistir,
  pinModlari = {},
  sabitButonlar = {},
  onSabitButonBasla = () => {},
  onSabitButonBirak = () => {}
}: Props): ReactElement {
  const baslangic = tanim.bilesenBaslangici
  const yukseklik = simulasyonYuksekligi(bilesenler.length, baslangic)
  const pinHaritasi = new Map(tanim.pinler.map((p) => [p.id, p]))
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
      {tanim.tur === 'stm32f407' ? (
        <Stm32Karti
          board={board}
          parlakliklar={parlakliklar}
          calisiyor={calisiyor}
          sabitButonlar={sabitButonlar}
          onSabitButonBasla={onSabitButonBasla}
          onSabitButonBirak={onSabitButonBirak}
        />
      ) : (
        <KartGovdesi tanim={tanim} parlakliklar={parlakliklar} calisiyor={calisiyor} txAktif={txAktif} />
      )}

      {/* Kablolar (pinlerden bileşen kartlarına) */}
      <g fill="none">
        {bilesenler.flatMap((b, i) => {
          const kutu = bilesenKartKutusu(i, baslangic)
          const harita = bilesenPinHaritasi(b)
          const roller = BILESEN_TANIMLARI[b.tur].pinRolleri
          return roller.map((rol, rolSirasi) => {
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
                d={kartKabloYolu(tanim.tur, pin, kutu, board, i + rolSirasi)}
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
          const secili = seciliPin === pin.id
          const kullanildi = kullanilanPinler.has(pin.id)
          const bagli = pinKullanan(pin.id)
          const parlak = parlakliklar[pin.id] ?? 0
          const yuksek = pinDurumlari[pin.id] ?? false
          const r = HALKA_YARICAPI[tanim.tur]
          const halka = secili ? '#38bdf8' : bagli ? kabloRengi(bagli.bilesen, bagli.rol) : kullanildi ? '#fbbf24' : null
          const mod = pinModlari[pin.id] ?? { yon: 'out' as const, sinyali: 'dijital' as const }
          const modEtiket = `${mod.yon === 'in' ? 'IN' : 'OUT'}·${mod.sinyali === 'dijital' ? 'D' : mod.sinyali === 'analog' ? 'A' : 'PWM'}`
          const modRenk = mod.yon === 'in' ? '#7dd3fc' : mod.sinyali === 'pwm' ? '#f0abfc' : mod.sinyali === 'analog' ? '#c4b5fd' : '#fcd34d'
          const ozet = pin.ozellikler
            .filter((o) => ['adc', 'dac', 'pwm', 'i2c', 'spi', 'uart'].includes(o))
            .map((o) => o.toUpperCase())
            .join('/')
          const stm = tanim.tur === 'stm32f407'
          const sol = pin.x < board.x
          const sag = pin.x > board.x + board.w
          const etiketX = sol ? board.x + 16 : sag ? board.x + board.w - 16 : pin.x
          const etiketY = sol || sag ? pin.y + 3.5 : pin.y + 20
          const anchor = sol ? 'start' : sag ? 'end' : 'middle'
          const altPin = !sol && !sag
          const modX = altPin ? pin.x + 11 : etiketX
          const modY = altPin ? pin.y + 2.5 : etiketY + 8.5
          const modAnchor = altPin ? 'start' : anchor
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
              className="group cursor-pointer outline-none"
            >
              <title>{`${pin.etiket}${ozet ? ' · ' + ozet : ''} · ${modEtiket}${pin.not ? ' · ' + pin.not : ''}`}</title>
              <circle cx={pin.x} cy={pin.y} r={r * 1.1} fill="transparent" />
              {parlak > 0.05 && <circle cx={pin.x} cy={pin.y} r={r * 1.8} fill="#facc15" opacity={parlak * 0.45} />}
              {calisiyor && kullanildi && pin.ozellikler.some((o) => o === 'uart' || o === 'i2c' || o === 'spi') && (
                <circle cx={pin.x} cy={pin.y} r={r * 1.5} fill="none" stroke="#22d3ee" strokeWidth={1.4} className="animate-pulse" />
              )}
              {yuksek && calisiyor && <circle cx={pin.x} cy={pin.y} r={r * 0.6} fill="#fde047" />}
              <circle
                cx={pin.x}
                cy={pin.y}
                r={r}
                fill="none"
                stroke={halka ?? (tanim.tur === 'esp32' ? '#d9a441' : '#ffffff')}
                strokeWidth={(secili ? 0.4 : halka ? 0.3 : 0.2) * r}
                // ESP32 çiziminde delikler seçilmiyor; boştaki pin halkası orada hep görünür
                className={
                  halka
                    ? undefined
                    : `${tanim.tur === 'esp32' ? 'opacity-70' : 'opacity-0'} group-hover:opacity-100 group-focus:opacity-100`
                }
              />
              {stm && (
                <>
                  <text
                    x={etiketX}
                    y={etiketY}
                    textAnchor={anchor}
                    fontSize={7.2}
                    fontWeight={secili || kullanildi ? 700 : 500}
                    fill={secili ? '#7dd3fc' : kullanildi ? '#fde68a' : '#e2e8f0'}
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    pointerEvents="none"
                  >
                    {pin.etiket}
                  </text>
                  <text
                    x={modX}
                    y={modY}
                    textAnchor={modAnchor}
                    fontSize={4.6}
                    fontWeight={700}
                    fill={modRenk}
                    fontFamily="ui-monospace, monospace"
                    opacity={0.95}
                    pointerEvents="none"
                  >
                    {modEtiket}
                  </text>
                </>
              )}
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
          servoAcisi={servoAcilari[b.id] ?? (b.tur === 'servo' ? (b.deger ?? null) : null)}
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
