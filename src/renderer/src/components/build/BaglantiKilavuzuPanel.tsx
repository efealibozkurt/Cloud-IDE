import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react'
import { Maximize2, Minimize2 } from 'lucide-react'
import {
  BAGLANTI_DOSYA_ADI,
  KABLO_RENK_HEX,
  baglantiKilavuzuDogrula,
  koddanBaglantiCikar,
  type BaglantiKilavuzu
} from '@shared/baglantiKilavuzu'
import { cppKarsiligi } from '@shared/turkceKod'
import type { PinKaynakDosya } from '@shared/pinCheck'
import { useAppState } from '../../state/AppStateContext'
import { useAgent } from '../../state/AgentContext'
import { useToast } from '../../state/ToastContext'
import { ayniDosyaMi } from '../../utils/paths'
import KartSemasiSvg from './KartSemasiSvg'
import { cevir, useI18n } from '../../i18n'
import { AiDugmesi } from '../common/AiDugmesi'
import { Tus } from '../common/Tus'
import { Alert } from '../ui/Alert'
import { cn } from '../../utils/cn'

const KAYNAK_TURLERI = new Set(['ino', 'h', 'hpp', 'cpp', 'c'])

function baglantiDosyaYolu(klasor: string): string {
  return `${klasor.replace(/[\\/]+$/, '')}/${BAGLANTI_DOSYA_ADI}`
}

function statikDepoAnahtari(klasor: string): string {
  return `cloud_ide_baglanti_tamam_${klasor.toLowerCase()}`
}

function statikTamamlananOku(klasor: string | null): string[] {
  if (!klasor) return []
  try {
    const ham = localStorage.getItem(statikDepoAnahtari(klasor))
    if (!ham) return []
    const parsed = JSON.parse(ham) as unknown
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function BaglantiKilavuzuPanel(): ReactElement {
  const { dil, t } = useI18n()
  const { state, toggleDretAi } = useAppState()
  const agent = useAgent()
  const { toastGoster } = useToast()

  const { info, workspaceSketches, activeSketchPath, tabs } = state.sketch
  const fqbn = state.arduinoCli.selectedFqbn

  const aktifSketch = useMemo(
    () =>
      (activeSketchPath ? workspaceSketches.find((s) => ayniDosyaMi(s.folderPath, activeSketchPath)) : null) ?? info,
    [activeSketchPath, workspaceSketches, info]
  )
  const projeKlasoru = aktifSketch?.folderPath ?? null

  const [statikKilavuz, setStatikKilavuz] = useState<BaglantiKilavuzu>(() => koddanBaglantiCikar([], fqbn))
  const [aiKilavuzu, setAiKilavuzu] = useState<BaglantiKilavuzu | null>(null)
  const [gorunumModu, setGorunumModu] = useState<'otomatik' | 'statik'>('otomatik')
  const [statikTamamlanan, setStatikTamamlanan] = useState<string[]>([])
  const [vurguluHatId, setVurguluHatId] = useState<string | null>(null)
  const [vurguluBilesen, setVurguluBilesen] = useState<string | null>(null)
  const [buyutulmus, setBuyutulmus] = useState(false)

  const imza = aktifSketch
    ? tabs
        .filter((sekme) => sekme.sketchFolderPath && ayniDosyaMi(sekme.sketchFolderPath, aktifSketch.folderPath))
        .map((sekme) => `${sekme.path}:${sekme.content.length}:${sekme.content.slice(0, 40)}:${sekme.content.slice(-40)}`)
        .join('|')
    : ''

  useEffect(() => {
    if (!aktifSketch) {
      setStatikKilavuz(koddanBaglantiCikar([], fqbn))
      return
    }
    let iptal = false
    const zamanlayici = setTimeout(() => {
      void (async () => {
        const dosyalar: PinKaynakDosya[] = []
        for (const f of aktifSketch.files) {
          if (!KAYNAK_TURLERI.has(f.kind)) continue
          const acik = tabs.find((sekme) => ayniDosyaMi(sekme.path, f.path))
          try {
            dosyalar.push({
              dosya: f.path,
              icerik: cppKarsiligi(acik ? acik.content : await window.api.sketch.readFile(f.path))
            })
          } catch {
            // okunamayan dosya atlanır
          }
        }
        const kimlik = fqbn ? await window.api.arduinoCli.getPinIdentity(fqbn).catch(() => null) : null
        if (!iptal) setStatikKilavuz(koddanBaglantiCikar(dosyalar, fqbn, kimlik))
      })()
    }, 500)
    return () => {
      iptal = true
      clearTimeout(zamanlayici)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktifSketch, fqbn, imza])

  useEffect(() => {
    setStatikTamamlanan(statikTamamlananOku(projeKlasoru))
    setVurguluHatId(null)
    setVurguluBilesen(null)
  }, [projeKlasoru])

  useEffect(() => {
    if (!projeKlasoru) {
      setAiKilavuzu(null)
      return
    }
    let iptal = false
    void (async () => {
      try {
        const ham = await window.api.sketch.readFile(baglantiDosyaYolu(projeKlasoru))
        if (iptal) return
        const dogrulanmis = baglantiKilavuzuDogrula(JSON.parse(ham), aktifSketch?.name ?? 'Seçili kart', fqbn ?? undefined)
        setAiKilavuzu(dogrulanmis)
      } catch {
        if (!iptal) setAiKilavuzu(null)
      }
    })()
    return () => {
      iptal = true
    }
  }, [projeKlasoru, aktifSketch?.name, fqbn, state.baglantiSurumu])

  useEffect(() => {
    if (state.baglantiSurumu > 0) setGorunumModu('otomatik')
  }, [state.baglantiSurumu])

  useEffect(() => {
    if (!buyutulmus) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setBuyutulmus(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [buyutulmus])

  const aktifKilavuz = gorunumModu === 'otomatik' && aiKilavuzu ? aiKilavuzu : statikKilavuz
  const aiAktifMi = Boolean(gorunumModu === 'otomatik' && aiKilavuzu)

  const tamamlananlar = useMemo(() => {
    if (aiAktifMi && aiKilavuzu) return new Set(aiKilavuzu.tamamlananlar ?? [])
    return new Set(statikTamamlanan)
  }, [aiAktifMi, aiKilavuzu, statikTamamlanan])

  const hatDurumDegistir = useCallback(
    (hatId: string) => {
      if (!projeKlasoru) return
      const guncel = new Set(tamamlananlar)
      if (guncel.has(hatId)) guncel.delete(hatId)
      else guncel.add(hatId)
      const dizi = [...guncel]

      if (aiAktifMi && aiKilavuzu) {
        const yeniAi: BaglantiKilavuzu = { ...aiKilavuzu, tamamlananlar: dizi }
        setAiKilavuzu(yeniAi)
        void window.api.sketch.writeFile(baglantiDosyaYolu(projeKlasoru), JSON.stringify(yeniAi, null, 2)).catch(() => {
          toastGoster(t('Bağlantı işareti kaydedilemedi'), 'hata')
        })
      } else {
        setStatikTamamlanan(dizi)
        try {
          localStorage.setItem(statikDepoAnahtari(projeKlasoru), JSON.stringify(dizi))
        } catch {
          // oturum içi tutulur
        }
      }
    },
    [projeKlasoru, tamamlananlar, aiAktifMi, aiKilavuzu, toastGoster, t]
  )

  const aiIleOlustur = (): void => {
    if (!aktifSketch || agent.calisiyor) return
    if (!state.dretAi.open) toggleDretAi()
    if (dil === 'en') {
      const kartEn = fqbn ? `Selected board FQBN: ${fqbn}` : 'No board selected yet'
      void agent.gonder(
        `Read the source files of the active project ("${aktifSketch.name}") (${kartEn}). First verify the pin and voltage (3.3V or 5V) rules with the get_board_info and check_pins tools. Then save a complete English wiring guide for every sensor, display, motor and component in the code (VCC, GND, signal pins, required resistors, pull-up/down, 5V→3.3V voltage divider or external power warnings included) by calling the save_wiring_guide tool. Do not change the code.`
      )
      return
    }
    const kartBilgisi = fqbn ? cevir('Seçili kart FQBN: {fqbn}', { fqbn }) : cevir('Henüz kart seçilmedi')
    const istem = cevir('Aktif projedeki ("{ad}") kaynak dosyalarını oku ({kart}). Önce get_board_info ve check_pins araçlarıyla pin/voltaj (3.3V veya 5V) kurallarını doğrula. Ardından koddaki tüm sensör, ekran, motor ve bileşenlerin eksiksiz Türkçe kablolama rehberini (VCC, GND, sinyal pinleri, gerekli dirençler, pull-up/down, 5V→3.3V gerilim bölücü veya harici güç uyarıları dahil) save_wiring_guide aracını çağırarak kaydet. Kodu değiştirme.', { ad: aktifSketch.name, kart: kartBilgisi })
    void agent.gonder(istem)
  }

  if (!aktifSketch) {
    return <p className="px-3 py-4 text-[12px] text-ink-muted">{t('Bağlantı kılavuzu için önce bir proje açın.')}</p>
  }

  const toplamHat = aktifKilavuz.baglantilar.length
  const bitenHat = aktifKilavuz.baglantilar.filter((h) => tamamlananlar.has(h.id)).length
  const ilerlemeYuzde = toplamHat > 0 ? Math.round((bitenHat / toplamHat) * 100) : 0

  const icerik = (modalMi: boolean): ReactElement => (
    <div className="flex h-full min-h-0 flex-col text-[12px]">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-hairline bg-chrome px-3 py-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-control border px-2 py-0.5 text-[11px] font-medium',
            aiAktifMi ? 'secili-dugme' : 'border-hairline bg-surface text-ink-secondary'
          )}
        >
          <span className={cn('h-1.5 w-1.5 rounded-full', aiAktifMi ? 'bg-accent-text' : 'bg-ink-muted')} />
          {aiAktifMi ? t('Cloud AI kılavuzu') : t('Koddan otomatik')}
        </span>

        <span className="rounded-control border border-hairline bg-inset px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
          {aktifKilavuz.kartAdi} · {aktifKilavuz.mantikVoltaj}
        </span>

        {toplamHat > 0 && (
          <div className="flex items-center gap-2 text-[11px] text-ink-muted" title={t('Tamamlanan kablo bağlantıları')}>
            <span className="h-1.5 w-16 overflow-hidden rounded-full bg-hairline">
              <span
                className="block h-full rounded-full bg-status-ok transition-[width] duration-200"
                style={{ width: `${ilerlemeYuzde}%` }}
              />
            </span>
            <span className="tabular-nums">{t('{a}/{b} bağlandı', { a: bitenHat, b: toplamHat })}</span>
          </div>
        )}

        <div className="flex-1" />

        {aiKilavuzu && (
          <Tus
            onClick={() => setGorunumModu((m) => (m === 'otomatik' ? 'statik' : 'otomatik'))}
            title={t('Cloud AI kılavuzu ile koddan anlık otomatik analiz arasında geçiş yap')}
            className="h-6 text-[11px]"
          >
            {aiAktifMi ? t('Koddan otomatik görünüm') : t('AI kılavuzuna dön')}
          </Tus>
        )}

        <AiDugmesi
          onClick={aiIleOlustur}
          disabled={agent.calisiyor}
          title={t('Cloud AI kodu okuyup direnç, voltaj ve güvenlik uyarılarıyla eksiksiz bağlantı kılavuzu oluştursun')}
        >
          {agent.calisiyor ? t('AI hazırlıyor…') : aiKilavuzu ? t('AI ile Güncelle') : t('AI ile Oluştur')}
        </AiDugmesi>

        <Tus
          onClick={() => setBuyutulmus((b) => !b)}
          title={modalMi ? t('Kapat (Esc)') : t('Bağlantı kılavuzunu büyük pencerede aç')}
          className="h-6 text-[11px]"
        >
          {modalMi ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
          <span>{modalMi ? t('Kapat (Esc)') : t('Büyüt')}</span>
        </Tus>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:overflow-hidden">
        <div className="min-h-0 md:overflow-y-auto md:pr-1">
          <KartSemasiSvg
            kilavuz={aktifKilavuz}
            vurguluBilesen={vurguluBilesen}
            vurguluHatId={vurguluHatId}
            tamamlananlar={tamamlananlar}
            onHatHover={setVurguluHatId}
            onHatToggle={hatDurumDegistir}
          />
          <p className="mt-1.5 text-[11px] text-ink-muted">
            {t('İpucu: Şemadaki bir kablonun üzerine gelerek hattı vurgulayın; tıklayarak “Bağladım” işaretleyin.')}
          </p>
        </div>

        <div className="flex min-h-0 flex-col gap-3 md:overflow-y-auto md:pr-1">
          <p className="text-[12px] leading-relaxed text-ink-secondary">{aktifKilavuz.ozet}</p>

          {aktifKilavuz.uyarilar.length > 0 && (
            <div className="space-y-1.5">
              {aktifKilavuz.uyarilar.map((u, i) => (
                <Alert
                  key={i}
                  tur={u.seviye === 'dikkat' ? 'warn' : 'info'}
                  baslik={u.seviye === 'dikkat' ? t('Dikkat') : t('Bilgi')}
                >
                  {u.mesaj}
                </Alert>
              ))}
            </div>
          )}

          {aktifKilavuz.bilesenler.length > 0 && (
            <div>
              <div className="mb-1.5 text-[11px] font-medium text-ink-muted">{t('Bileşenler ve ek parçalar')}</div>
              <div className="flex flex-wrap gap-1.5">
                {aktifKilavuz.bilesenler.map((b) => {
                  const secili = vurguluBilesen === b.ad
                  return (
                    <button
                      key={b.ad}
                      type="button"
                      onMouseEnter={() => setVurguluBilesen(b.ad)}
                      onMouseLeave={() => setVurguluBilesen(null)}
                      onClick={() => setVurguluBilesen((onceki) => (onceki === b.ad ? null : b.ad))}
                      className={cn(
                        'rounded-control border px-2 py-1 text-left transition-colors',
                        secili
                          ? 'secili-kart'
                          : 'border-hairline bg-elevated text-ink-secondary hover:border-strong hover:text-ink'
                      )}
                    >
                      <div className="text-[11px] font-medium">
                        {b.ad}
                        {b.voltaj && <span className="ml-1.5 font-mono text-[11px] text-ink-muted">{b.voltaj}</span>}
                      </div>
                      {b.ekParcalar && b.ekParcalar.length > 0 && (
                        <div className="text-[11px] text-status-warn">+ {b.ekParcalar.join(', ')}</div>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {aktifKilavuz.baglantilar.length > 0 && (
            <div>
              <div className="mb-1.5 text-[11px] font-medium text-ink-muted">{t('Kablolama adımları (Bağladım kontrol listesi)')}</div>
              <div className="divide-y divide-hairline border-y border-hairline">
                {aktifKilavuz.baglantilar.map((h) => {
                  const tamam = tamamlananlar.has(h.id)
                  const renk = KABLO_RENK_HEX[h.renk]
                  const vurgulu = vurguluHatId === h.id || vurguluBilesen === h.bilesen
                  return (
                    <div
                      key={h.id}
                      onMouseEnter={() => setVurguluHatId(h.id)}
                      onMouseLeave={() => setVurguluHatId(null)}
                      onClick={() => hatDurumDegistir(h.id)}
                      className={cn(
                        'flex cursor-pointer items-start gap-2.5 px-2 py-2 transition-colors',
                        vurgulu ? 'secili-satir' : 'hover:bg-hover'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={tamam}
                        onChange={() => {}}
                        aria-label={`${h.bilesen} ${h.bilesenPini} -> ${h.kartPini} ${t('bağlandı')}`}
                        className="mt-0.5 cursor-pointer accent-accent"
                      />
                      <span
                        className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border border-strong"
                        style={{ backgroundColor: renk?.hex ?? '#38bdf8' }}
                        title={`${renk?.ad ?? h.renk} ${t('kablo')}`}
                      />
                      <div className={cn('min-w-0 flex-1', tamam && 'opacity-55')}>
                        <div className={cn('flex flex-wrap items-center gap-1.5 text-[11.5px]', tamam && 'line-through')}>
                          <span className="font-semibold text-ink">{h.bilesen}</span>
                          <span className="font-mono text-[11px] text-ink-muted">{h.bilesenPini}</span>
                          <span className="text-ink-muted">→</span>
                          <span className="rounded-[4px] border border-hairline bg-inset px-1.5 py-px font-mono text-[11px] text-accent-text">
                            {h.kartPini}
                          </span>
                        </div>
                        {h.not && <p className="mt-0.5 text-[11px] text-ink-muted">{h.not}</p>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <>
      {icerik(false)}
      {buyutulmus && (
        <div
          className="cloud-modal-scrim fixed inset-0 z-50 flex items-center justify-center p-6"
          onClick={() => setBuyutulmus(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('Bağlantı Kılavuzu')}
            className="flex h-[86vh] w-[92vw] max-w-6xl flex-col overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            {icerik(true)}
          </div>
        </div>
      )}
    </>
  )
}

export default BaglantiKilavuzuPanel
