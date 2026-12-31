import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { Blocks, ChevronRight, Command, FileCode2, FolderOpen, GraduationCap, LayoutTemplate, Plus, X, Code } from 'lucide-react'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import CodeEditor from '../editor/CodeEditor'
import CppKarsiligiModal from '../editor/CppKarsiligiModal'
import { turkceMi } from '@shared/turkceKod'
import { yaziGorunumundekiler } from '../../utils/yaziGorunumu'
import { blokDosyasiOku, blokDosyasiYaz, blokIskeleti, blokSatiriniAyir, blokSatiriniBirlestir, bosIskeletMi } from '@shared/bloktanKod'
import { yeniProjeSor } from '../../utils/yeniProje'
import { useBasitMod } from '../../hooks/useBasitMod'
import { DotPattern } from '../ui/DotPattern'
import { Kbd } from '../common/Tus'
import { ArrowLeftRight, PanelRight } from 'lucide-react'
import cloudIcon from '../../assets/icon.png'
import { ayniDosyaMi } from '../../utils/paths'
import { useI18n } from '../../i18n'
import { cn } from '../../utils/cn'

// Blockly büyük; yalnızca blok projesi açılınca yüklenir
const BlockEditor = lazy(() => import('../blocks/BlockEditor'))

interface EditorAreaProps {
  onOpenTemplates?: () => void
  onOpenLessons?: () => void
  onOpenCommandPalette?: () => void
}

function klasorAdi(yol: string): string {
  return yol.split(/[\\/]/).filter(Boolean).pop() ?? yol
}

/**
 * Orta çalışma alanı: sketch açıksa `layoutId` göstergeli flush sekme şeridi,
 * breadcrumb çubuğu ve Monaco editör; kapalıysa radial maskeli `DotPattern`
 * boş ekranı + son projeler listesi.
 */
function EditorArea({ onOpenTemplates, onOpenLessons, onOpenCommandPalette }: EditorAreaProps): ReactElement {
  const { t, dil } = useI18n()
  const [cppAcik, setCppAcik] = useState(false)
  const [kodAcik, setKodAcik] = useState(true)
  const kodGoster = useCallback(() => setKodAcik(true), [])
  const {
    state,
    setActiveTab,
    updateTabContent,
    closeTab,
    newProject,
    openSketchDialog,
    addSketchToWorkspace,
    closeSketch,
    clearReveal
  } = useAppState()
  const { toastGoster } = useToast()
  const { tabs, activeTabPath, info, workspaceSketches, activeSketchPath } = state.sketch
  const aktifSekme = tabs.find((sekme) => ayniDosyaMi(sekme.path, activeTabPath || '')) || tabs[0]
  const [sonProjeler, setSonProjeler] = useState<string[]>([])
  const basit = useBasitMod()
  const aktifIcerik = aktifSekme?.content ?? ''
  const blokDosyasi = useMemo(() => blokDosyasiOku(aktifIcerik), [aktifIcerik])
  const aktifYol = aktifSekme?.path
  // Yazılı görünümde açılan blok projeleri; kodu elle değişen proje zaten yazılı görünür
  const [yaziGorunumleri, setYaziGorunumleri] = useState<ReadonlySet<string>>(new Set())
  const yaziGorunumu = blokDosyasi !== null && (blokDosyasi.elleDegismis || yaziGorunumleri.has(aktifYol ?? ''))
  const blokGorunumu = blokDosyasi !== null && !yaziGorunumu
  useEffect(() => {
    yaziGorunumundekiler.clear()
    yaziGorunumleri.forEach((yol) => yaziGorunumundekiler.add(yol))
  }, [yaziGorunumleri])
  const yaziliKod = yaziGorunumu ? blokSatiriniAyir(aktifIcerik) : null
  const gecisVar =
    aktifSekme !== undefined &&
    !aktifSekme.readOnly &&
    (blokDosyasi !== null || (aktifSekme.isMainFile && aktifSekme.name.endsWith('.ino')))
  const hataSatirlari = useMemo(
    () =>
      new Map(
        state.build.errors
          .filter((h) => h.tur === 'error' && aktifYol && ayniDosyaMi(h.dosya, aktifYol))
          .map((h) => [h.satir, h.mesaj])
      ),
    [state.build.errors, aktifYol]
  )

  const yaziGorunumuAyarla = (yol: string, yazi: boolean): void => {
    setYaziGorunumleri((onceki) => {
      if (onceki.has(yol) === yazi) return onceki
      const yeni = new Set(onceki)
      if (yazi) yeni.add(yol)
      else yeni.delete(yol)
      return yeni
    })
  }

  const gorunumDegistir = (blok: boolean): void => {
    if (!aktifSekme || blok === blokGorunumu) return
    const { path, content } = aktifSekme
    if (!blok) return yaziGorunumuAyarla(path, true)
    if (blokDosyasi) {
      if (blokDosyasi.elleDegismis) {
        if (!window.confirm(t('Yazarak yaptığın değişiklikler silinecek ve kod bloklardan yeniden üretilecek. Devam edilsin mi?'))) return
        updateTabContent(path, blokDosyasiYaz(blokDosyasi.durum))
      }
      yaziGorunumuAyarla(path, false)
    } else if (bosIskeletMi(content)) {
      updateTabContent(path, blokDosyasiYaz(blokIskeleti()))
    } else if (window.confirm(t('Yazılarak yazılmış kod bloklara çevrilemez. Bloklarla kodlamak için yeni bir blok projesi açılsın mı? Bu proje olduğu gibi kalır.'))) {
      void newProject(true)
    }
  }

  useEffect(() => {
    if (info) return
    let iptal = false
    window.api.sketch
      .getRecent()
      .then((liste) => {
        if (!iptal) setSonProjeler(liste.slice(0, 5))
      })
      .catch(() => {
        if (!iptal) setSonProjeler([])
      })
    return () => {
      iptal = true
    }
  }, [info])

  const sonProjeyiAc = async (yol: string): Promise<void> => {
    try {
      const bilgi = await window.api.sketch.openPath(yol)
      await addSketchToWorkspace(bilgi)
    } catch {
      toastGoster(t('Proje açılamadı'), 'hata')
    }
  }

  if (!info) {
    return (
      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
        <div className="h-9 shrink-0 border-b border-hairline bg-chrome" />
        <div className="relative flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-10">
          <DotPattern spacing={24} radius={1} className="opacity-[0.28]" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 62% 52% at 50% 42%, var(--bg-canvas) 0%, transparent 78%)'
            }}
          />

          <div className="relative z-10 flex w-full max-w-[600px] flex-col items-center text-center">
            <div className="relative mb-3.5 flex h-14 w-14 items-center justify-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full blur-xl"
                style={{
                  background:
                    'radial-gradient(circle at 30% 50%, rgba(255, 138, 61, 0.24), transparent 58%), radial-gradient(circle at 72% 50%, rgba(14, 127, 196, 0.34), transparent 60%)'
                }}
              />
              <img src={cloudIcon} alt="Cloud IDE" className="relative h-11 w-11 object-contain" draggable={false} />
            </div>

            <h1 className="font-display text-[32px] font-semibold leading-[1.06] tracking-[-0.03em] text-ink">
              Cloud <span className="font-normal text-accent-text">IDE</span>
            </h1>
            <p className="mt-2 max-w-[380px] text-[13px] leading-relaxed text-ink-muted">
              {t('Gömülü sistemler için modern AI destekli IDE')}
            </p>

            <div
              className={cn(
                'mt-7 grid w-full grid-cols-1 gap-2.5 text-left',
                basit || onOpenTemplates ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
              )}
            >
              <button
                type="button"
                onClick={yeniProjeSor}
                className="group flex flex-col justify-between gap-4 rounded-panel border border-accent-border bg-accent-soft p-3.5 text-left transition-[border-color,background-color,transform] duration-150 hover:-translate-y-0.5 hover:border-accent-text active:translate-y-0"
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-accent text-white shadow-keycap">
                    <Plus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <Kbd>Ctrl+N</Kbd>
                </div>
                <div>
                  <div className="text-[12.5px] font-semibold text-ink">{t('Yeni proje')}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-ink-secondary">
                    {t('Bloklarla ya da yazarak')}
                  </div>
                </div>
              </button>

              {basit && (
                <button
                  type="button"
                  onClick={onOpenLessons}
                  className="group flex flex-col justify-between gap-4 rounded-panel border border-hairline bg-surface p-3.5 text-left transition-[border-color,background-color,transform] duration-150 hover:-translate-y-0.5 hover:border-strong hover:bg-elevated active:translate-y-0"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-hairline bg-elevated text-ink-secondary transition-colors group-hover:text-accent-text">
                    <GraduationCap className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div>
                    <div className="text-[12.5px] font-semibold text-ink">{t('Hazır dersler')}</div>
                    <div className="mt-0.5 text-[11px] leading-snug text-ink-muted">{t('Adım adım proje yaparak öğren')}</div>
                  </div>
                </button>
              )}

              {onOpenTemplates && !basit && (
                <button
                  type="button"
                  onClick={onOpenTemplates}
                  className="group flex flex-col justify-between gap-4 rounded-panel border border-hairline bg-surface p-3.5 text-left transition-[border-color,background-color,transform] duration-150 hover:-translate-y-0.5 hover:border-strong hover:bg-elevated active:translate-y-0"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-hairline bg-elevated text-ink-secondary transition-colors group-hover:text-accent-text">
                    <LayoutTemplate className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div>
                    <div className="text-[12.5px] font-semibold text-ink">{t('Şablondan proje')}</div>
                    <div className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                      {t('Hazır donanım şablonlarıyla başla')}
                    </div>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => void openSketchDialog()}
                className="group flex flex-col justify-between gap-4 rounded-panel border border-hairline bg-surface p-3.5 text-left transition-[border-color,background-color,transform] duration-150 hover:-translate-y-0.5 hover:border-strong hover:bg-elevated active:translate-y-0"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-hairline bg-elevated text-ink-secondary transition-colors group-hover:text-accent-text">
                  <FolderOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div>
                  <div className="text-[12.5px] font-semibold text-ink">{t('Klasör aç')}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                    {t('Mevcut bir sketch klasörü aç')}
                  </div>
                </div>
              </button>
            </div>

            {sonProjeler.length > 0 && (
              <div className="mt-5 w-full overflow-hidden rounded-panel border border-hairline bg-surface text-left">
                <div className="border-b border-hairline px-3.5 py-2 text-[11px] font-medium text-ink-muted">
                  {t('Son projeler')}
                </div>
                <ul className="divide-y divide-hairline">
                  {sonProjeler.map((yol) => (
                    <li key={yol}>
                      <button
                        type="button"
                        onClick={() => void sonProjeyiAc(yol)}
                        className="group flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-hover"
                      >
                        <FolderOpen
                          className="h-3.5 w-3.5 shrink-0 text-ink-muted transition-colors group-hover:text-accent-text"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="shrink-0 text-[12.5px] font-medium text-ink">{klasorAdi(yol)}</span>
                        <span className="ml-auto min-w-0 max-w-[52%] truncate font-mono text-[11px] text-ink-muted">
                          {yol}
                        </span>
                        <ChevronRight
                          className="h-3.5 w-3.5 shrink-0 text-ink-muted opacity-0 transition-opacity group-hover:opacity-100"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] text-ink-muted">
              {onOpenCommandPalette && (
                <button
                  type="button"
                  onClick={onOpenCommandPalette}
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-ink"
                >
                  <Command className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
                  <span>{t('Komutlar')}</span>
                  <Kbd>Ctrl+K</Kbd>
                </button>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Kbd>Ctrl+R</Kbd>
                <span>{t('Derle')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Kbd>Ctrl+U</Kbd>
                <span>{t('Yükle')}</span>
              </span>
            </div>
          </div>
        </div>
      </main>
    )
  }

  const projeKlasoru = aktifSekme?.sketchFolderPath || activeSketchPath || info.folderPath
  const aktifProjeAdi =
    workspaceSketches.find((p) => ayniDosyaMi(p.folderPath, projeKlasoru))?.name ?? klasorAdi(projeKlasoru)

  return (
    <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <div className="flex h-9 shrink-0 items-center bg-chrome shadow-[inset_0_-1px_0_var(--border-hairline)]">
        <div className="flex h-full min-w-0 flex-1 items-center overflow-x-auto">
          {tabs.map((sekme) => {
            const kirli = sekme.content !== sekme.savedContent
            const aktif = activeTabPath
              ? ayniDosyaMi(sekme.path, activeTabPath)
              : aktifSekme?.path
                ? ayniDosyaMi(sekme.path, aktifSekme.path)
                : false
            return (
              <div
                key={sekme.path}
                onClick={() => setActiveTab(sekme.path)}
                className={cn(
                  'group relative flex h-full shrink-0 cursor-pointer items-center gap-1.5 border-r border-hairline px-3 text-[12px] transition-colors duration-100',
                  aktif
                    ? 'bg-canvas text-ink'
                    : 'text-ink-muted hover:bg-hover hover:text-ink-secondary'
                )}
              >
                {aktif && (
                  <motion.span
                    layoutId="editor-tab-indicator"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute left-0 right-0 top-0 h-[2px] bg-accent"
                  />
                )}
                <FileCode2
                  className={cn('h-3.5 w-3.5 shrink-0', aktif ? 'text-accent-text' : 'text-ink-muted')}
                  strokeWidth={1.7}
                />
                <span
                  className={cn('max-w-[180px] truncate font-mono text-[11.5px]', sekme.readOnly && 'italic text-ink-muted')}
                  title={sekme.readOnly ? `${sekme.name} · ${t('salt okunur (sketch dışı dosya)')}` : sekme.name}
                >
                  {sekme.name}
                </span>
                {sekme.readOnly && <span className="text-[11px] text-ink-muted">({t('salt okunur')})</span>}
                {kirli && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent-text" aria-label={t('Kaydedilmedi')} />}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    closeTab(sekme.path)
                  }}
                  title={t('Kapat (Ctrl+W)')}
                  aria-label={t('Kapat (Ctrl+W)')}
                  className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-[3px] text-ink-muted opacity-0 transition-[opacity,color,background-color] duration-100 hover:bg-hover hover:text-ink focus:opacity-100 group-hover:opacity-100"
                >
                  <X className="h-3 w-3" strokeWidth={2} />
                </button>
              </div>
            )
          })}
        </div>
        <button
          type="button"
          onClick={closeSketch}
          title={t("Sketch'i kapat")}
          className="mx-2 inline-flex h-6 shrink-0 items-center rounded-control px-2 text-[11px] font-medium text-ink-muted transition-[color,background-color] duration-150 hover:bg-status-err-soft hover:text-status-err"
        >
          {t("Sketch'i Kapat")}
        </button>
      </div>

      {aktifSekme && (
        <div className="flex h-8 shrink-0 items-center gap-1 border-b border-hairline bg-canvas px-3.5 text-[11px] text-ink-muted">
          <span className="truncate font-medium text-ink-secondary">{aktifProjeAdi}</span>
          <ChevronRight className="h-3 w-3 shrink-0 opacity-60" strokeWidth={1.8} />
          <span className="truncate font-mono text-ink">{aktifSekme.name}</span>
          {aktifSekme.readOnly && <span className="ml-2 text-[11px] text-status-warn">· {t('salt okunur')}</span>}
          <span className="ml-auto" />
          {gecisVar && (
            <div role="group" aria-label={t('Kodlama şekli')} className="flex shrink-0 gap-0.5 rounded-[6px] border border-hairline bg-inset p-0.5">
              {[
                { blok: true, ad: t('Blok'), ipucu: t('Aynı programı bloklarla düzenle'), Ikon: Blocks },
                { blok: false, ad: t('Yazılı'), ipucu: t('Aynı programı yazarak düzenle'), Ikon: Code }
              ].map(({ blok, ad, ipucu, Ikon }) => (
                <button
                  key={ad}
                  type="button"
                  aria-pressed={blok === blokGorunumu}
                  title={ipucu}
                  onClick={() => gorunumDegistir(blok)}
                  className={cn(
                    'flex h-5 items-center gap-1 rounded-[4px] px-2 text-[11px] font-medium transition-colors duration-150',
                    blok === blokGorunumu ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
                  )}
                >
                  <Ikon className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                  {ad}
                </button>
              ))}
            </div>
          )}
          {(blokGorunumu || turkceMi(aktifSekme.content)) && (
            <div className="ml-1.5 flex shrink-0 items-center gap-0.5 border-l border-hairline pl-1.5">
              {turkceMi(aktifSekme.content) && (
                <button
                  type="button"
                  onClick={() => setCppAcik(true)}
                  title={t('Bu dosya Türkçe yazılmış; derleyiciye giden C++ kodunu göster')}
                  className="flex h-6 items-center gap-1.5 rounded-control px-2 text-[11px] font-medium text-ink-secondary transition-colors duration-150 hover:bg-hover hover:text-ink"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  {t('C++ karşılığı')}
                </button>
              )}
              {blokGorunumu && (
                <button
                  type="button"
                  onClick={() => setKodAcik((a) => !a)}
                  aria-pressed={kodAcik}
                  aria-label={t('Blokların kodu')}
                  title={kodAcik ? t('Kod panelini gizle') : t('Blokların kodunu göster')}
                  className={cn(
                    'flex h-6 w-7 items-center justify-center rounded-control transition-colors duration-150',
                    kodAcik ? 'bg-accent-soft text-accent-text' : 'text-ink-muted hover:bg-hover hover:text-ink'
                  )}
                >
                  <PanelRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
          {cppAcik && <CppKarsiligiModal kaynak={aktifSekme.content} onClose={() => setCppAcik(false)} />}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col">
        {aktifSekme?.readOnly && (
          <div className="shrink-0 border-b border-hairline bg-status-warn-soft px-3 py-1.5 text-[11.5px] text-status-warn">
            {t('Bu dosya sketch klasörünüzün dışında (kütüphane/çekirdek dosyası) — salt okunur olarak açıldı.')}
          </div>
        )}
        {blokDosyasi?.elleDegismis && (
          <p className="shrink-0 border-b border-hairline bg-status-warn-soft px-3 py-1.5 text-[11.5px] text-status-warn">
            {t('Kodu yazarak değiştirdin. Bloklara dönersen bu değişiklikler silinir.')}
          </p>
        )}
        {aktifSekme && blokGorunumu ? (
          <div className="min-h-0 flex-1">
            <Suspense fallback={<p className="p-4 text-[12px] text-ink-muted">{t('Bloklar yükleniyor…')}</p>}>
              <BlockEditor
                // Blok yazıları editör kurulurken çevrilir; dil değişince baştan kurulur
                key={`${aktifSekme.path}:${dil}`}
                content={aktifSekme.content}
                onChange={(icerik) => updateTabContent(aktifSekme.path, icerik)}
                errorLines={hataSatirlari}
                revealLine={
                  state.build.revealTarget?.path === aktifSekme.path ? state.build.revealTarget.line : undefined
                }
                onRevealed={clearReveal}
                readOnly={aktifSekme.readOnly}
                kodAcik={kodAcik}
                onKodGoster={kodGoster}
              />
            </Suspense>
          </div>
        ) : aktifSekme ? (
          <div className="min-h-0 flex-1">
            <CodeEditor
              key={aktifSekme.path}
              filePath={aktifSekme.path}
              value={yaziliKod ? yaziliKod.govde : aktifSekme.content}
              onChange={(icerik) => {
                // Yazarken (ya da geri alırken) görünüm kendiliğinden bloklara dönmesin
                if (yaziliKod) yaziGorunumuAyarla(aktifSekme.path, true)
                updateTabContent(aktifSekme.path, yaziliKod ? blokSatiriniBirlestir(icerik, yaziliKod.satir) : icerik)
              }}
              errors={state.build.errors}
              revealLine={
                state.build.revealTarget?.path === aktifSekme.path ? state.build.revealTarget.line : undefined
              }
              onRevealed={clearReveal}
              readOnly={aktifSekme.readOnly}
            />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 items-center justify-center text-[13px] text-ink-muted">
            <p>{t('Düzenlemek için sol panelden bir dosya seçin.')}</p>
          </div>
        )}
      </div>
    </main>
  )
}

export default EditorArea
