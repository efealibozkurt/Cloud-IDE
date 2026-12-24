import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { AlertTriangle, Archive, ArrowRight, History, MoreHorizontal, PackagePlus } from 'lucide-react'
import { fqbnSecenekleriyle, temelFqbn } from '@shared/boardFqbn'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { GIRDI_SINIFI, SECICI_SINIFI, Tus } from '../common/Tus'
import { useI18n, type TFonksiyonu } from '../../i18n'
import ConfirmModal from '../common/ConfirmModal'
import HistoryDiffModal from './HistoryDiffModal'
import { cn } from '../../utils/cn'
import type { BuildMeta, HistoryCommit, HistoryDiffFile, HistoryListResult, HistoryStatus } from '@shared/types'

const TUR_ETIKETI: Record<HistoryCommit['tur'], string> = {
  elle: '',
  otomatik: 'otomatik',
  'agent-oncesi': 'yapay zekâ öncesi',
  'geri-yukleme-oncesi': 'geri yükleme öncesi',
  derleme: 'derleme'
}

function kb(bayt: number, yerel: string): string {
  return `${(bayt / 1024).toLocaleString(yerel, { maximumFractionDigits: 1 })} KB`
}

function boyutOzeti(derleme: BuildMeta, yerel: string, onceki?: BuildMeta): string {
  const parcalar: string[] = []
  const f = derleme.boyut?.flash
  const ram = derleme.boyut?.ram
  if (f) {
    let metin = `Flash %${Math.round((f.kullanilan / f.azami) * 100)}`
    const of = onceki?.boyut?.flash
    if (of && of.kullanilan !== f.kullanilan) {
      const fark = f.kullanilan - of.kullanilan
      metin += ` (${fark > 0 ? '+' : '−'}${kb(Math.abs(fark), yerel)})`
    }
    parcalar.push(metin)
  }
  if (ram) parcalar.push(`RAM %${Math.round((ram.kullanilan / ram.azami) * 100)}`)
  return parcalar.join(' · ')
}

function ortamUyarilari(derleme: BuildMeta, simdikiFqbn: string | null, kurulu: Record<string, string> | null, t: TFonksiyonu): string[] {
  const uyarilar: string[] = []
  if (simdikiFqbn && derleme.fqbn !== simdikiFqbn) uyarilar.push(t('Kart farklı: sürüm {a} için derlenmiş, şu an {b} seçili.', { a: derleme.fqbn, b: simdikiFqbn }))
  if (kurulu) {
    for (const [ad, surum] of Object.entries(derleme.kutuphaneler)) {
      const simdiki = kurulu[ad]
      if (simdiki === undefined) uyarilar.push(t('“{ad}” {surum} kurulu değil.', { ad, surum }))
      else if (simdiki !== surum) uyarilar.push(t('“{ad}” sürümü farklı: {surum} → şu an {simdiki}.', { ad, surum, simdiki }))
    }
  }
  return uyarilar
}

function gorelZaman(ms: number, t: TFonksiyonu, yerel: string): string {
  const sn = Math.max(0, Math.round((Date.now() - ms) / 1000))
  if (sn < 60) return t('şimdi')
  if (sn < 3600) return t('{n} dk önce', { n: Math.floor(sn / 60) })
  if (sn < 86400) return t('{n} sa önce', { n: Math.floor(sn / 3600) })
  if (sn < 86400 * 30) return t('{n} gün önce', { n: Math.floor(sn / 86400) })
  return new Date(ms).toLocaleDateString(yerel)
}

function klasorAdi(yol: string): string {
  return yol.split(/[\\/]/).filter(Boolean).pop() ?? yol
}

type Girdi = { tur: 'etiket' | 'dal'; id: string } | null
type Onay = { tur: 'geri-yukle'; surum: HistoryCommit } | { tur: 'dal-sil'; ad: string } | null

/** Proje sürüm geçmişi: kutusuz hairline zaman çizelgesi, `tabular-nums` Flash/RAM özetleri. */
function HistoryPanel(): ReactElement {
  const { dil, t } = useI18n()
  const yerel = dil === 'en' ? 'en-US' : 'tr-TR'
  const { state, saveAllTabs, reloadSketchFolders, addSketchToWorkspace } = useAppState()
  const { toastGoster } = useToast()
  const proje = state.sketch.activeSketchPath || state.sketch.info?.folderPath || null
  const [liste, setListe] = useState<HistoryListResult | null>(null)
  const [durum, setDurum] = useState<HistoryStatus | null>(null)
  const [mesaj, setMesaj] = useState('')
  const [mesgul, setMesgul] = useState(false)
  const [girdi, setGirdi] = useState<Girdi>(null)
  const [menu, setMenu] = useState<string | null>(null)
  const [girdiDegeri, setGirdiDegeri] = useState('')
  const [onay, setOnay] = useState<Onay>(null)
  const [fark, setFark] = useState<{ baslik: string; dosyalar: HistoryDiffFile[] } | null>(null)
  const [kurulu, setKurulu] = useState<Record<string, string> | null>(null)

  const yenile = useCallback(async (): Promise<void> => {
    if (!proje) {
      setListe(null)
      setDurum(null)
      return
    }
    try {
      const [l, s] = await Promise.all([window.api.history.list(proje), window.api.history.status(proje)])
      setListe(l)
      setDurum(s)
    } catch {
      setListe(null)
      setDurum(null)
    }
  }, [proje])

  const kaydedilmisImza = state.sketch.tabs.map((sekme) => `${sekme.path}:${sekme.savedContent.length}`).join('|')
  useEffect(() => {
    void yenile()
  }, [yenile, kaydedilmisImza])

  const calistir = async (is: () => Promise<void>, hataMetni: string): Promise<void> => {
    setMesgul(true)
    try {
      await is()
    } catch (hata) {
      toastGoster(hata instanceof Error ? hata.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : hataMetni, 'hata')
    } finally {
      setMesgul(false)
      await yenile()
    }
  }

  const surumKaydet = (): Promise<void> =>
    calistir(async () => {
      if (!proje) return
      await saveAllTabs()
      const sonuc = await window.api.history.commit(proje, mesaj)
      if (sonuc) {
        setMesaj('')
        toastGoster(t('Sürüm kaydedildi'), 'basari')
      } else {
        toastGoster(t('Son sürümden bu yana değişiklik yok'), 'bilgi')
      }
    }, t('Sürüm kaydedilemedi'))

  const karsilastir = (baslik: string, a: string, b: string): Promise<void> =>
    calistir(async () => {
      if (!proje) return
      if (b === 'calisma') await saveAllTabs()
      setFark({ baslik, dosyalar: await window.api.history.diff(proje, a, b) })
    }, t('Karşılaştırma yapılamadı'))

  const geriYukle = (s: HistoryCommit): Promise<void> =>
    calistir(async () => {
      if (!proje) return
      const degisen = await window.api.history.restore(proje, s.id)
      await reloadSketchFolders([proje])
      toastGoster(degisen.length ? t('{n} dosya geri yüklendi', { n: degisen.length }) : t('Dosyalar zaten bu sürümde'), degisen.length ? 'basari' : 'bilgi')
    }, t('Geri yüklenemedi'))

  const girdiyiUygula = (): Promise<void> =>
    calistir(async () => {
      if (!proje || !girdi) return
      const ad = girdiDegeri.trim()
      if (!ad) return
      if (girdi.tur === 'etiket') {
        await window.api.history.tag(proje, girdi.id, ad)
      } else {
        await saveAllTabs()
        await window.api.history.createBranch(proje, ad, girdi.id)
        await reloadSketchFolders([proje])
      }
      setGirdi(null)
      setGirdiDegeri('')
    }, t('İşlem tamamlanamadı'))

  const dalDegistir = (ad: string): Promise<void> =>
    calistir(async () => {
      if (!proje) return
      await saveAllTabs()
      await window.api.history.checkout(proje, ad)
      await reloadSketchFolders([proje])
    }, t('Deneme değiştirilemedi'))

  const paketIceAktar = (): Promise<void> =>
    calistir(async () => {
      const klasor = await window.api.history.importPackage()
      if (!klasor) return
      await addSketchToWorkspace(await window.api.sketch.openPath(klasor))
      toastGoster(t('Proje içe aktarıldı, geçmişiyle birlikte çalışma alanına eklendi'), 'basari')
    }, t('Paket içe aktarılamadı'))

  const paketDisaAktar = (): Promise<void> =>
    calistir(async () => {
      if (!proje) return
      await saveAllTabs()
      const dosya = await window.api.history.exportPackage(proje)
      if (dosya) toastGoster(t('Proje paketi kaydedildi'), 'basari')
    }, t('Paket oluşturulamadı'))

  if (!proje) {
    return (
      <div className="flex flex-col gap-3 px-4 py-6">
        <History className="h-5 w-5 text-ink-muted" strokeWidth={1.6} />
        <p className="text-[12px] text-ink-muted">{t('Sürüm geçmişi için önce bir proje açın.')}</p>
        <div>
          <Tus onClick={() => void paketIceAktar()} disabled={mesgul}>
            <PackagePlus className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
            {t('Paket içe aktar (.zip)')}
          </Tus>
        </div>
      </div>
    )
  }

  const degisiklikSayisi = durum?.degisenler.length ?? 0
  const sonSurum = liste?.surumler[0]
  const sonDerlenen = liste?.surumler.find((x) => x.derleme)

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-2 border-b border-hairline px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[12.5px] font-semibold text-ink" title={proje}>
            {klasorAdi(proje)}
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-[11px] tabular-nums text-ink-muted">
            <span className={cn('h-1.5 w-1.5 rounded-full', degisiklikSayisi ? 'bg-status-warn' : 'bg-status-ok')} aria-hidden="true" />
            {degisiklikSayisi ? t('{n} değişiklik', { n: degisiklikSayisi }) : liste?.surumler.length ? t('güncel') : t('kayıt yok')}
          </span>
        </div>
        <input
          value={mesaj}
          onChange={(e) => setMesaj(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !mesgul) void surumKaydet()
          }}
          maxLength={200}
          placeholder={t('Sürüm notu (isteğe bağlı)')}
          className={cn(GIRDI_SINIFI, 'w-full')}
        />
        <div className="flex gap-1.5">
          <Tus tur="birincil" onClick={() => void surumKaydet()} disabled={mesgul}>
            {t('Sürüm kaydet')}
          </Tus>
          <Tus
            onClick={() => sonSurum && void karsilastir(t('Son sürüm ↔ çalışma kopyası'), sonSurum.id, 'calisma')}
            disabled={mesgul || !sonSurum || degisiklikSayisi === 0}
          >
            {t('Değişiklikleri gör')}
          </Tus>
        </div>
        {sonDerlenen && degisiklikSayisi > 0 && (
          <button
            type="button"
            onClick={() => void karsilastir(t('Son derlenen sürüm ↔ çalışma kopyası'), sonDerlenen.id, 'calisma')}
            disabled={mesgul}
            className="inline-flex items-center gap-1 text-left text-[11px] text-accent-text hover:underline disabled:opacity-50"
          >
            <span>{t('Derleme hatası mı aldınız? Son derlenen sürümden bu yana ne değişti')}</span>
            <ArrowRight className="h-3 w-3 shrink-0" />
          </button>
        )}
        {liste && (liste.aktifDal !== 'ana' || liste.dallar.some((d) => d !== 'ana')) && (
          <div
            className={cn(
              'space-y-1.5 rounded-control border px-2.5 py-2 text-[11px]',
              liste.aktifDal !== 'ana' ? 'border-status-warn bg-status-warn-soft' : 'border-hairline bg-inset'
            )}
          >
            <label className="flex items-center gap-1.5 text-ink-secondary">
              {liste.aktifDal !== 'ana' ? t('Deneme') : t('Denemeler')}
              <select
                value={liste.aktifDal}
                disabled={mesgul}
                onChange={(e) => void dalDegistir(e.target.value)}
                className={cn(SECICI_SINIFI, 'h-6 min-w-0 flex-1')}
              >
                {liste.dallar.map((d) => (
                  <option key={d} value={d}>
                    {d === 'ana' ? t('Ana kod') : d}
                  </option>
                ))}
              </select>
            </label>
            {liste.aktifDal !== 'ana' && (
              <>
                <p className="text-ink-muted">{t('Ana kodunuz olduğu gibi duruyor.')}</p>
                <div className="flex gap-1.5">
                  <Tus onClick={() => void dalDegistir('ana')} disabled={mesgul}>
                    {t('Ana koda dön')}
                  </Tus>
                  <Tus tur="tehlike" onClick={() => setOnay({ tur: 'dal-sil', ad: liste.aktifDal })} disabled={mesgul}>
                    {t('Denemeyi sil')}
                  </Tus>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!liste || liste.surumler.length === 0 ? (
          <p className="px-3 py-5 text-[12px] leading-relaxed text-ink-muted">
            {t('Bu proje için henüz sürüm yok. “Sürüm kaydet” ile bugünkü halini saklayın; sonradan değişiklikleri karşılaştırıp istediğiniz sürüme dönebilirsiniz.')}
          </p>
        ) : (
          <ul className="divide-y divide-hairline">
            {liste.surumler.map((s, i) => {
              const onceki = liste.surumler[i + 1]
              const geriYuklenebilir = i > 0 || (durum !== null && durum.degisenler.length > 0)
              const boyut = s.derleme ? boyutOzeti(s.derleme, yerel, liste.surumler.slice(i + 1).find((x) => x.derleme)?.derleme) : ''
              return (
                <li key={s.id} className="group px-3 py-2.5 transition-colors hover:bg-hover">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium text-ink" title={s.mesaj}>
                      {s.mesaj}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-ink-muted">
                      <span className="tabular-nums">{gorelZaman(s.zaman, t, yerel)}</span>
                      {TUR_ETIKETI[s.tur] && <span>· {t(TUR_ETIKETI[s.tur])}</span>}
                      {s.etiketler.map((e) => (
                        <span key={e} className="rounded-[4px] border border-strong bg-elevated px-1.5 font-mono text-[10px] text-ink">
                          {e}
                        </span>
                      ))}
                    </p>
                  </div>
                  {s.derleme && (
                    <p
                      className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-ink-muted"
                      title={`${s.derleme.fqbn}${s.derleme.cekirdek ? ` · ${t('çekirdek')} ${s.derleme.cekirdek.ad} ${s.derleme.cekirdek.surum}` : ''}`}
                    >
                      <span className="flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-status-ok" aria-hidden="true" />
                        {s.derleme.yuklendi ? t('derlendi ve yüklendi') : t('derlendi')}
                      </span>
                      {boyut && <span className="font-mono text-[10.5px] tabular-nums">{boyut}</span>}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1 opacity-75 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <Tus onClick={() => void karsilastir(`${s.mesaj} ↔ ${t('çalışma kopyası')}`, s.id, 'calisma')} disabled={mesgul}>
                      {t('Şu ankiyle karşılaştır')}
                    </Tus>
                    {geriYuklenebilir && (
                      <Tus
                        onClick={() => {
                          setOnay({ tur: 'geri-yukle', surum: s })
                          setKurulu(null)
                          if (s.derleme) {
                            void window.api.arduinoCli
                              .listLibraries()
                              .then((l) => setKurulu(Object.fromEntries(l.map((k) => [k.name, k.version]))))
                              .catch(() => undefined)
                          }
                        }}
                        disabled={mesgul}
                      >
                        {i === 0 ? t('Bu sürüme dön') : t('Geri yükle')}
                      </Tus>
                    )}
                    <Tus
                      onClick={() => setMenu(menu === s.id ? null : s.id)}
                      disabled={mesgul}
                      aria-label={t('Diğer işlemler')}
                      title={t('Diğer işlemler')}
                      aria-expanded={menu === s.id}
                      className="w-7 px-0"
                    >
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </Tus>
                  </div>
                  {menu === s.id && (
                    <ul className="mt-1.5 overflow-hidden rounded-control border border-strong bg-elevated p-1 shadow-popover">
                      {onceki && (
                        <MenuSatiri
                          ad={t('Bu sürümde ne değişti?')}
                          aciklama={t('Bir önceki kayda göre')}
                          onClick={() => {
                            setMenu(null)
                            void karsilastir(`${onceki.mesaj} → ${s.mesaj}`, onceki.id, s.id)
                          }}
                        />
                      )}
                      <MenuSatiri
                        ad={t('İsim ver')}
                        aciklama={t('Sonra kolay bulmak için')}
                        onClick={() => {
                          setMenu(null)
                          setGirdi({ tur: 'etiket', id: s.id })
                          setGirdiDegeri('')
                        }}
                      />
                      <MenuSatiri
                        ad={t('Buradan deneme başlat')}
                        aciklama={t('Çalışan kodunuz bozulmadan deneyin')}
                        onClick={() => {
                          setMenu(null)
                          setGirdi({ tur: 'dal', id: s.id })
                          setGirdiDegeri('')
                        }}
                      />
                      {s.etiketler.map((e) => (
                        <MenuSatiri
                          key={e}
                          ad={t('“{e}” adını kaldır', { e })}
                          onClick={() => {
                            setMenu(null)
                            void calistir(() => window.api.history.untag(proje, e), t('Ad kaldırılamadı'))
                          }}
                        />
                      ))}
                    </ul>
                  )}
                  {girdi?.id === s.id && (
                    <form
                      className="mt-2 flex gap-1.5"
                      onSubmit={(e) => {
                        e.preventDefault()
                        void girdiyiUygula()
                      }}
                    >
                      <input
                        autoFocus
                        value={girdiDegeri}
                        onChange={(e) => setGirdiDegeri(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setGirdi(null)
                        }}
                        maxLength={40}
                        placeholder={girdi.tur === 'etiket' ? t('Ad (ör. sergi-hali)') : t('Denemenin adı (ör. wifi)')}
                        className={cn(GIRDI_SINIFI, 'min-w-0 flex-1')}
                      />
                      <Tus type="submit" tur="birincil" disabled={mesgul || !girdiDegeri.trim()}>
                        {t('Ekle')}
                      </Tus>
                    </form>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="flex shrink-0 gap-1.5 border-t border-hairline px-3 py-2.5">
        <Tus onClick={() => void paketDisaAktar()} disabled={mesgul}>
          <Archive className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
          {t('Paketle (.zip)')}
        </Tus>
        <Tus onClick={() => void paketIceAktar()} disabled={mesgul}>
          <PackagePlus className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
          {t('İçe aktar')}
        </Tus>
      </div>

      {onay?.tur === 'geri-yukle' && (
        <ConfirmModal
          baslik={t('Bu sürüme dönülsün mü?')}
          onayMetni={t('Geri yükle')}
          onOnay={() => {
            const s = onay.surum
            setOnay(null)
            void geriYukle(s)
          }}
          onVazgec={() => setOnay(null)}
        >
          <p>{t('“{ad}” sürümündeki dosyalar çalışma kopyasına yazılacak. Kaydedilmemiş düzenlemeleriniz bu dosyalarda değişebilir.', { ad: onay.surum.mesaj })}</p>
          {onay.surum.derleme && (
            <div className="mt-2 rounded-control border border-hairline bg-inset px-2.5 py-2">
              <p className="text-ink-secondary">{t('Bu sürüm şu ortamla derlenmişti:')}</p>
              <p className="mt-1 font-mono text-[11px] text-ink-muted">
                {onay.surum.derleme.fqbn}
                {onay.surum.derleme.cekirdek?.surum ? ` · ${onay.surum.derleme.cekirdek.ad} ${onay.surum.derleme.cekirdek.surum}` : ''}
              </p>
              {Object.keys(onay.surum.derleme.kutuphaneler).length > 0 && (
                <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                  {Object.entries(onay.surum.derleme.kutuphaneler)
                    .map(([ad, v]) => `${ad} ${v}`)
                    .join(', ')}
                </p>
              )}
              {ortamUyarilari(
                onay.surum.derleme,
                state.arduinoCli.selectedFqbn ? fqbnSecenekleriyle(state.arduinoCli.selectedFqbn, state.settings?.boardOptions?.[temelFqbn(state.arduinoCli.selectedFqbn)]) : null,
                kurulu,
                t
              ).map((u) => (
                <p key={u} className="mt-1 flex items-start gap-1.5 text-status-warn">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{u}</span>
                </p>
              ))}
            </div>
          )}
          <p className="mt-2">{t('Bugünkü hal otomatik olarak “geri yükleme öncesi” kaydıyla saklanır; istediğiniz zaman oradan geri dönebilirsiniz.')}</p>
        </ConfirmModal>
      )}
      {onay?.tur === 'dal-sil' && (
        <ConfirmModal
          baslik={t('“{ad}” denemesi silinsin mi?', { ad: onay.ad })}
          onayMetni={t('Denemeyi sil')}
          tehlikeli
          onOnay={() => {
            const ad = onay.ad
            setOnay(null)
            void calistir(async () => {
              if (!proje) return
              await saveAllTabs()
              await window.api.history.checkout(proje, 'ana')
              await window.api.history.deleteBranch(proje, ad)
              await reloadSketchFolders([proje])
            }, t('Deneme silinemedi'))
          }}
          onVazgec={() => setOnay(null)}
        >
          <p>{t('Önce ana koda dönülür, sonra bu deneme silinir. Denemede yapılan sürümler listeden kaybolur.')}</p>
        </ConfirmModal>
      )}
      {fark && <HistoryDiffModal baslik={fark.baslik} dosyalar={fark.dosyalar} onKapat={() => setFark(null)} />}
    </div>
  )
}

function MenuSatiri({ ad, aciklama, onClick }: { ad: string; aciklama?: string; onClick: () => void }): ReactElement {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="block w-full rounded-[4px] px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:bg-hover"
      >
        {ad}
        {aciklama && <span className="block text-[10.5px] text-ink-muted">{aciklama}</span>}
      </button>
    </li>
  )
}

export default HistoryPanel
