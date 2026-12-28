import { useEffect, useState, type ReactElement, type KeyboardEvent, type MouseEvent } from 'react'
import { ChevronRight, FileCode2, FolderOpen, FolderPlus, LayoutTemplate, Pencil, Plus, X } from 'lucide-react'
import { useAppState } from '../../state/AppStateContext'
import SablonSihirbazi from './SablonSihirbazi'
import type { SketchInfo } from '@shared/types'
import { ayniDosyaMi } from '../../utils/paths'
import { hedefAnahtari, portuCoz } from '@shared/sketchHedefi'
import { useT } from '../../i18n'
import { Tus } from '../common/Tus'
import { cn } from '../../utils/cn'

interface BaglamMenusu {
  x: number
  y: number
  tur: 'proje' | 'dosya'
  folderPath: string
  dosyaYolu?: string
  dosyaAdi?: string
  anaDosya?: boolean
}

/**
 * Sol panelin "Dosyalar" sekmesi: çalışma alanındaki sketch projelerini kutusuz,
 * ince satır aralıklarıyla listeler. Aktif derleme hedefi sol kenardaki Cloud
 * mavisi çizgiyle belirtilir.
 */
function FileTree(): ReactElement {
  const t = useT()
  const {
    state,
    openFileInTab,
    addFile,
    deleteFile,
    renameFile,
    closeSketch,
    removeSketchFromWorkspace,
    setActiveSketch,
    openInNewWindow,
    addSketchToWorkspaceDialog,
    addSketchToWorkspace,
    saveAllTabs,
    newSketch,
    addNewSketchToWorkspace,
    openSketchDialog
  } = useAppState()

  const [ekleniyorKlasor, setEkleniyorKlasor] = useState<string | null>(null)
  const [yeniDosyaAdi, setYeniDosyaAdi] = useState('')
  const [yenidenAdlandirilanYol, setYenidenAdlandirilanYol] = useState<string | null>(null)
  const [yeniAd, setYeniAd] = useState('')
  const [daraltilmislar, setDaraltilmislar] = useState<Record<string, boolean>>({})
  const [menu, setMenu] = useState<BaglamMenusu | null>(null)
  const [sablonAcik, setSablonAcik] = useState(false)
  /** null: kapalı; metin: yeni sketch adı yazılıyor */
  const [yeniSketchAdi, setYeniSketchAdi] = useState<string | null>(null)
  const [adlandirilanProje, setAdlandirilanProje] = useState<string | null>(null)
  const [yeniProjeAdi, setYeniProjeAdi] = useState('')

  const { info, tabs, activeTabPath, workspaceSketches, activeSketchPath } = state.sketch

  const projeler: SketchInfo[] = workspaceSketches.length > 0 ? workspaceSketches : info ? [info] : []
  const aktifYol = activeSketchPath || info?.folderPath || null

  useEffect(() => {
    if (!menu) return
    const kapat = (): void => setMenu(null)
    const tus = (e: globalThis.KeyboardEvent): void => {
      if (e.key === 'Escape') setMenu(null)
    }
    window.addEventListener('click', kapat)
    window.addEventListener('keydown', tus)
    return () => {
      window.removeEventListener('click', kapat)
      window.removeEventListener('keydown', tus)
    }
  }, [menu])

  if (projeler.length === 0) {
    return (
      <div className="flex flex-col gap-3 px-4 py-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-panel border border-hairline bg-elevated text-ink-muted">
          <FolderOpen className="h-4 w-4" strokeWidth={1.7} />
        </div>
        <div>
          <p className="text-[13px] font-medium text-ink">{t('Açık proje yok')}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
            {t('Yeni bir sketch oluşturun veya diskteki bir Arduino klasörünü açın.')}
          </p>
        </div>
        <div className="flex flex-col gap-1.5 pt-1">
          <Tus tur="birincil" onClick={() => void newSketch()} className="h-8 justify-start px-3">
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            {t('Yeni sketch')}
          </Tus>
          <Tus onClick={() => setSablonAcik(true)} data-tur="sablon" className="h-8 justify-start px-3">
            <LayoutTemplate className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
            {t('Şablondan proje…')}
          </Tus>
          <Tus tur="hayalet" onClick={() => void openSketchDialog()} className="h-8 justify-start border border-hairline px-3">
            <FolderOpen className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
            {t('Klasör aç…')}
          </Tus>
        </div>
        {sablonAcik && <SablonSihirbazi onKapat={() => setSablonAcik(false)} />}
      </div>
    )
  }

  const toggleDaralt = (folderPath: string): void =>
    setDaraltilmislar((prev) => ({ ...prev, [folderPath]: !prev[folderPath] }))

  const dosyaEklemeyiBaslat = (folderPath: string): void => {
    setEkleniyorKlasor(folderPath)
    setDaraltilmislar((prev) => ({ ...prev, [folderPath]: false }))
  }

  const eklemeyiOnayla = (folderPath: string): void => {
    const ad = yeniDosyaAdi.trim()
    setEkleniyorKlasor(null)
    setYeniDosyaAdi('')
    if (ad) void addFile(ad, folderPath)
  }

  const yenidenAdlandirmayiBaslat = (yol: string, ad: string): void => {
    setYenidenAdlandirilanYol(yol)
    setYeniAd(ad)
  }

  const yenidenAdlandirmayiOnayla = (eskiYol: string): void => {
    const ad = yeniAd.trim()
    setYenidenAdlandirilanYol(null)
    setYeniAd('')
    if (ad) void renameFile(eskiYol, ad)
  }

  const handleSil = (yol: string, ad: string, folderPath: string): void => {
    const sekme = tabs.find((sekme) => ayniDosyaMi(sekme.path, yol))
    const kirli = sekme ? sekme.content !== sekme.savedContent : false
    const mesaj = kirli
      ? t('"{ad}" içinde kaydedilmemiş değişiklikler var. Yine de silinsin mi?', { ad })
      : t('"{ad}" silinsin mi?', { ad })
    if (!window.confirm(mesaj)) return
    void deleteFile(yol, folderPath)
  }

  const projeyiKapat = (folderPath: string): void => {
    if (projeler.length > 1) removeSketchFromWorkspace(folderPath)
    else closeSketch()
  }

  /** Odak kaybında boş ad vazgeçme sayılır; Enter ile boş ad otomatik isim üretir */
  const sketchEklemeyiOnayla = (enterIle: boolean): void => {
    if (yeniSketchAdi === null) return
    const ad = yeniSketchAdi.trim()
    setYeniSketchAdi(null)
    if (ad || enterIle) void addNewSketchToWorkspace(ad || undefined)
  }

  const projeAdlandirmayiBaslat = (proje: SketchInfo): void => {
    setAdlandirilanProje(proje.folderPath)
    setYeniProjeAdi(proje.name)
  }

  /** Sketch adı ana .ino dosyasının adıdır; servis klasörü de onunla birlikte yeniden adlandırır */
  const projeAdlandirmayiOnayla = (proje: SketchInfo): void => {
    if (adlandirilanProje !== proje.folderPath) return
    const ad = yeniProjeAdi.trim()
    setAdlandirilanProje(null)
    const anaDosya = proje.files.find((f) => f.isMainFile)
    if (!ad || ad === proje.name || !anaDosya) return
    void (async () => {
      try {
        await saveAllTabs()
        await renameFile(anaDosya.path, ad)
      } catch {
        // kaydedilemediyse yeniden adlandırma yapılmaz
      }
    })()
  }

  const enterVeyaEscape = (e: KeyboardEvent<HTMLInputElement>, onay: () => void, iptal: () => void): void => {
    if (e.key === 'Enter') onay()
    if (e.key === 'Escape') iptal()
  }

  const menuAc = (e: MouseEvent, m: Omit<BaglamMenusu, 'x' | 'y'>): void => {
    e.preventDefault()
    e.stopPropagation()
    setMenu({ ...m, x: e.clientX, y: e.clientY })
  }

  return (
    <div className="flex h-full select-none flex-col text-[12.5px]">
      <div className="flex items-center justify-between px-3 py-1.5">
        <span className="text-[11px] font-medium text-ink-muted">{t('Projeler')}</span>
        <div className="flex items-center gap-0.5">
          <IkonButon baslik={t('Çalışma alanına proje ekle')} onClick={() => void addSketchToWorkspaceDialog()}>
            <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
          </IkonButon>
          <span data-tur="sablon" className="flex">
            <IkonButon baslik={t('Şablondan proje (hazır, çalışan örnekler)')} onClick={() => setSablonAcik(true)}>
              <LayoutTemplate className="h-3.5 w-3.5" strokeWidth={1.75} />
            </IkonButon>
          </span>
          <IkonButon baslik={t('Yeni sketch ekle')} onClick={() => setYeniSketchAdi('')}>
            <Plus className="h-3.5 w-3.5" strokeWidth={1.9} />
          </IkonButon>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-2">
        {yeniSketchAdi !== null && (
          <div className="px-3 pb-1.5">
            <input
              autoFocus
              value={yeniSketchAdi}
              aria-label={t('Sketch adı')}
              placeholder={t('Sketch adı (boşsa otomatik)')}
              onChange={(e) => setYeniSketchAdi(e.target.value)}
              onBlur={() => sketchEklemeyiOnayla(false)}
              onKeyDown={(e) => enterVeyaEscape(e, () => sketchEklemeyiOnayla(true), () => setYeniSketchAdi(null))}
              className="h-6 w-full rounded-[4px] border border-accent-text bg-inset px-1.5 text-[12px] text-ink outline-none placeholder:text-ink-muted"
            />
          </div>
        )}
        {projeler.map((proje) => {
          const aktif = aktifYol ? ayniDosyaMi(aktifYol, proje.folderPath) : false
          const daraltilmis = Boolean(daraltilmislar[proje.folderPath])
          const { ports, selectedPort } = state.arduinoCli
          const port = aktif ? selectedPort : portuCoz(state.settings?.sketchTargets?.[hedefAnahtari(proje.folderPath)], ports)
          const portBagli = ports.some((p) => p.address === port)
          const portMetni = port ? t(portBagli ? 'Port: {port}' : '{port} takılı değil', { port }) : null

          return (
            <div key={proje.folderPath} className="mb-0.5">
              <div
                onClick={() => setActiveSketch(proje.folderPath)}
                onContextMenu={(e) => menuAc(e, { tur: 'proje', folderPath: proje.folderPath })}
                title={[proje.folderPath, portMetni, t('Derleme hedefi olarak seçmek için tıklayın')].filter(Boolean).join('\n')}
                className={cn(
                  'group relative flex h-7 cursor-pointer items-center gap-1 pl-1.5 pr-2 transition-colors duration-150 hover:bg-hover',
                  aktif && 'bg-hover'
                )}
              >
                {aktif && <span className="absolute inset-y-1 left-0 w-[2px] rounded-full bg-accent" />}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleDaralt(proje.folderPath)
                  }}
                  aria-label={daraltilmis ? t('Genişlet') : t('Daralt')}
                  className="flex h-4 w-4 shrink-0 items-center justify-center text-ink-muted hover:text-ink"
                >
                  <ChevronRight
                    className={cn('h-3.5 w-3.5 transition-transform duration-150', !daraltilmis && 'rotate-90')}
                    strokeWidth={1.9}
                  />
                </button>
                {adlandirilanProje === proje.folderPath ? (
                  <input
                    autoFocus
                    value={yeniProjeAdi}
                    aria-label={t('Sketch adı')}
                    onFocus={(e) => e.target.select()}
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
                    onChange={(e) => setYeniProjeAdi(e.target.value)}
                    onBlur={() => projeAdlandirmayiOnayla(proje)}
                    onKeyDown={(e) =>
                      enterVeyaEscape(e, () => projeAdlandirmayiOnayla(proje), () => setAdlandirilanProje(null))
                    }
                    className="h-5 min-w-0 flex-1 rounded-[4px] border border-accent-text bg-inset px-1.5 text-[12.5px] text-ink outline-none"
                  />
                ) : (
                  <span
                    onDoubleClick={() => projeAdlandirmayiBaslat(proje)}
                    className={cn('truncate text-[12.5px]', aktif ? 'font-semibold text-ink' : 'font-medium text-ink-secondary')}
                  >
                    {proje.name}
                  </span>
                )}
                <div className="relative ml-auto flex shrink-0 items-center">
                {port && (
                  <span
                    data-port={port}
                    className={cn(
                      'pointer-events-none absolute right-0 whitespace-nowrap font-mono text-[10.5px] text-ink-muted group-focus-within:opacity-0 group-hover:opacity-0',
                      !portBagli && 'line-through opacity-60'
                    )}
                  >
                    {port.split('/').pop()}
                  </span>
                )}
                <div className="flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
                  <IkonButon baslik={t('Sketch’i yeniden adlandır')} onClick={() => projeAdlandirmayiBaslat(proje)}>
                    <Pencil className="h-3 w-3" strokeWidth={1.85} />
                  </IkonButon>
                  <IkonButon baslik={t('Dosya ekle (.h, .cpp, .c)')} onClick={() => dosyaEklemeyiBaslat(proje.folderPath)}>
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.85} />
                  </IkonButon>
                  <IkonButon
                    baslik={projeler.length > 1 ? t('Çalışma alanından kaldır') : t('Sketch’i kapat')}
                    onClick={() => projeyiKapat(proje.folderPath)}
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.85} />
                  </IkonButon>
                </div>
                </div>
              </div>

              {!daraltilmis && (
                <div>
                  {proje.files.map((dosya) => {
                    const sekmeAktif = activeTabPath ? ayniDosyaMi(activeTabPath, dosya.path) : false
                    const kirli = tabs.some((sekme) => ayniDosyaMi(sekme.path, dosya.path) && sekme.content !== sekme.savedContent)
                    const adlandiriliyor = yenidenAdlandirilanYol === dosya.path

                    return (
                      <div
                        key={dosya.path}
                        onContextMenu={(e) =>
                          menuAc(e, {
                            tur: 'dosya',
                            folderPath: proje.folderPath,
                            dosyaYolu: dosya.path,
                            dosyaAdi: dosya.name,
                            anaDosya: dosya.isMainFile
                          })
                        }
                        className={cn(
                          'group flex h-[26px] items-center pl-7 pr-2.5 transition-colors duration-100',
                          sekmeAktif ? 'bg-accent-soft text-ink' : 'text-ink-secondary hover:bg-hover hover:text-ink'
                        )}
                      >
                        {adlandiriliyor ? (
                          <input
                            autoFocus
                            value={yeniAd}
                            onChange={(e) => setYeniAd(e.target.value)}
                            onBlur={() => yenidenAdlandirmayiOnayla(dosya.path)}
                            onKeyDown={(e) =>
                              enterVeyaEscape(
                                e,
                                () => yenidenAdlandirmayiOnayla(dosya.path),
                                () => setYenidenAdlandirilanYol(null)
                              )
                            }
                            className="h-5 w-full rounded-[4px] border border-accent-text bg-inset px-1.5 text-[12.5px] text-ink outline-none"
                          />
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => void openFileInTab(dosya.path, dosya.name, dosya.isMainFile, proje.folderPath)}
                              onKeyDown={(e) => {
                                if (e.key === 'F2' && !dosya.isMainFile) yenidenAdlandirmayiBaslat(dosya.path, dosya.name)
                                if (e.key === 'Delete' && !dosya.isMainFile) handleSil(dosya.path, dosya.name, proje.folderPath)
                              }}
                              title={dosya.path}
                              className="flex min-w-0 flex-1 items-center gap-1.5 text-left outline-none"
                            >
                              <FileCode2
                                className={cn('h-3.5 w-3.5 shrink-0', dosya.isMainFile ? 'text-accent-text' : 'text-ink-muted')}
                                strokeWidth={1.7}
                              />
                              <span className="truncate font-mono text-[12px]">{dosya.name}</span>
                            </button>
                            {kirli && <span className="ml-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-text" title={t('Kaydedilmedi')} />}
                          </>
                        )}
                      </div>
                    )
                  })}

                  {ekleniyorKlasor === proje.folderPath && (
                    <div className="py-1 pl-7 pr-2">
                      <input
                        autoFocus
                        value={yeniDosyaAdi}
                        placeholder={t('dosya.h, dosya.cpp veya dosya.c')}
                        onChange={(e) => setYeniDosyaAdi(e.target.value)}
                        onBlur={() => eklemeyiOnayla(proje.folderPath)}
                        onKeyDown={(e) =>
                          enterVeyaEscape(
                            e,
                            () => eklemeyiOnayla(proje.folderPath),
                            () => {
                              setEkleniyorKlasor(null)
                              setYeniDosyaAdi('')
                            }
                          )
                        }
                        className="h-6 w-full rounded-[4px] border border-accent-text bg-inset px-1.5 text-[12px] text-ink outline-none placeholder:text-ink-muted"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {sablonAcik && <SablonSihirbazi onKapat={() => setSablonAcik(false)} />}

      {menu && (
        <div
          role="menu"
          style={{ left: Math.max(4, Math.min(menu.x, window.innerWidth - 210)), top: Math.max(4, Math.min(menu.y, window.innerHeight - 230)) }}
          className="fixed z-50 min-w-[196px] rounded-panel border border-strong bg-elevated p-1 text-[12px] text-ink shadow-popover"
          onClick={(e) => e.stopPropagation()}
        >
          {menu.tur === 'proje' ? (
            <>
              <MenuOgesi onClick={() => { dosyaEklemeyiBaslat(menu.folderPath); setMenu(null) }}>{t('Yeni dosya')}</MenuOgesi>
              <MenuOgesi
                onClick={() => {
                  const proje = projeler.find((p) => p.folderPath === menu.folderPath)
                  if (proje) projeAdlandirmayiBaslat(proje)
                  setMenu(null)
                }}
              >
                {t('Yeniden adlandır')}
              </MenuOgesi>
              <MenuOgesi onClick={() => { setActiveSketch(menu.folderPath); setMenu(null) }}>{t('Derleme hedefi yap')}</MenuOgesi>
              <MenuOgesi onClick={() => { void openInNewWindow(menu.folderPath); setMenu(null) }}>{t('Yeni pencerede aç')}</MenuOgesi>
              <MenuOgesi
                onClick={() => {
                  const klasor = menu.folderPath
                  setMenu(null)
                  void (async () => {
                    try {
                      await saveAllTabs()
                      const bilgi = await window.api.sketch.saveAsDialog(klasor)
                      if (bilgi) await addSketchToWorkspace(bilgi)
                    } catch {
                      // iletişim kutusu iptal edildi ya da kopyalanamadı
                    }
                  })()
                }}
              >
                {t('Farklı kaydet (kopya oluştur)…')}
              </MenuOgesi>
              <div className="my-1 h-px bg-hairline" />
              <MenuOgesi onClick={() => { projeyiKapat(menu.folderPath); setMenu(null) }}>
                {projeler.length > 1 ? t('Çalışma alanından kaldır') : t('Kapat')}
              </MenuOgesi>
            </>
          ) : (
            <>
              <MenuOgesi
                devreDisi={menu.anaDosya}
                onClick={() => { if (menu.dosyaYolu && menu.dosyaAdi) yenidenAdlandirmayiBaslat(menu.dosyaYolu, menu.dosyaAdi); setMenu(null) }}
              >
                {t('Yeniden adlandır')}
              </MenuOgesi>
              <MenuOgesi
                devreDisi={menu.anaDosya}
                onClick={() => { if (menu.dosyaYolu && menu.dosyaAdi) handleSil(menu.dosyaYolu, menu.dosyaAdi, menu.folderPath); setMenu(null) }}
              >
                {t('Sil')}
              </MenuOgesi>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function MenuOgesi({
  children,
  onClick,
  devreDisi
}: {
  children: string
  onClick: () => void
  devreDisi?: boolean
}): ReactElement {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={devreDisi}
      onClick={onClick}
      className="block w-full rounded-[4px] px-2.5 py-1.5 text-left text-ink-secondary transition-colors duration-100 hover:enabled:bg-hover hover:enabled:text-ink disabled:cursor-default disabled:opacity-40"
    >
      {children}
    </button>
  )
}

function IkonButon({
  baslik,
  onClick,
  children
}: {
  baslik: string
  onClick: () => void
  children: ReactElement
}): ReactElement {
  return (
    <button
      type="button"
      title={baslik}
      aria-label={baslik}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className="flex h-6 w-6 items-center justify-center rounded-control text-ink-muted transition-[color,background-color] duration-150 hover:bg-hover hover:text-ink"
    >
      {children}
    </button>
  )
}

export default FileTree
