import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import {
  AlertCircle,
  ArrowUp,
  ChevronRight,
  Database,
  FileCode2,
  FileSearch,
  FolderOpen,
  History,
  ImagePlus,
  PenLine,
  Plus,
  ShieldCheck,
  Square,
  Trash2,
  Wifi,
  X,
  Zap
} from 'lucide-react'
import { YardimDugmesi } from '../common/YardimDugmesi'
import {
  AI_PROVIDERS,
  estimateTokens,
  getModelContextLimit,
  isCustomProvider,
  isLocalProvider,
  isLoopbackUrl,
  type AgentImageAttachment,
  type AgentPermissionMode,
  type ReasoningEffort
} from '@shared/types'
import { tumKartlariDuzlestir, useAppState } from '../../state/AppStateContext'
import { useAgent, type EklenenKod } from '../../state/AgentContext'
import { useToast } from '../../state/ToastContext'
import { ayniDosyaMi } from '../../utils/paths'
import ContextMeter from './ContextMeter'
import ModelSecici from './ModelSecici'
import ApprovalCard from './ApprovalCard'
import { CanliGorunum, MesajBaloncugu } from './AgentMessages'
import { RagSkillsModal } from './RagSkillsModal'
import { BorderBeam } from '../ui/BorderBeam'
import { Tus } from '../common/Tus'
import cloudIcon from '../../assets/icon.png'
import BoardThumb from '../common/BoardThumb'
import { kartGorseli, kartRengi } from '../../utils/boardImages'
import { useI18n, type TFonksiyonu } from '../../i18n'
import { cn } from '../../utils/cn'

const IZINLI_GORSEL_MIME = new Set<AgentImageAttachment['mimeType']>(['image/png', 'image/jpeg', 'image/webp'])
const MAKS_GORSEL_ADET = 4
const MAKS_GORSEL_BAYT = 4 * 1024 * 1024

function dosyaBase64Oku(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const sonuc = typeof reader.result === 'string' ? reader.result : ''
      const virgul = sonuc.indexOf(',')
      resolve(virgul >= 0 ? sonuc.slice(virgul + 1) : sonuc)
    }
    reader.onerror = () => reject(new Error('Görsel okunamadı'))
    reader.readAsDataURL(file)
  })
}

type OneriTuru = 'simsek' | 'hata' | 'wifi' | 'kod'

/** Boş sohbetteki öneriler: derleme hatası ve kartın Wi-Fi'li olup olmadığına göre değişir */
function onerileriSec(hataVar: boolean, fqbn: string): Array<{ metin: string; ikon: OneriTuru }> {
  const oneriler: Array<{ metin: string; ikon: OneriTuru }> = []
  if (hataVar) oneriler.push({ metin: 'Derleme hatalarını düzelt', ikon: 'hata' })
  oneriler.push({ metin: 'Bu kodun ne yaptığını açıkla', ikon: 'kod' })
  oneriler.push({ metin: 'Dahili LED’i yarım saniyede bir yakıp söndür', ikon: 'simsek' })
  oneriler.push(
    /esp|deneyap/i.test(fqbn)
      ? { metin: 'Wi-Fi’ye bağlanıp IP adresini seri porta yaz', ikon: 'wifi' }
      : { metin: 'Bir butonla LED’i açıp kapat', ikon: 'simsek' }
  )
  return oneriler.slice(0, 3)
}

const IZIN_SECENEKLERI: Array<{ id: AgentPermissionMode; ad: string; aciklama: string }> = [
  { id: 'ask', ad: 'Onaylı', aciklama: 'Dosya yazmadan önce farkı gösterir ve onayınızı bekler' },
  { id: 'auto-edit', ad: 'Yarı otomatik', aciklama: 'Dosya yazar; silme, yeniden adlandırma ve kütüphane kurulumunu sorar' },
  { id: 'full-auto', ad: 'Tam otomatik', aciklama: 'Hiçbir işlem için sormaz. Değişiklikler yine geri alınabilir' }
]

function IzinIkonu({ mod }: { mod: AgentPermissionMode }): ReactElement {
  if (mod === 'ask') return <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
  if (mod === 'auto-edit') return <PenLine className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
  return <Zap className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
}

function tarih(ts: number, t: TFonksiyonu, yerel: string): string {
  const d = new Date(ts)
  const bugun = new Date()
  const saat = d.toLocaleTimeString(yerel, { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === bugun.toDateString()
    ? `${t('Bugün')} ${saat}`
    : `${d.toLocaleDateString(yerel, { day: 'numeric', month: 'short' })} ${saat}`
}

interface AgentPanelProps {
  onClose: () => void
}

/** Sağdaki Cloud AI çalışma alanı: sakin yüzey, `BorderBeam` yalnızca çalışırken aktif. */
function AgentPanel({ onClose }: AgentPanelProps): ReactElement {
  const { dil, t } = useI18n()
  const yerel = dil === 'en' ? 'en-US' : 'tr-TR'
  const {
    state,
    clearDretAiSeed,
    openSketchDialog,
    newSketch,
    setSelectedAiProvider,
    setSelectedAiModel,
    setCustomContextLimit,
    openFileInTab
  } = useAppState()
  const agent = useAgent()
  const { toastGoster } = useToast()

  const [girdi, setGirdi] = useState('')
  const [ek, setEk] = useState<EklenenKod | null>(null)
  const [gorseller, setGorseller] = useState<AgentImageAttachment[]>([])
  const [surukleAktif, setSurukleAktif] = useState(false)
  const [gecmisAcik, setGecmisAcik] = useState(false)
  const [modeller, setModeller] = useState<string[]>([])
  const [modellerYukleniyor, setModellerYukleniyor] = useState(false)
  const [beceriModaliAcik, setBeceriModaliAcik] = useState(false)
  const [reasoning, setReasoning] = useState<ReasoningEffort>(state.settings?.selectedReasoningEffort ?? 'medium')
  const [izin, setIzin] = useState<AgentPermissionMode>(state.settings?.agentPermissionMode ?? 'ask')

  const girdiRef = useRef<HTMLTextAreaElement>(null)
  const gorselInputRef = useRef<HTMLInputElement>(null)
  const sonRef = useRef<HTMLDivElement>(null)

  const sketch = state.sketch.info
  const saglayici = state.settings?.selectedAiProvider ?? AI_PROVIDERS[0].id
  const aktifModel = state.settings?.selectedModelPerProvider?.[saglayici] ?? modeller[0] ?? ''
  const ozelAdres = state.settings?.customAiProviders?.find((s) => s.id === saglayici)?.baseUrl
  const anahtarsizCalisir = isLocalProvider(saglayici) || Boolean(ozelAdres && isLoopbackUrl(ozelAdres))
  const kart = tumKartlariDuzlestir(state.arduinoCli.platforms).find((k) => k.fqbn === state.arduinoCli.selectedFqbn)

  useEffect(() => {
    let iptal = false
    setModellerYukleniyor(true)
    window.api.chat
      .getProviderModels(saglayici)
      .then((liste) => {
        if (iptal) return
        setModeller(liste)
        const mevcut = state.settings?.selectedModelPerProvider?.[saglayici]
        if (liste.length > 0 && (!mevcut || (!isCustomProvider(saglayici) && !liste.includes(mevcut)))) {
          void setSelectedAiModel(saglayici, liste[0])
        }
      })
      .catch((err) => console.error('Modeller getirilemedi:', err))
      .finally(() => {
        if (!iptal) setModellerYukleniyor(false)
      })
    return () => {
      iptal = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saglayici, state.configuredAiProviders, state.settings?.customAiProviders])

  useEffect(() => {
    const seed = state.dretAi.seed
    if (!seed) return
    setEk({
      kod: seed.kod,
      aralik: seed.secimAraligi && {
        filePath: seed.secimAraligi.filePath,
        startLine: seed.secimAraligi.startLine,
        endLine: seed.secimAraligi.endLine
      }
    })
    setGirdi(seed.istem)
    clearDretAiSeed()
    setGecmisAcik(false)
    requestAnimationFrame(() => girdiRef.current?.focus())
  }, [state.dretAi.seed, clearDretAiSeed])

  useEffect(() => {
    sonRef.current?.scrollIntoView({ block: 'end' })
  }, [agent.mesajlar.length, agent.calisma?.metin, agent.calisma?.adimlar.length, agent.calisma?.onay, gecmisAcik])

  useEffect(() => {
    const yol = ek?.aralik?.filePath
    if (yol && !state.sketch.tabs.some((sekme) => ayniDosyaMi(sekme.path, yol))) setEk(null)
  }, [state.sketch.tabs, ek])

  const baglam = useMemo(() => {
    const aktifSekme =
      state.sketch.tabs.find((sekme) => ayniDosyaMi(sekme.path, state.sketch.activeTabPath ?? '')) ?? state.sketch.tabs[0]
    const kodTokens = aktifSekme?.content ? estimateTokens(aktifSekme.content.slice(0, 16000)) : 0
    const mesajTokens =
      agent.mesajlar.reduce((toplam, m) => toplam + estimateTokens(m.metin), 0) +
      (agent.calisma ? estimateTokens(agent.calisma.metin) : 0)
    const sistemTokens = 1500
    return {
      sistemTokens,
      kodTokens,
      mesajTokens,
      toplamTokens: sistemTokens + kodTokens + mesajTokens,
      limitTokens: getModelContextLimit(saglayici, aktifModel, state.settings?.customContextLimits),
      mesajSayisi: agent.mesajlar.length,
      aktifDosyaAdi: aktifSekme?.name ?? null,
      ozetlendi: agent.mesajlar.some((m) => m.isCompactedSummary)
    }
  }, [state.sketch.tabs, state.sketch.activeTabPath, agent.mesajlar, agent.calisma, saglayici, aktifModel, state.settings?.customContextLimits])

  const gorselEkle = async (dosyalar: File[]): Promise<void> => {
    const kalan = MAKS_GORSEL_ADET - gorseller.length
    if (kalan <= 0) {
      toastGoster(t('En fazla {n} görsel eklenebilir.', { n: MAKS_GORSEL_ADET }), 'bilgi')
      return
    }
    const yeniListe: AgentImageAttachment[] = []
    for (const dosya of dosyalar.slice(0, kalan)) {
      if (!IZINLI_GORSEL_MIME.has(dosya.type as AgentImageAttachment['mimeType'])) {
        toastGoster(t('Yalnızca PNG, JPEG veya WebP görseller eklenebilir.'), 'hata')
        continue
      }
      if (dosya.size > MAKS_GORSEL_BAYT) {
        toastGoster(t('Görsel 4 MB sınırını aşıyor: {ad}', { ad: dosya.name }), 'hata')
        continue
      }
      try {
        const base64 = await dosyaBase64Oku(dosya)
        yeniListe.push({
          mimeType: dosya.type as AgentImageAttachment['mimeType'],
          base64,
          name: dosya.name || 'devre.png',
          sizeBytes: dosya.size
        })
      } catch {
        toastGoster(t('Görsel okunamadı: {ad}', { ad: dosya.name }), 'hata')
      }
    }
    if (yeniListe.length > 0) setGorseller((onceki) => [...onceki, ...yeniListe].slice(0, MAKS_GORSEL_ADET))
  }

  const gonder = (): void => {
    if (agent.calisiyor) return
    const metin = girdi
    const eklenen = ek
    const ekGorsel = gorseller
    setGirdi('')
    setEk(null)
    setGorseller([])
    void agent.gonder(metin, eklenen, ekGorsel)
  }

  const izinDegistir = (yeni: AgentPermissionMode): void => {
    setIzin(yeni)
    void window.api.settings.set('agentPermissionMode', yeni)
  }

  const dosyaAc = (yol: string): void => {
    // Onay kartı tam yol, sonuç kartı "sketch/dosya.ino" (ya da yalnızca sketch adı) verir
    const son = '/' + yol.replace(/\\/g, '/').toLowerCase()
    for (const s of state.sketch.workspaceSketches) {
      const f = s.files.find((x) => {
        const tam = x.path.replace(/\\/g, '/').toLowerCase()
        return ayniDosyaMi(x.path, yol) || tam.endsWith(son) || tam.endsWith(`${son}${son}.ino`)
      })
      if (f) {
        void openFileInTab(f.path, f.name, f.isMainFile, s.folderPath)
        return
      }
    }
  }

  const geriAlinabilir = !agent.calisiyor
  const bos = agent.mesajlar.length === 0 && !agent.calisma
  const oneriler = onerileriSec(
    state.build.errors.some((e) => e.tur === 'error'),
    state.arduinoCli.selectedFqbn ?? ''
  )
  const kartFoto = kartGorseli(kart, true)

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden bg-surface" aria-label={t('Yapay zekâ asistanı')}>
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-hairline bg-chrome px-3">
        <h2 className="flex min-w-0 flex-1 items-center gap-2 text-[12.5px] font-semibold tracking-[-0.01em] text-ink">
          <img src={cloudIcon} alt="" className="h-4 w-4 shrink-0 object-contain" draggable={false} />
          <span className="truncate">{gecmisAcik ? t('Geçmiş sohbetler') : agent.aktifOturum?.baslik ?? 'Cloud AI'}</span>
          {agent.calisiyor && (
            <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-accent-text" title={t('Çalışıyor')} />
          )}
        </h2>
        <BaslikButonu baslik={t('Geçmiş sohbetler')} etkin={gecmisAcik} onClick={() => setGecmisAcik((g) => !g)}>
          <History className="h-3.5 w-3.5" strokeWidth={1.8} />
        </BaslikButonu>
        <BaslikButonu
          baslik={t('Yeni sohbet')}
          onClick={() => {
            agent.yeniSohbet()
            setGecmisAcik(false)
            setGirdi('')
            setEk(null)
            setGorseller([])
            requestAnimationFrame(() => girdiRef.current?.focus())
          }}
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.9} />
        </BaslikButonu>
        <YardimDugmesi konu="ai" baslik={t('Cloud AI nasıl kullanılır?')} />
        <BaslikButonu baslik={t('Paneli kapat')} onClick={onClose}>
          <X className="h-3.5 w-3.5" strokeWidth={1.85} />
        </BaslikButonu>
      </div>

      {gecmisAcik ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {agent.oturumlar.length === 0 ? (
            <p className="px-4 py-6 text-[12px] text-ink-muted">{t('Bu proje için kayıtlı sohbet yok.')}</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {agent.oturumlar.map((o) => (
                <li key={o.id} className="group flex items-center transition-colors hover:bg-hover">
                  <button
                    type="button"
                    onClick={() => {
                      void agent.oturumSec(o.id)
                      setGecmisAcik(false)
                    }}
                    className={cn(
                      'min-w-0 flex-1 px-3.5 py-2.5 text-left',
                      agent.aktifOturum?.id === o.id && 'bg-accent-soft'
                    )}
                  >
                    <p className="truncate text-[12.5px] font-medium text-ink">{o.baslik}</p>
                    <p className="mt-0.5 truncate text-[11px] tabular-nums text-ink-muted">
                      {tarih(o.guncellemeTarihi, t, yerel)} · {t('{n} mesaj', { n: o.mesajSayisi })}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void agent.oturumSil(o.id)}
                    aria-label={t('{ad} sohbetini sil', { ad: o.baslik })}
                    className="mr-2 flex h-7 w-7 items-center justify-center rounded-control text-ink-muted opacity-0 transition-[opacity,color,background-color] hover:bg-status-err-soft hover:text-status-err focus:opacity-100 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-3.5 py-3.5 [overflow-wrap:anywhere]">
          {!sketch ? (
            <div className="flex min-h-full flex-col items-center justify-center px-2 py-6 text-center">
              <div className="relative mb-3 flex h-12 w-12 items-center justify-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full blur-xl"
                  style={{
                    background:
                      'radial-gradient(circle at 30% 50%, rgba(255, 138, 61, 0.24), transparent 58%), radial-gradient(circle at 72% 50%, rgba(14, 127, 196, 0.34), transparent 60%)'
                  }}
                />
                <img src={cloudIcon} alt="" className="relative h-9 w-9 object-contain" draggable={false} />
              </div>
              <h3 className="font-display text-[18px] font-semibold leading-tight tracking-[-0.025em] text-ink">
                {t('Başlamak için bir proje açın')}
              </h3>
              <p className="mt-1.5 max-w-[260px] text-[12px] leading-relaxed text-ink-muted">
                {t('Asistan, açık projenizdeki dosyaları okuyup düzenleyebilir ve derleyebilir.')}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <Tus tur="birincil" onClick={() => void newSketch()}>
                  <Plus className="h-3.5 w-3.5" />
                  {t('Yeni sketch')}
                </Tus>
                <Tus onClick={() => void openSketchDialog()}>
                  <FolderOpen className="h-3.5 w-3.5 text-ink-muted" />
                  {t('Klasör aç')}
                </Tus>
              </div>
            </div>
          ) : bos ? (
            <div className="flex min-h-full flex-col">
              <div className="flex flex-1 flex-col items-center justify-center px-2 py-4 text-center">
                {kartFoto ? (
                  <BoardThumb src={kartFoto} genislik={156} alt={kart?.name ?? ''} />
                ) : (
                  <img src={cloudIcon} alt="" className="h-9 w-9 object-contain" draggable={false} />
                )}
                <h3 className="mt-3.5 font-display text-[18px] font-semibold leading-tight tracking-[-0.025em] text-ink">
                  {t('Ne geliştirelim?')}
                </h3>
                <p className="mt-1.5 max-w-[270px] text-[12px] leading-relaxed text-ink-muted">
                  {kart
                    ? t('{kart} için kod yazar, derler ve hataları düzeltirim.', { kart: kart.name })
                    : t('Dosyalarını okuyabilir, kodu düzenleyebilir, derleyip hataları düzeltebilirim.')}
                </p>
              </div>

              <ul className="shrink-0 divide-y divide-hairline overflow-hidden rounded-panel border border-hairline">
                {oneriler.map((o) => (
                  <li key={o.metin}>
                    <button
                      type="button"
                      onClick={() => {
                        setGirdi(t(o.metin))
                        requestAnimationFrame(() => girdiRef.current?.focus())
                      }}
                      className="group flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-[12px] text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
                    >
                      <span className={cn('shrink-0', o.ikon === 'hata' ? 'text-status-err' : 'text-accent-text')}>
                        <OneriIkon tur={o.ikon} />
                      </span>
                      <span className="min-w-0 flex-1">{t(o.metin)}</span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="flex min-w-0 flex-col gap-4">
              {agent.mesajlar.map((m, i) => (
                <MesajBaloncugu
                  key={m.id}
                  mesaj={m}
                  onGeriAl={(id) => void agent.geriAl(id)}
                  geriAlinabilir={geriAlinabilir}
                  onDosyaAc={dosyaAc}
                  onDuzelt={
                    i === agent.mesajlar.length - 1 && !agent.calisiyor
                      ? () => void agent.gonder(t('Derleme hatasını düzelt'), null, [])
                      : undefined
                  }
                />
              ))}
              {agent.calisma && <CanliGorunum calisma={agent.calisma} />}
              {agent.calisma?.onay && <ApprovalCard onay={agent.calisma.onay} onCevap={agent.onayCevapla} onDosyaAc={dosyaAc} />}
              <div ref={sonRef} />
            </div>
          )}
        </div>
      )}

      <div className="shrink-0 px-3 pb-2.5 pt-2">
        <div
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault()
              setSurukleAktif(true)
            }
          }}
          onDragLeave={() => setSurukleAktif(false)}
          onDrop={(e) => {
            e.preventDefault()
            setSurukleAktif(false)
            const dosyalar = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'))
            if (dosyalar.length > 0) void gorselEkle(dosyalar)
          }}
          className={cn(
            'relative rounded-panel border bg-inset transition-[border-color] duration-150 focus-within:border-accent-text',
            surukleAktif ? 'border-accent border-dashed bg-accent-soft' : 'border-strong'
          )}
        >
          <BorderBeam active={agent.calisiyor} duration={3} borderWidth={1.5} />
          <div className="relative z-10 rounded-[inherit]">
            {/* Asistanın neyin üzerinde çalışacağı: kart, açık dosya, bilgi tabanı */}
            <div className="flex min-w-0 items-center gap-2 border-b border-hairline py-1 pl-2.5 pr-1.5 text-[11px] text-ink-muted">
              <span className="flex min-w-0 items-center gap-1.5" title={kart?.fqbn}>
                <BoardThumb src={kartGorseli(kart)} renk={kartRengi(kart)} genislik={22} />
                <span className={cn('truncate', kart && 'text-ink-secondary')}>{kart?.name ?? t('Kart seçilmedi')}</span>
              </span>
              {baglam.aktifDosyaAdi && (
                <span className="flex min-w-0 items-center gap-1 border-l border-hairline pl-2">
                  <FileCode2 className="h-3 w-3 shrink-0" strokeWidth={1.8} />
                  <span className="truncate font-mono">{baglam.aktifDosyaAdi}</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => setBeceriModaliAcik(true)}
                title={t('Donanım ve bilgi tabanı')}
                className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-control px-1.5 py-0.5 font-medium text-ink-secondary transition-colors hover:bg-hover hover:text-ink"
              >
                <Database className="h-3 w-3" strokeWidth={1.8} />
                {t('Bilgi tabanı')}
              </button>
            </div>
            {(ek || gorseller.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 px-2.5 pt-2.5">
                {ek && (
                  <span className="flex items-center gap-1.5 rounded-control border border-hairline bg-elevated py-0.5 pl-2 pr-1 text-[11px] font-medium tabular-nums text-ink-secondary">
                    <span>{t('Seçili kod · {n} satır', { n: ek.kod.split('\n').length })}</span>
                    <button
                      type="button"
                      onClick={() => setEk(null)}
                      aria-label={t('Eklenen kodu kaldır')}
                      className="flex h-4 w-4 items-center justify-center rounded-[3px] text-ink-muted hover:bg-hover hover:text-ink"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {gorseller.map((img, i) => (
                  <span key={`${img.name ?? 'img'}-${i}`} className="group relative h-11 w-11 overflow-hidden rounded-control border border-hairline bg-elevated">
                    <img
                      src={`data:${img.mimeType};base64,${img.base64}`}
                      alt={img.name ?? t('Devre görseli')}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setGorseller((onceki) => onceki.filter((_, j) => j !== i))}
                      aria-label={t('Görseli kaldır')}
                      className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-surface text-ink shadow-sm hover:text-status-err"
                    >
                      <X className="h-2.5 w-2.5" strokeWidth={2.2} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <input
              ref={gorselInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              className="hidden"
              onChange={(e) => {
                const liste = e.target.files ? Array.from(e.target.files) : []
                e.target.value = ''
                if (liste.length > 0) void gorselEkle(liste)
              }}
            />

            <textarea
              ref={girdiRef}
              value={girdi}
              onChange={(e) => setGirdi(e.target.value)}
              onPaste={(e) => {
                const ogeler = Array.from(e.clipboardData.items)
                  .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
                  .map((item) => item.getAsFile())
                  .filter((f): f is File => Boolean(f))
                if (ogeler.length > 0) {
                  e.preventDefault()
                  void gorselEkle(ogeler)
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && agent.calisiyor) {
                  e.preventDefault()
                  agent.durdur()
                } else if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  gonder()
                }
              }}
              rows={2}
              placeholder={
                !sketch
                  ? t('Ne yapmak istediğini yaz, proje senin için oluşturulsun')
                  : ek
                    ? t('Bu kodla ne yapılsın?')
                    : t('Ne yapmak istiyorsun?')
              }
              className="max-h-44 min-h-[52px] w-full resize-none bg-transparent px-3 pb-1 pt-2.5 text-[12.5px] leading-relaxed text-ink outline-none placeholder:text-ink-muted"
            />

            <div className="flex items-center justify-end gap-1 px-2 pb-2">
              <button
                type="button"
                onClick={() => gorselInputRef.current?.click()}
                disabled={agent.calisiyor || gorseller.length >= MAKS_GORSEL_ADET}
                title={t('Devre fotoğrafı ekle (PNG, JPEG, WebP · yapıştır veya sürükle-bırak)')}
                aria-label={t('Görsel ekle')}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-control text-ink-muted transition-colors hover:enabled:bg-hover hover:enabled:text-ink disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.8} />
              </button>
              <ModelSecici
                saglayici={saglayici}
                model={aktifModel}
                modeller={modeller}
                yukleniyor={modellerYukleniyor}
                ozelSaglayicilar={state.settings?.customAiProviders}
                anahtarVar={anahtarsizCalisir || state.configuredAiProviders.includes(saglayici)}
                anahtarliSaglayicilar={state.configuredAiProviders}
                muhakeme={reasoning}
                disabled={agent.calisiyor}
                onSaglayici={setSelectedAiProvider}
                onModel={(m) => void setSelectedAiModel(saglayici, m)}
                onMuhakeme={(yeni) => {
                  setReasoning(yeni)
                  void window.api.settings.set('selectedReasoningEffort', yeni)
                }}
              />
              <label
                title={t(IZIN_SECENEKLERI.find((x) => x.id === izin)?.aciklama ?? '')}
                className="flex h-6 shrink-0 items-center gap-1 rounded-control pl-1.5 text-ink-muted transition-colors hover:bg-hover hover:text-ink"
              >
                <IzinIkonu mod={izin} />
                <select
                  value={izin}
                  onChange={(e) => izinDegistir(e.target.value as AgentPermissionMode)}
                  aria-label={t('Değişiklik izni')}
                  className="cloud-bare-select cloud-perm-select h-6 cursor-pointer rounded-control bg-transparent pr-1 text-[11px] font-medium text-ink-secondary outline-none [field-sizing:content]"
                >
                  {IZIN_SECENEKLERI.map((x) => (
                    <option key={x.id} value={x.id}>
                      {t(x.ad)}
                    </option>
                  ))}
                </select>
              </label>
              <ContextMeter
                veri={baglam}
                saglayici={saglayici}
                ozetleniyor={agent.ozetleniyor}
                mesgul={agent.calisiyor}
                bildirim={agent.bildirim}
                onOzetle={() => void agent.gecmisiOzetle()}
                onLimitDegistir={(limit) => void setCustomContextLimit(saglayici, limit)}
              />

              {agent.calisiyor ? (
                <button
                  type="button"
                  onClick={agent.durdur}
                  title={t('Durdur (Esc)')}
                  aria-label={t('Durdur')}
                  className="ml-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-status-err bg-status-err-soft text-status-err transition-transform active:scale-95"
                >
                  <Square className="h-3 w-3 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={gonder}
                  disabled={!girdi.trim() && !ek && gorseller.length === 0}
                  title={t('Gönder (Enter)')}
                  aria-label={t('Gönder')}
                  className="ml-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-control bg-accent text-white shadow-keycap transition-[background-color,transform] duration-150 hover:enabled:bg-accent-hover active:enabled:scale-95 disabled:cursor-not-allowed disabled:bg-hover disabled:text-ink-muted disabled:shadow-none"
                >
                  <ArrowUp className="h-4 w-4" strokeWidth={2.2} />
                </button>
              )}
            </div>
          </div>
        </div>
        <p className="mt-1.5 px-1 text-center text-[11px] text-ink-muted">
          {agent.calisiyor ? t('Esc ile durdurabilirsin') : t('Yapay zekâ hata yapabilir. Kodu ve bağlantıları kontrol edin.')}
        </p>
      </div>

      <RagSkillsModal
        isOpen={beceriModaliAcik}
        onClose={() => setBeceriModaliAcik(false)}
        activeBoardContext={
          kart
            ? { name: kart.name, fqbn: kart.fqbn, platformName: kart.platformName }
            : state.arduinoCli.selectedFqbn
              ? { fqbn: state.arduinoCli.selectedFqbn }
              : undefined
        }
      />
    </aside>
  )
}

function OneriIkon({ tur }: { tur: OneriTuru }): ReactElement {
  if (tur === 'kod') return <FileSearch className="h-3.5 w-3.5" strokeWidth={1.85} />
  if (tur === 'simsek') return <Zap className="h-3.5 w-3.5" strokeWidth={1.85} />
  if (tur === 'hata') return <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.85} />
  return <Wifi className="h-3.5 w-3.5" strokeWidth={1.85} />
}

function BaslikButonu({
  baslik,
  onClick,
  etkin,
  children
}: {
  baslik: string
  onClick: () => void
  etkin?: boolean
  children: ReactElement
}): ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      title={baslik}
      aria-label={baslik}
      aria-pressed={etkin}
      className={cn(
        'flex h-6 w-6 items-center justify-center rounded-control transition-[color,background-color] duration-150 hover:bg-hover hover:text-ink',
        etkin ? 'bg-accent-soft text-accent-text' : 'text-ink-muted'
      )}
    >
      {children}
    </button>
  )
}

export default AgentPanel
