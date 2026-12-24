import { useMemo, useState, type ReactElement } from 'react'
import { AlertCircle, AlertTriangle, ArrowRight, Copy, Info, MapPin, Plus } from 'lucide-react'
import { OZELLIK_ADI, pinHaritasi, type HaritaPini, type PinOzellik } from '@shared/pinHaritasi'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import type { PinDenetimSonucu } from '../../hooks/usePinSorunlari'
import { ayniDosyaMi } from '../../utils/paths'
import { useT } from '../../i18n'
import { Tus } from '../common/Tus'
import ModulEkleModal from './ModulEkleModal'
import { cn } from '../../utils/cn'

const TUR_RENGI = { error: 'text-status-err', warning: 'text-status-warn', note: 'text-accent-text' } as const
const TUR_ETIKETI = { error: 'Hata', warning: 'Uyarı', note: 'Not' } as const

const OZELLIK_RENGI: Record<PinOzellik, string> = {
  pwm: '#4fb3f0',
  adc: '#f0a24f',
  dac: '#e0794f',
  kesme: '#e86a8a',
  i2c: '#4fd1c5',
  spi: '#c9b24f',
  uart: '#94a3b8',
  dokunmatik: '#3ddc84',
  'sadece-giris': '#8a94a3',
  flash: '#e5484d',
  strapping: '#f0b44a'
}
const NOKTA_OZELLIKLERI: PinOzellik[] = ['pwm', 'adc', 'dac', 'kesme', 'i2c', 'spi', 'uart', 'dokunmatik']

function kodDegeri(pin: HaritaPini): string {
  if (pin.etiket.startsWith('GPIO') || /^D\d+$/.test(pin.etiket)) return String(pin.numara)
  return pin.etiket
}

function PinCipi({
  pin,
  kullanim,
  sorunTuru,
  secili,
  onClick
}: {
  pin: HaritaPini
  kullanim?: string[]
  sorunTuru?: 'error' | 'warning' | 'note'
  secili: boolean
  onClick: () => void
}): ReactElement {
  const t = useT()
  const flash = pin.ozellikler.includes('flash')
  const kullanildi = Boolean(kullanim)
  const ozet = [
    ...pin.ozellikler.map((o) => t(OZELLIK_ADI[o])),
    ...(pin.not ? [pin.not] : []),
    ...(kullanim ? [`${t('Kodda')}: ${kullanim.join(', ')}`] : [])
  ].join(' · ')
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={secili}
      title={`${pin.etiket}${ozet ? ` — ${ozet}` : ''}`}
      className={cn(
        'flex min-w-[46px] cursor-pointer flex-col items-center rounded-control border px-1.5 py-1 transition-[border-color,background-color]',
        secili
          ? 'border-accent-text bg-accent-soft'
          : flash
            ? 'border-status-err bg-status-err-soft opacity-75 hover:opacity-100'
            : sorunTuru === 'error'
              ? 'border-status-err bg-status-err-soft'
              : sorunTuru === 'warning'
                ? 'border-status-warn bg-status-warn-soft'
                : kullanildi
                  ? 'border-accent-border bg-accent-soft hover:border-accent'
                  : 'border-hairline bg-elevated hover:border-strong hover:bg-hover'
      )}
    >
      <span
        className={cn(
          'font-mono text-[10.5px] font-medium leading-tight tabular-nums',
          flash || sorunTuru === 'error'
            ? 'text-status-err'
            : sorunTuru === 'warning'
              ? 'text-status-warn'
              : kullanildi || secili
                ? 'text-accent-text'
                : 'text-ink-secondary',
          flash && 'line-through'
        )}
      >
        {pin.etiket}
      </span>
      <span className="mt-1 flex h-1.5 items-center gap-[3px]">
        {NOKTA_OZELLIKLERI.filter((o) => pin.ozellikler.includes(o)).map((o) => (
          <span key={o} className="h-1.5 w-1.5 rounded-full" style={{ background: OZELLIK_RENGI[o] }} />
        ))}
        {pin.ozellikler.includes('sadece-giris') && <span className="font-mono text-[8px] leading-none text-ink-muted">G</span>}
        {pin.ozellikler.includes('strapping') && <span className="text-[8px] font-bold leading-none text-status-warn">!</span>}
      </span>
    </button>
  )
}

function dosyaAdi(yol: string): string {
  return yol.split(/[\\/]/).pop() ?? yol
}

function PinPanel({ sonuc, onOpenBaglanti }: { sonuc: PinDenetimSonucu; onOpenBaglanti?: () => void }): ReactElement {
  const t = useT()
  const { state, requestReveal, updateTabContent, openFileInTab, updateFileContent } = useAppState()
  const { toastGoster } = useToast()
  const [seciliPinNo, setSeciliPinNo] = useState<number | null>(null)
  const [modulAcik, setModulAcik] = useState(false)

  const fqbn = state.arduinoCli.selectedFqbn
  const { sorunlar, ozet, hazir, dosyaSayisi } = sonuc
  const harita = useMemo(() => pinHaritasi(fqbn), [fqbn])
  const kullanimHaritasi = useMemo(() => new Map(ozet.kullanimlar.map((k) => [k.pin, k])), [ozet.kullanimlar])
  const kullanilanPinNoListesi = useMemo(() => ozet.kullanimlar.map((k) => k.pin), [ozet.kullanimlar])

  const pinSorunTuruHaritasi = useMemo(() => {
    const har = new Map<number, 'error' | 'warning' | 'note'>()
    for (const s of sorunlar) {
      if (s.pin === undefined) continue
      const mevcut = har.get(s.pin)
      if (!mevcut || (s.tur === 'error' && mevcut !== 'error') || (s.tur === 'warning' && mevcut === 'note')) {
        har.set(s.pin, s.tur)
      }
    }
    return har
  }, [sorunlar])

  const seciliPin: HaritaPini | null = useMemo(() => {
    if (!harita || seciliPinNo === null) return null
    return harita.gruplar.flatMap((g) => g.pinler).find((p) => p.numara === seciliPinNo) ?? null
  }, [harita, seciliPinNo])

  const defineEkle = async (pin: HaritaPini): Promise<void> => {
    const satir = `#define ${pin.etiket.replace(/[^A-Za-z0-9]/g, '_').toUpperCase()}_PIN ${kodDegeri(pin)}`
    const aktif =
      (state.sketch.activeSketchPath
        ? state.sketch.workspaceSketches.find((s) => ayniDosyaMi(s.folderPath, state.sketch.activeSketchPath ?? ''))
        : null) ?? state.sketch.info
    const ana = aktif?.files.find((f) => f.isMainFile) ?? aktif?.files.find((f) => f.kind === 'ino')
    if (!aktif || !ana) {
      await navigator.clipboard.writeText(satir).catch(() => undefined)
      toastGoster(t('Panoya kopyalandı: {satir}', { satir }), 'bilgi')
      return
    }
    const sekme = state.sketch.tabs.find((s) => ayniDosyaMi(s.path, ana.path))
    const mevcut = sekme ? sekme.content : await window.api.sketch.readFile(ana.path)
    if (mevcut.includes(satir)) {
      toastGoster(t('Bu tanım zaten kodda mevcut.'), 'bilgi')
      return
    }
    const yeni = `${satir}\n${mevcut}`
    if (sekme) updateTabContent(sekme.path, yeni)
    else {
      await updateFileContent(ana.path, yeni)
      await openFileInTab(ana.path, ana.name, ana.isMainFile, aktif.folderPath)
    }
    toastGoster(t('Koda eklendi: {satir}', { satir }), 'basari')
  }

  const kopyala = async (pin: HaritaPini): Promise<void> => {
    const satir = `#define ${pin.etiket.replace(/[^A-Za-z0-9]/g, '_').toUpperCase()}_PIN ${kodDegeri(pin)}`
    try {
      await navigator.clipboard.writeText(satir)
      toastGoster(t('Panoya kopyalandı: {satir}', { satir }), 'basari')
    } catch {
      toastGoster(t('Panoya kopyalanamadı'), 'hata')
    }
  }

  if (!state.sketch.info && state.sketch.workspaceSketches.length === 0) {
    return <p className="px-3 py-4 text-[12px] text-ink-muted">{t('Pin denetimi için önce bir proje açın.')}</p>
  }
  if (!hazir) return <p className="px-3 py-4 text-[12px] text-ink-muted">{t('Denetleniyor...')}</p>

  const seciliKullanim = seciliPin ? kullanimHaritasi.get(seciliPin.numara) : undefined

  return (
    <div className="h-full overflow-x-hidden overflow-y-auto text-[12px]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-hairline bg-chrome px-3 py-2 text-[11.5px] text-ink-muted">
        <span className="flex items-center gap-1.5 font-medium text-ink">
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              sorunlar.some((s) => s.tur === 'error') ? 'bg-status-err' : sorunlar.length ? 'bg-status-warn' : 'bg-status-ok'
            )}
            aria-hidden="true"
          />
          {sorunlar.length === 0 ? t('Sorun bulunamadı') : t('{n} bulgu', { n: sorunlar.length })}
        </span>
        <span className="tabular-nums">{t('{n} dosya tarandı', { n: dosyaSayisi })}</span>
        <span>
          {t('Kart')}:{' '}
          <span className="text-ink-secondary">
            {fqbn ? (ozet.kartAdi ?? `${fqbn} ${t('(özel kural yok, yalnızca genel kontroller)')}`) : t('seçilmedi')}
          </span>
        </span>
        <div className="flex-1" />
        <Tus tur="birincil" onClick={() => setModulAcik(true)} className="h-6 text-[11px]">
          <Plus className="h-3 w-3" />
          <span>{t('Modül ekle')}</span>
        </Tus>
        {onOpenBaglanti && (
          <Tus onClick={onOpenBaglanti} className="h-6 text-[11px]">
            <span>{t('Bağlantı kılavuzu')}</span>
            <ArrowRight className="h-3 w-3" />
          </Tus>
        )}
      </div>

      {!fqbn && (
        <p className="border-b border-hairline bg-status-warn-soft px-3 py-2 text-[11.5px] text-status-warn">
          {t('Kart seçilmediği için kartın pin kuralları uygulanamıyor. Üst çubuktan bir kart seçin; Uno/Nano/Mega, ESP32 ve ESP8266 için ayrıntılı denetim yapılır.')}
        </p>
      )}

      {sorunlar.length > 0 && (
        <div className="divide-y divide-hairline border-b border-hairline">
          {sorunlar.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => void requestReveal(s.dosya, s.satir)}
              className="flex w-full items-start gap-2 px-3 py-2 text-left transition-colors hover:bg-hover"
            >
              {s.tur === 'error' ? (
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-err" />
              ) : s.tur === 'warning' ? (
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-warn" />
              ) : (
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-text" />
              )}
              <span className={cn('w-10 shrink-0 text-[11px] font-semibold', TUR_RENGI[s.tur])}>{t(TUR_ETIKETI[s.tur])}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-ink [overflow-wrap:anywhere]">{s.mesaj}</span>
                <span className="mt-0.5 block truncate font-mono text-[10.5px] tabular-nums text-ink-muted">
                  {dosyaAdi(s.dosya)}:{s.satir}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="px-3 pb-1.5 pt-3 text-[11px] font-medium text-ink-muted">
        {t('Etkileşimli pin haritası')}{harita ? ` · ${harita.kartAdi}` : ''}
      </div>
      {harita ? (
        <div className="px-3 pb-3">
          {harita.gruplar.map((g) => (
            <div key={g.ad} className="mb-2.5">
              {harita.gruplar.length > 1 && <div className="mb-1 text-[11px] text-ink-muted">{g.ad}</div>}
              <div className="flex flex-wrap gap-1.5">
                {g.pinler.map((p) => (
                  <PinCipi
                    key={p.numara}
                    pin={p}
                    kullanim={kullanimHaritasi.get(p.numara)?.roller}
                    sorunTuru={pinSorunTuruHaritasi.get(p.numara)}
                    secili={seciliPinNo === p.numara}
                    onClick={() => setSeciliPinNo((onceki) => (onceki === p.numara ? null : p.numara))}
                  />
                ))}
              </div>
            </div>
          ))}

          {seciliPin && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-panel border border-accent-border bg-elevated px-3 py-2 text-[11.5px]">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold text-ink">{seciliPin.etiket}</span>
                  <span className="text-ink-muted">
                    {seciliPin.ozellikler.length > 0
                      ? seciliPin.ozellikler.map((o) => t(OZELLIK_ADI[o])).join(' · ')
                      : t('Genel amaçlı I/O')}
                  </span>
                </div>
                {seciliPin.not && <p className="mt-0.5 text-[11px] text-status-warn">{seciliPin.not}</p>}
                {seciliKullanim && (
                  <p className="mt-0.5 font-mono text-[10.5px] text-accent-text">
                    {t('Kodda')}: {seciliKullanim.roller.join(', ')} ({dosyaAdi(seciliKullanim.dosya)}:{seciliKullanim.satir})
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {seciliKullanim && (
                  <Tus
                    tur="birincil"
                    onClick={() => void requestReveal(seciliKullanim.dosya, seciliKullanim.satir)}
                    className="h-6 text-[11px]"
                  >
                    <MapPin className="h-3 w-3" />
                    <span>{t('Satıra git')}</span>
                  </Tus>
                )}
                {!seciliPin.ozellikler.includes('flash') && (
                  <>
                    <Tus onClick={() => void defineEkle(seciliPin)} className="h-6 text-[11px]">
                      <Plus className="h-3 w-3" />
                      <span>{t('#define ekle')}</span>
                    </Tus>
                    <Tus onClick={() => void kopyala(seciliPin)} className="h-6 text-[11px]">
                      <Copy className="h-3 w-3" />
                      <span>{t('Kopyala')}</span>
                    </Tus>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-ink-muted">
            {NOKTA_OZELLIKLERI.filter((o) => harita.gruplar.some((g) => g.pinler.some((p) => p.ozellikler.includes(o)))).map((o) => (
              <span key={o} className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: OZELLIK_RENGI[o] }} />
                {t(OZELLIK_ADI[o])}
              </span>
            ))}
            <span className="flex items-center gap-1">
              <span className="font-mono text-[9px]">G</span> {t('yalnızca giriş')}
            </span>
            <span className="flex items-center gap-1">
              <span className="text-[10px] font-bold text-status-warn">!</span> {t('önyükleme pini')}
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-[3px] border border-accent-border bg-accent-soft" /> {t('kodda kullanılıyor')}
            </span>
          </div>
          <p className="mt-1.5 text-[10.5px] text-ink-muted">{t('Bir pine tıklayarak satıra gidebilir veya #define ekleyebilirsiniz.')}</p>
        </div>
      ) : (
        <p className="px-3 pb-3 text-[12px] text-ink-muted">
          {fqbn
            ? t('Bu kart için pin haritası henüz yok. Haritalar Arduino Uno/Nano/Mega, ESP32 ve ESP8266 için hazır.')
            : t('Pin haritasını görmek için üst çubuktan bir kart seçin.')}
        </p>
      )}

      <div className="border-t border-hairline px-3 pb-1.5 pt-3 text-[11px] font-medium text-ink-muted">{t('Kodda kullanılan pinler')}</div>
      {ozet.kullanimlar.length === 0 ? (
        <p className="px-3 pb-4 text-[12px] text-ink-muted">
          {t('Sayıya çözülebilen pin kullanımı bulunamadı (pinMode, digitalWrite, analogRead, Servo.attach vb.). Pin numarası değişkenle hesaplanıyorsa denetlenemez.')}
        </p>
      ) : (
        <table className="mb-3 w-full table-fixed">
          <tbody className="divide-y divide-hairline">
            {ozet.kullanimlar.map((k) => (
              <tr key={k.pin} className="cursor-pointer transition-colors hover:bg-hover" onClick={() => void requestReveal(k.dosya, k.satir)}>
                <td className="w-16 px-3 py-1.5 font-mono font-medium tabular-nums text-ink [overflow-wrap:anywhere]">{k.pin}</td>
                <td className="py-1.5 text-ink-secondary [overflow-wrap:anywhere]">{k.roller.join(', ')}</td>
                <td className="w-36 px-3 py-1.5 text-right font-mono text-[10.5px] tabular-nums text-ink-muted [overflow-wrap:anywhere]">
                  {dosyaAdi(k.dosya)}:{k.satir}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {modulAcik && <ModulEkleModal kullanilanPinler={kullanilanPinNoListesi} onClose={() => setModulAcik(false)} />}
    </div>
  )
}

export default PinPanel
