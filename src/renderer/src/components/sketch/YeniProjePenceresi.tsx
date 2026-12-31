import { useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react'
import { Blocks, Code, X, type LucideIcon } from 'lucide-react'
import { useBasitMod } from '../../hooks/useBasitMod'
import { useT } from '../../i18n'
import { useAppState } from '../../state/AppStateContext'
import { cn } from '../../utils/cn'
import { YENI_PROJE_OLAYI } from '../../utils/yeniProje'
import { useToast } from '../../state/ToastContext'
import TurkBayragi from '../common/TurkBayragi'
import { BrandLogo } from '../common/BrandLogo'

/** Yeni projenin tek girişi: kullanıcı blokla mı yazarak mı kodlayacağını burada seçer */
function YeniProjePenceresi(): ReactElement | null {
  const t = useT()
  const basit = useBasitMod()
  const { newProject, setYeniProjeTuru, state } = useAppState()
  const { toastGoster } = useToast()
  const turkce = state.settings?.kodDili === 'turkce'
  const [acik, setAcik] = useState(false)
  const [hatirla, setHatirla] = useState(false)
  // Gelişmiş modda bir tür seçiliyse pencere hiç açılmadan proje oluşur
  const dogrudanRef = useRef<() => boolean>(() => false)
  dogrudanRef.current = () => {
    const tur = state.settings?.yeniProjeTuru ?? 'sor'
    if (basit || tur === 'sor') return false
    void newProject(tur === 'blok')
    return true
  }
  const [ad, setAd] = useState('')
  const [calisiyor, setCalisiyor] = useState(false)

  useEffect(() => {
    const ac = (): void => {
      if (dogrudanRef.current()) return
      setHatirla(false)
      setAd('')
      setAcik(true)
    }
    window.addEventListener(YENI_PROJE_OLAYI, ac)
    return () => window.removeEventListener(YENI_PROJE_OLAYI, ac)
  }, [])

  if (!acik) return null

  const olustur = async (blok: boolean): Promise<void> => {
    if (calisiyor) return
    setCalisiyor(true)
    // Ad çakışırsa pencere açık kalır
    if (await newProject(blok, ad.trim() || undefined)) {
      setAcik(false)
      if (hatirla && !basit) {
        setYeniProjeTuru(blok ? 'blok' : 'yazi')
        toastGoster(t('Bundan sonra sormadan açılacak. Ayarlar › Genel’den değiştirebilirsin.'), 'bilgi')
      }
    }
    setCalisiyor(false)
  }

  // Enter, moda göre vurgulanan seçeneği açar
  const gonder = (e: FormEvent): void => {
    e.preventDefault()
    void olustur(basit)
  }

  // Yazılı projede hangi derleyicinin çalışacağı kartın kendisinde görünür
  const secenek = (blok: boolean, Ikon: LucideIcon, baslik: string, aciklama: string): ReactElement => (
    <button
      type="button"
      disabled={calisiyor}
      onClick={() => void olustur(blok)}
      className={cn(
        'relative flex flex-col items-start gap-3 overflow-hidden rounded-panel border p-3.5 text-left transition-colors duration-150 hover:border-accent-text disabled:opacity-60',
        blok === basit ? 'border-accent-border bg-accent-soft' : 'border-hairline bg-surface hover:bg-hover'
      )}
    >
      <span
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-control',
          blok === basit ? 'bg-accent text-white' : 'border border-hairline bg-elevated text-ink-secondary'
        )}
      >
        <Ikon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span>
        <span className="block text-[13px] font-semibold text-ink">{baslik}</span>
        <span className="mt-0.5 block text-[11.5px] leading-snug text-ink-secondary">{aciklama}</span>
      </span>
      <span className="mt-auto flex items-center gap-1.5 rounded-full border border-hairline bg-elevated py-0.5 pl-1.5 pr-2 text-[10.5px] font-semibold text-ink">
        {blok || turkce ? <TurkBayragi className="h-2.5 w-[15px]" /> : <BrandLogo id="arduino" size={14} className="text-[#00979d]" />}
        {blok || turkce ? t('Türkçe derleme') : 'Arduino C++'}
      </span>
      {(blok || turkce) && <TurkBayragi className="pointer-events-none absolute -right-3 -top-1 h-12 w-[72px] rotate-6 rounded-[6px] opacity-[0.16] shadow-none" />}
    </button>
  )

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/50 p-4"
      onClick={() => setAcik(false)}
      onKeyDown={(e) => e.key === 'Escape' && setAcik(false)}
    >
      <form
        role="dialog"
        aria-label={t('Yeni proje')}
        onSubmit={gonder}
        onClick={(e) => e.stopPropagation()}
        className="w-[440px] max-w-full rounded-[10px] border border-strong bg-elevated p-4 shadow-popover"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-ink">{t('Yeni proje')}</h2>
          <button
            type="button"
            onClick={() => setAcik(false)}
            aria-label={t('Kapat')}
            title={t('Kapat')}
            className="flex h-6 w-6 items-center justify-center rounded-control text-ink-muted hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>
        <input
          autoFocus
          value={ad}
          onChange={(e) => setAd(e.target.value)}
          maxLength={60}
          aria-label={t('Proje adı')}
          placeholder={t('Proje adı (boş bırakırsan otomatik)')}
          className="mt-3 w-full rounded-control border border-hairline bg-canvas px-2.5 py-1.5 text-[12.5px] text-ink outline-none placeholder:text-ink-muted focus:border-accent-border"
        />
        <p className="mb-2 mt-3 text-[12px] font-medium text-ink-secondary">{t('Nasıl kodlamak istersin?')}</p>
        <div className="grid grid-cols-2 gap-2">
          {secenek(true, Blocks, t('Bloklarla'), t('Blokları sürükleyip birleştir'))}
          {secenek(false, Code, t('Yazarak'), turkce ? t('Türkçe komutlarla yaz') : t('Arduino C++ ile yaz'))}
        </div>
        {!basit && (
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-[12px] text-ink-secondary">
            <input type="checkbox" checked={hatirla} onChange={(e) => setHatirla(e.target.checked)} className="h-3.5 w-3.5 accent-[var(--accent)]" />
            {t('Bir daha sorma, seçtiğim türü aç')}
          </label>
        )}
        <p className="mt-2.5 text-[11px] text-ink-muted">{t('Blok projesinde sonradan yazılı görünüme geçebilirsin.')}</p>
      </form>
    </div>
  )
}

export default YeniProjePenceresi
