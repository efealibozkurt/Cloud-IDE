import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { BellRing, Pause, Play } from 'lucide-react'
import { seriOrnekleriniTopla } from '../../utils/seriCizici'
import { useT } from '../../i18n'
import { useOturumDurumu } from '../../hooks/useOturumDurumu'
import { GIRDI_SINIFI, SECICI_SINIFI, Tus } from '../common/Tus'
import { cn } from '../../utils/cn'

const RENKLER = ['#4fb3f0', '#f0a24f', '#3ddc84', '#e86a8a', '#c9b24f', '#4fd1c5', '#e0794f', '#94a3b8']
const PENCERELER = [100, 300, 1000]
const MAKS_SATIR = 4000

function sayiMetni(n: number): string {
  if (!Number.isFinite(n)) return '–'
  const mutlak = Math.abs(n)
  if (mutlak >= 1000) return n.toFixed(0)
  if (mutlak >= 100) return n.toFixed(1)
  return n.toFixed(2).replace(/\.?0+$/, '')
}

function SerialPlotter({ satirlar }: { satirlar: string[] }): ReactElement {
  const t = useT()
  const [pencere, setPencere] = useOturumDurumu('seri.grafikPencere', 300)
  const [esikMetin, setEsikMetin] = useOturumDurumu('seri.grafikEsik', '')
  const [durdu, setDurdu] = useState(false)
  const [gizli, setGizli] = useState<Set<string>>(new Set())
  const [temaTick, setTemaTick] = useState(0)
  const donmus = useRef<string[]>([])
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const kapRef = useRef<HTMLDivElement>(null)
  const [boyut, setBoyut] = useState({ w: 400, h: 160 })

  if (!durdu) donmus.current = satirlar
  const kaynak = durdu ? donmus.current : satirlar

  const seriler = useMemo(() => seriOrnekleriniTopla(kaynak.slice(-MAKS_SATIR), pencere), [kaynak, pencere])
  const gorunur = seriler.filter((s) => !gizli.has(s.ad))
  const esikSayi = useMemo(() => {
    const temiz = esikMetin.trim().replace(',', '.')
    if (!temiz) return null
    const n = Number(temiz)
    return Number.isFinite(n) ? n : null
  }, [esikMetin])
  const alarmAktif = useMemo(() => {
    if (esikSayi === null) return false
    return gorunur.some((s) => {
      const son = s.noktalar[s.noktalar.length - 1]
      return Number.isFinite(son) && son >= esikSayi
    })
  }, [gorunur, esikSayi])

  // Tema değişince canvas ızgara ve etiket renklerini yenile
  useEffect(() => {
    const observer = new MutationObserver(() => setTemaTick((n) => n + 1))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const el = kapRef.current
    if (!el) return
    const gozlemci = new ResizeObserver((e) => {
      const r = e[0]?.contentRect
      if (r && r.width > 0 && r.height > 0) setBoyut({ w: Math.floor(r.width), h: Math.floor(r.height) })
    })
    gozlemci.observe(el)
    return () => gozlemci.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = boyut.w * dpr
    canvas.height = boyut.h * dpr
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, boyut.w, boyut.h)

    const css = getComputedStyle(document.documentElement)
    const gridColor = css.getPropertyValue('--border-hairline').trim() || 'rgba(128,128,128,0.16)'
    const labelColor = css.getPropertyValue('--text-muted').trim() || '#7e8896'

    if (seriler.length === 0 && esikSayi === null) return

    const sol = 48
    const sag = 10
    const ust = 10
    const alt = 10
    const gw = boyut.w - sol - sag
    const gh = boyut.h - ust - alt
    if (gw <= 0 || gh <= 0) return

    const tum = gorunur.flatMap((s) => s.noktalar)
    let min = tum.length ? Math.min(...tum) : 0
    let max = tum.length ? Math.max(...tum) : 1
    if (esikSayi !== null) {
      min = Math.min(min, esikSayi)
      max = Math.max(max, esikSayi)
    }
    if (min === max) {
      min -= 1
      max += 1
    }
    const bosluk = (max - min) * 0.08
    min -= bosluk
    max += bosluk

    ctx.font = '10px "JetBrains Mono", ui-monospace, Consolas, monospace'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'right'
    ctx.lineWidth = 1
    for (let i = 0; i <= 4; i++) {
      const y = ust + (gh * i) / 4
      ctx.strokeStyle = gridColor
      ctx.beginPath()
      ctx.moveTo(sol, y + 0.5)
      ctx.lineTo(sol + gw, y + 0.5)
      ctx.stroke()
      ctx.fillStyle = labelColor
      ctx.fillText(sayiMetni(max - ((max - min) * i) / 4), sol - 6, y)
    }

    gorunur.forEach((s) => {
      const renk = RENKLER[seriler.indexOf(s) % RENKLER.length]
      ctx.strokeStyle = renk
      ctx.lineWidth = 1.6
      ctx.lineJoin = 'round'
      ctx.beginPath()
      const n = s.noktalar.length
      s.noktalar.forEach((v, i) => {
        const x = sol + (gw * (pencere - n + i)) / Math.max(1, pencere - 1)
        const y = ust + gh - ((v - min) / (max - min)) * gh
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.stroke()
    })

    if (esikSayi !== null) {
      const ey = ust + gh - ((esikSayi - min) / (max - min)) * gh
      const alarmRenk = alarmAktif ? '#e5484d' : '#f0a24f'
      ctx.save()
      ctx.strokeStyle = alarmRenk
      ctx.lineWidth = 1.3
      ctx.setLineDash([5, 4])
      ctx.beginPath()
      ctx.moveTo(sol, ey + 0.5)
      ctx.lineTo(sol + gw, ey + 0.5)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = alarmRenk
      ctx.textAlign = 'left'
      ctx.fillText(`${t('Eşik')} ${sayiMetni(esikSayi)}`, sol + 6, Math.max(ust + 8, ey - 8))
      ctx.restore()
    }
  }, [gorunur, seriler, boyut, pencere, temaTick, esikSayi, alarmAktif, t])

  const bos = seriler.length === 0

  return (
    <div className="flex h-full flex-col bg-inset">
      <div className="flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-hairline bg-surface px-2.5 py-1.5">
        {seriler.map((s, i) => {
          const kapali = gizli.has(s.ad)
          const son = s.noktalar[s.noktalar.length - 1]
          return (
            <button
              key={s.ad}
              type="button"
              onClick={() =>
                setGizli((g) => {
                  const y = new Set(g)
                  if (y.has(s.ad)) y.delete(s.ad)
                  else y.add(s.ad)
                  return y
                })
              }
              title={kapali ? t('Çizgiyi göster') : t('Çizgiyi gizle')}
              className={cn(
                'flex items-center gap-1.5 rounded-control px-1.5 py-0.5 text-[11px] transition-colors hover:bg-hover',
                kapali && 'opacity-40'
              )}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: RENKLER[i % RENKLER.length] }} />
              <span className="font-medium text-ink">{s.ad}</span>
              <span className="font-mono tabular-nums text-ink-muted">{sayiMetni(son)}</span>
            </button>
          )
        })}
        <div className="flex-1" />
        <label className="flex items-center gap-1 text-[11px] text-ink-muted" title={t('Bu değeri aşan veride alarm uyarısı göster')}>
          <span>{t('Eşik')}</span>
          <input
            type="text"
            inputMode="decimal"
            value={esikMetin}
            onChange={(e) => setEsikMetin(e.target.value)}
            placeholder="–"
            aria-label={t('Alarm eşik değeri')}
            className={cn(GIRDI_SINIFI, 'h-6 w-14 px-1.5 font-mono text-[11px] tabular-nums')}
          />
        </label>
        {alarmAktif && (
          <span
            role="status"
            className="inline-flex h-6 items-center gap-1 rounded-control border border-status-err bg-status-err-soft px-2 text-[10.5px] font-semibold text-status-err"
          >
            <BellRing className="h-3 w-3 animate-pulse" strokeWidth={2} />
            <span>{t('Alarm')}</span>
          </span>
        )}
        <label className="flex items-center gap-1.5 text-[11px] text-ink-muted">
          {t('Pencere')}
          <select
            value={pencere}
            onChange={(e) => setPencere(Number(e.target.value))}
            className={cn(SECICI_SINIFI, 'h-6 text-[11px]')}
          >
            {PENCERELER.map((p) => (
              <option key={p} value={p}>
                {t('{n} örnek', { n: p })}
              </option>
            ))}
          </select>
        </label>
        <Tus
          onClick={() => setDurdu((d) => !d)}
          className={cn('h-6 text-[11px]', durdu && 'border-status-warn bg-status-warn-soft text-status-warn')}
        >
          {durdu ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          <span>{durdu ? t('Devam') : t('Duraklat')}</span>
        </Tus>
      </div>
      <div ref={kapRef} className="relative min-h-0 flex-1">
        <canvas ref={canvasRef} style={{ width: boyut.w, height: boyut.h }} className="absolute inset-0" />
        {bos && (
          <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-[12px] leading-relaxed text-ink-muted">
            {t('Çizilecek sayı bekleniyor. Kodunuzda Serial.println(deger) ya da Serial.println("sicaklik:" + String(t)) gibi sayı gönderin; birden çok değeri virgül veya boşlukla ayırabilirsiniz.')}
          </p>
        )}
      </div>
    </div>
  )
}

export default SerialPlotter
