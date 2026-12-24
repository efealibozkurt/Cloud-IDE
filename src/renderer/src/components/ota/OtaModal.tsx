import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import {
  CheckCircle2,
  Cpu,
  FileUp,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  TerminalSquare,
  Trash2,
  Wifi,
  X
} from 'lucide-react'
import {
  arduinoOtaKoduEkle,
  otaHazirlikDenetle,
  otaHedefDogrula,
  varsayilanOtaPortu,
  type OtaKaynakDosya
} from '@shared/otaTespit'
import { fqbnSecenekleriyle, temelFqbn } from '@shared/boardFqbn'
import type { OtaDevice, OtaProgressEvent, OtaProtocol, OtaTargetType } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { ayniDosyaMi } from '../../utils/paths'
import { useT } from '../../i18n'
import { Alert } from '../ui/Alert'
import { GIRDI_SINIFI, SECICI_SINIFI, Tus } from '../common/Tus'
import { cn } from '../../utils/cn'

const KAYNAK_TURLERI = new Set(['ino', 'h', 'hpp', 'cpp', 'c'])

function hizMetni(bps?: number): string {
  if (!bps || !Number.isFinite(bps)) return ''
  return bps >= 1024 * 1024 ? `${(bps / 1024 / 1024).toFixed(1)} MB/s` : `${Math.round(bps / 1024)} KB/s`
}

function boyutMetni(bayt?: number): string {
  if (!bayt || !Number.isFinite(bayt)) return ''
  return bayt >= 1024 * 1024 ? `${(bayt / 1024 / 1024).toFixed(2)} MB` : `${Math.round(bayt / 1024)} KB`
}

interface OtaModalProps {
  onClose: () => void
  onOpenSerial?: () => void
}

/**
 * Kablosuz `.bin` yükleme (OTA) penceresi:
 * - mDNS cihaz keşfi (`_arduino._tcp`, `_http._tcp`) veya elle yerel IP / `.local`
 * - ArduinoOTA (espota) veya HTTP `/update` (ElegantOTA / HTTPUpdateServer)
 * - Projeyi derleyip gönderme veya hazır `.bin` dosyası seçme
 * - `safeStorage` destekli isteğe bağlı parola hatırlama
 */
function OtaModal({ onClose, onOpenSerial }: OtaModalProps): ReactElement {
  const t = useT()
  const { state, updateTabContent, updateFileContent, openFileInTab } = useAppState()
  const { toastGoster } = useToast()

  const { info, workspaceSketches, activeSketchPath, tabs } = state.sketch
  const fqbn = state.arduinoCli.selectedFqbn
  const efektifFqbn = fqbn
    ? fqbnSecenekleriyle(fqbn, state.settings?.boardOptions?.[temelFqbn(fqbn)])
    : null

  const aktifSketch = useMemo(
    () => (activeSketchPath ? workspaceSketches.find((s) => ayniDosyaMi(s.folderPath, activeSketchPath)) : null) ?? info,
    [activeSketchPath, workspaceSketches, info]
  )

  const [cihazlar, setCihazlar] = useState<OtaDevice[]>([])
  const [taraniyor, setTaraniyor] = useState(false)
  const [host, setHost] = useState('')
  const [protokol, setProtokol] = useState<OtaProtocol>('arduino-ota')
  const [port, setPort] = useState(() => String(varsayilanOtaPortu('arduino-ota', fqbn)))
  const [httpPath, setHttpPath] = useState('/update')
  const [kaynak, setKaynak] = useState<'derle' | 'bin'>(() => (aktifSketch ? 'derle' : 'bin'))
  const [binYolu, setBinYolu] = useState<string | null>(null)
  const [hedefTip, setHedefTip] = useState<OtaTargetType>('firmware')
  const [parola, setParola] = useState('')
  const [parolaHatirla, setParolaHatirla] = useState(false)
  const [kayitliParolaVar, setKayitliParolaVar] = useState(false)

  const [kaynakDosyalar, setKaynakDosyalar] = useState<OtaKaynakDosya[]>([])
  const [calisiyor, setCalisiyor] = useState(false)
  const [ilerleme, setIlerleme] = useState<OtaProgressEvent | null>(null)
  const [bittiBasarili, setBittiBasarili] = useState(false)
  const [hataMesaji, setHataMesaji] = useState<string | null>(null)
  const opIdRef = useRef<string | null>(null)

  const tara = useCallback(async () => {
    setTaraniyor(true)
    try {
      const api = window.api.ota
      if (!api) return
      const liste = await api.discover(2800)
      setCihazlar(liste)
    } catch {
      setCihazlar([])
    } finally {
      setTaraniyor(false)
    }
  }, [])

  useEffect(() => {
    void tara()
  }, [tara])

  useEffect(() => {
    const api = window.api.ota
    if (!api) return
    return api.onProgress((ev) => {
      if (opIdRef.current && ev.operationId !== opIdRef.current) return
      setIlerleme(ev)
      if (ev.phase === 'error') setHataMesaji(ev.message ?? t('OTA yüklemesi başarısız oldu.'))
    })
  }, [t])

  // Proje dosyalarını okuyup OTA hazırlığını denetle
  useEffect(() => {
    if (!aktifSketch) {
      setKaynakDosyalar([])
      return
    }
    let iptal = false
    void (async () => {
      const liste: OtaKaynakDosya[] = []
      for (const f of aktifSketch.files) {
        if (!KAYNAK_TURLERI.has(f.kind)) continue
        const acik = tabs.find((s) => ayniDosyaMi(s.path, f.path))
        try {
          liste.push({ dosya: f.path, icerik: acik ? acik.content : await window.api.sketch.readFile(f.path) })
        } catch {
          // okunamayan dosya atlanır
        }
      }
      if (!iptal) setKaynakDosyalar(liste)
    })()
    return () => {
      iptal = true
    }
  }, [aktifSketch, tabs])

  const hazirlik = useMemo(() => otaHazirlikDenetle(kaynakDosyalar), [kaynakDosyalar])

  // Hedef değiştiğinde bu cihaz için kayıtlı parola var mı kontrol et
  useEffect(() => {
    const api = window.api.ota
    const temiz = host.trim()
    if (!api || !temiz || !otaHedefDogrula(temiz).ok) {
      setKayitliParolaVar(false)
      return
    }
    let iptal = false
    api
      .hasSavedPassword(temiz)
      .then((varMi) => !iptal && setKayitliParolaVar(varMi))
      .catch(() => !iptal && setKayitliParolaVar(false))
    return () => {
      iptal = true
    }
  }, [host])

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !calisiyor) {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', tus, true)
    return () => window.removeEventListener('keydown', tus, true)
  }, [onClose, calisiyor])

  const cihazSec = (c: OtaDevice): void => {
    setHost(c.host)
    setProtokol(c.protocol)
    setPort(String(c.port))
    setHataMesaji(null)
  }

  const protokolDegistir = (yeni: OtaProtocol): void => {
    setProtokol(yeni)
    setPort(String(varsayilanOtaPortu(yeni, fqbn)))
  }

  const binSec = async (): Promise<void> => {
    const api = window.api.ota
    if (!api) return
    const secilen = await api.browseBin()
    if (secilen) {
      setBinYolu(secilen)
      setKaynak('bin')
      setHataMesaji(null)
    }
  }

  const otaKoduEkle = async (): Promise<void> => {
    if (!aktifSketch) return
    const ana = aktifSketch.files.find((f) => f.isMainFile) ?? aktifSketch.files.find((f) => f.kind === 'ino')
    if (!ana) return
    const acik = tabs.find((s) => ayniDosyaMi(s.path, ana.path))
    const mevcut = acik ? acik.content : await window.api.sketch.readFile(ana.path)
    const yeni = arduinoOtaKoduEkle(mevcut)
    if (acik) updateTabContent(acik.path, yeni)
    else {
      await updateFileContent(ana.path, yeni)
      await openFileInTab(ana.path, ana.name, ana.isMainFile, aktifSketch.folderPath)
    }
    toastGoster(t('ArduinoOTA iskeleti ana dosyaya eklendi'), 'basari')
  }

  const gonder = async (): Promise<void> => {
    setHataMesaji(null)
    setBittiBasarili(false)
    const dogrula = otaHedefDogrula(host)
    if (!dogrula.ok) {
      setHataMesaji(dogrula.hata)
      return
    }
    const portNo = Number(port)
    if (!Number.isInteger(portNo) || portNo < 1 || portNo > 65535) {
      setHataMesaji(t('Geçerli bir port numarası girin (1–65535).'))
      return
    }
    if (kaynak === 'bin' && !binYolu) {
      setHataMesaji(t('Lütfen yüklenecek .bin dosyasını seçin.'))
      return
    }
    if (kaynak === 'derle' && (!aktifSketch || !efektifFqbn)) {
      setHataMesaji(t('Derleyip göndermek için açık bir proje ve seçili kart gerekir.'))
      return
    }

    const opId = `ota-${crypto.randomUUID()}`
    opIdRef.current = opId
    setCalisiyor(true)
    setIlerleme({
      operationId: opId,
      phase: kaynak === 'derle' ? 'compiling' : 'connecting',
      progress: 5,
      message: kaynak === 'derle' ? t('Proje OTA için derleniyor…') : t('Cihaza bağlanılıyor…')
    })

    try {
      const sonuc = await window.api.ota.start({
        operationId: opId,
        host: dogrula.host,
        port: portNo,
        protocol: protokol,
        target: hedefTip,
        httpPath: protokol === 'http-update' ? httpPath.trim() || '/update' : undefined,
        binPath: kaynak === 'bin' ? binYolu ?? undefined : undefined,
        sketchPath: kaynak === 'derle' ? aktifSketch?.folderPath : undefined,
        fqbn: kaynak === 'derle' ? efektifFqbn ?? undefined : undefined,
        password: parola || undefined,
        rememberPassword: parolaHatirla && Boolean(parola),
        useSavedPassword: !parola && kayitliParolaVar
      })

      if (sonuc.success) {
        setBittiBasarili(true)
        if (parola && parolaHatirla) setKayitliParolaVar(true)
        setParola('')
        toastGoster(t('OTA yüklemesi tamamlandı'), 'basari')
      } else if (!sonuc.cancelled) {
        setHataMesaji(sonuc.error ?? t('OTA yüklemesi başarısız oldu.'))
      }
    } catch (err) {
      setHataMesaji(err instanceof Error ? err.message : t('OTA yüklemesi başarısız oldu.'))
    } finally {
      setCalisiyor(false)
      opIdRef.current = null
    }
  }

  const iptal = (): void => {
    if (opIdRef.current) void window.api.ota.cancel(opIdRef.current)
  }

  const kayitliSil = async (): Promise<void> => {
    await window.api.ota.clearSavedPassword(host)
    setKayitliParolaVar(false)
    toastGoster(t('Kayıtlı OTA parolası silindi'), 'bilgi')
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="cloud-modal-scrim fixed inset-0 z-[70] flex items-center justify-center p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !calisiyor) onClose()
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label={t('OTA ile Kablosuz Yükle')}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        {/* Başlık */}
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-hairline bg-chrome px-4">
          <div className="flex items-center gap-2">
            <Wifi className="h-4 w-4 text-accent-text" strokeWidth={1.9} />
            <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{t('OTA ile Kablosuz Yükle')}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={calisiyor}
            aria-label={t('Kapat')}
            className="flex h-7 w-7 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink disabled:opacity-40"
          >
            <X className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </div>

        {/* Gövde */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-[12px]">
          {/* OTA Hazırlık Kontrolü */}
          {aktifSketch && kaynak === 'derle' && !hazirlik.hazir && (
            <Alert
              tone="warning"
              title={t('Projede OTA hazırlığı eksik görünüyor')}
              action={
                <Tus onClick={() => void otaKoduEkle()} disabled={calisiyor} className="h-6 text-[11px]">
                  <Plus className="h-3 w-3" />
                  <span>{t('OTA kodu ekle')}</span>
                </Tus>
              }
            >
              <ul className="list-inside list-disc space-y-0.5 text-[11.5px]">
                {hazirlik.eksikler.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </Alert>
          )}

          {/* Ağdaki Cihazlar (mDNS) */}
          <section>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-ink-muted">{t('Ağdaki OTA cihazları (mDNS)')}</span>
              <button
                type="button"
                onClick={() => void tara()}
                disabled={taraniyor || calisiyor}
                className="inline-flex items-center gap-1 rounded-control px-1.5 py-0.5 text-[11px] text-ink-muted transition-colors hover:bg-hover hover:text-ink disabled:opacity-45"
              >
                <RefreshCw className={cn('h-3 w-3', taraniyor && 'animate-spin')} />
                <span>{taraniyor ? t('Taranıyor…') : t('Yenile')}</span>
              </button>
            </div>
            {cihazlar.length === 0 ? (
              <p className="rounded-panel border border-hairline bg-inset px-3 py-2 text-[11.5px] text-ink-muted">
                {taraniyor
                  ? t('Yerel ağ taranıyor…')
                  : t('Ağda otomatik cihaz bulunamadı. Aşağıdan IP veya .local adresini elle girebilirsiniz.')}
              </p>
            ) : (
              <div className="grid gap-1.5 sm:grid-cols-2">
                {cihazlar.map((c) => {
                  const secili = host === c.host && Number(port) === c.port
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => cihazSec(c)}
                      disabled={calisiyor}
                      className={cn(
                        'flex items-center gap-2.5 rounded-panel border px-3 py-2 text-left transition-colors',
                        secili ? 'border-accent-border bg-accent-soft' : 'border-hairline bg-elevated hover:border-strong hover:bg-hover'
                      )}
                    >
                      <Cpu className={cn('h-4 w-4 shrink-0', secili ? 'text-accent-text' : 'text-ink-muted')} strokeWidth={1.8} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-medium text-ink">{c.name}</span>
                          {c.authRequired && <Lock className="h-3 w-3 shrink-0 text-status-warn" />}
                        </div>
                        <div className="truncate font-mono text-[10.5px] text-ink-muted">
                          {c.host}:{c.port} · {c.protocol === 'http-update' ? 'HTTP' : 'ArduinoOTA'}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          {/* Hedef & Protokol */}
          <section className="grid gap-3 sm:grid-cols-4">
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-[11px] font-medium text-ink-muted">{t('Cihaz IP veya .local adı')}</span>
              <input
                value={host}
                onChange={(e) => setHost(e.target.value)}
                disabled={calisiyor}
                placeholder="192.168.1.42 · deneyap.local"
                className={cn(GIRDI_SINIFI, 'h-8 font-mono text-[12px]')}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-ink-muted">{t('Yöntem')}</span>
              <select
                value={protokol}
                onChange={(e) => protokolDegistir(e.target.value as OtaProtocol)}
                disabled={calisiyor}
                className={cn(SECICI_SINIFI, 'flex h-8 w-full text-[11.5px]')}
              >
                <option value="arduino-ota">ArduinoOTA</option>
                <option value="http-update">HTTP /update</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-ink-muted">{t('Port')}</span>
              <input
                value={port}
                onChange={(e) => setPort(e.target.value.replace(/\D/g, ''))}
                disabled={calisiyor}
                inputMode="numeric"
                className={cn(GIRDI_SINIFI, 'h-8 font-mono text-[12px] tabular-nums')}
              />
            </label>
          </section>

          {protokol === 'http-update' && (
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-ink-muted">{t('HTTP güncelleme yolu')}</span>
              <input
                value={httpPath}
                onChange={(e) => setHttpPath(e.target.value)}
                disabled={calisiyor}
                placeholder="/update"
                className={cn(GIRDI_SINIFI, 'h-8 font-mono text-[12px]')}
              />
            </label>
          )}

          {/* Kaynak: Derle veya Hazır .bin */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-ink-muted">{t('Yüklenecek dosya')}</span>
              <div className="flex gap-0.5 rounded-control border border-hairline bg-inset p-0.5">
                <button
                  type="button"
                  disabled={calisiyor || !aktifSketch}
                  onClick={() => setKaynak('derle')}
                  className={cn(
                    'rounded-[4px] px-2.5 py-0.5 text-[11px] font-medium transition-colors disabled:opacity-45',
                    kaynak === 'derle' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink-secondary'
                  )}
                >
                  {t('Projeyi derle')}
                </button>
                <button
                  type="button"
                  disabled={calisiyor}
                  onClick={() => setKaynak('bin')}
                  className={cn(
                    'rounded-[4px] px-2.5 py-0.5 text-[11px] font-medium transition-colors',
                    kaynak === 'bin' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink-secondary'
                  )}
                >
                  {t('Hazır .bin seç')}
                </button>
              </div>
            </div>

            {kaynak === 'bin' ? (
              <div className="flex items-center gap-2 rounded-panel border border-hairline bg-elevated px-3 py-2">
                <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-ink-secondary">
                  {binYolu ?? t('Henüz .bin dosyası seçilmedi')}
                </span>
                <Tus onClick={() => void binSec()} disabled={calisiyor} className="h-7 text-[11.5px]">
                  <FileUp className="h-3.5 w-3.5" />
                  <span>{t('Dosya seç')}</span>
                </Tus>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-panel border border-hairline bg-elevated px-3 py-2 text-[11.5px]">
                <span className="truncate text-ink-secondary">
                  {aktifSketch ? (
                    <>
                      <strong className="font-mono font-medium text-ink">{aktifSketch.name}</strong>
                      {fqbn ? ` · ${fqbn}` : ` · ${t('Kart seçilmedi')}`}
                    </>
                  ) : (
                    t('Açık proje yok')
                  )}
                </span>
                <select
                  value={hedefTip}
                  onChange={(e) => setHedefTip(e.target.value as OtaTargetType)}
                  disabled={calisiyor}
                  aria-label={t('Hedef bölüm')}
                  className={cn(SECICI_SINIFI, 'h-6 text-[11px]')}
                >
                  <option value="firmware">{t('Firmware')}</option>
                  <option value="filesystem">{t('Dosya sistemi (LittleFS)')}</option>
                </select>
              </div>
            )}
          </section>

          {/* Parola (isteğe bağlı, safeStorage) */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-ink-muted">{t('OTA Parolası (isteğe bağlı)')}</span>
              {kayitliParolaVar && (
                <button
                  type="button"
                  onClick={() => void kayitliSil()}
                  disabled={calisiyor}
                  className="inline-flex items-center gap-1 text-[10.5px] text-ink-muted hover:text-status-err"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>{t('Kayıtlı parolayı sil')}</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="password"
                value={parola}
                onChange={(e) => setParola(e.target.value)}
                disabled={calisiyor}
                placeholder={kayitliParolaVar ? t('Kayıtlı parola kullanılacak') : t('Parola yoksa boş bırakın')}
                className={cn(GIRDI_SINIFI, 'h-8 min-w-[200px] flex-1 text-[12px]')}
              />
              <label className="flex cursor-pointer items-center gap-1.5 text-[11.5px] text-ink-secondary">
                <input
                  type="checkbox"
                  checked={parolaHatirla}
                  onChange={(e) => setParolaHatirla(e.target.checked)}
                  disabled={calisiyor}
                  className="accent-accent"
                />
                <span>{t('Hatırla (şifreli)')}</span>
              </label>
            </div>
          </section>

          {/* İlerleme / Hata / Başarı */}
          {(calisiyor || ilerleme) && !hataMesaji && !bittiBasarili && (
            <div className="rounded-panel border border-hairline bg-elevated p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[11.5px]">
                <span className="flex items-center gap-1.5 font-medium text-ink">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-text" />
                  <span>{ilerleme?.message ?? t('Hazırlanıyor…')}</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                  %{ilerleme?.progress ?? 0}
                  {ilerleme?.speedBps ? ` · ${hizMetni(ilerleme.speedBps)}` : ''}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-hairline">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-150"
                  style={{ width: `${Math.min(100, Math.max(0, ilerleme?.progress ?? 0))}%` }}
                />
              </div>
              {ilerleme?.totalBytes && (
                <p className="mt-1.5 font-mono text-[10.5px] tabular-nums text-ink-muted">
                  {boyutMetni(ilerleme.sentBytes)} / {boyutMetni(ilerleme.totalBytes)}
                </p>
              )}
            </div>
          )}

          {hataMesaji && <Alert tone="error" title={t('OTA yüklemesi başarısız')}>{hataMesaji}</Alert>}

          {bittiBasarili && (
            <Alert
              tone="info"
              title={t('OTA yüklemesi tamamlandı')}
              action={
                onOpenSerial ? (
                  <Tus
                    onClick={() => {
                      onClose()
                      onOpenSerial()
                    }}
                    className="h-6 text-[11px]"
                  >
                    <TerminalSquare className="h-3 w-3" />
                    <span>{t('Seri Monitör')}</span>
                  </Tus>
                ) : undefined
              }
            >
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-status-ok" />
                {t('Cihaz yeni yazılımı aldı ve yeniden başlatılıyor.')}
              </span>
            </Alert>
          )}

          <p className="text-[11px] text-ink-muted">
            {t('Güvenlik: OTA yalnızca yerel ağdaki (192.168.x.x, 10.x.x.x, 172.16–31.x.x, .local) cihazlara gönderilir. İlk ArduinoOTA kullanımında Windows Güvenlik Duvarı izin isteyebilir.')}
          </p>
        </div>

        {/* Altbilgi */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-hairline bg-chrome px-4 py-2.5">
          {calisiyor ? (
            <Tus onClick={iptal}>{t('İptal')}</Tus>
          ) : (
            <>
              <Tus onClick={onClose}>{t('Kapat')}</Tus>
              <Tus tur="birincil" onClick={() => void gonder()} disabled={!host.trim()}>
                <Wifi className="h-3.5 w-3.5" />
                <span>{kaynak === 'derle' ? t('Derle ve OTA Gönder') : t('.bin Dosyasını Gönder')}</span>
              </Tus>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

export default OtaModal
