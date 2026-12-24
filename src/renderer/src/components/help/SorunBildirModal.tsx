import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { motion } from 'motion/react'
import { X } from 'lucide-react'
import { temelFqbn } from '@shared/boardFqbn'
import { raporuBicimle, type RaporSecimleri } from '@shared/tanilama'
import type { TanilamaVerisi } from '@shared/types'
import { useAppState } from '../../state/AppStateContext'
import { useSerialStatus } from '../../state/SerialContext'
import { useToast } from '../../state/ToastContext'
import { arayuzGunluguAl } from '../../utils/arayuzGunlugu'
import { Tus } from '../common/Tus'
import { Alert } from '../ui/Alert'
import { useI18n } from '../../i18n'

const SECENEKLER: Array<{ id: keyof RaporSecimleri; ad: string; aciklama: string }> = [
  { id: 'sistem', ad: 'Sistem bilgisi', aciklama: 'Uygulama ve işletim sistemi sürümü, arduino-cli sürümü, temel ayarlar' },
  { id: 'kart', ad: 'Seçili kart ve kart ayarları', aciklama: 'Örn. arduino:avr:nano ve işlemci seçeneği' },
  { id: 'paketler', ad: 'Kurulu kart paketleri ve kütüphaneler', aciklama: 'Yalnızca ad ve sürüm listesi' },
  { id: 'derleme', ad: 'Son derleme sonucu', aciklama: 'Hata satırları ve çıktının son kısmı (uzun komut satırları ayıklanır)' },
  { id: 'gunluk', ad: 'Uygulama günlüğü', aciklama: 'Son uyarı ve hata satırları' },
  { id: 'kod', ad: 'Açık dosyanın kodu', aciklama: 'İlk 250 satır. Kodunuz özel ise kapalı bırakın' }
]

function SorunBildirModal({ onClose }: { onClose: () => void }): ReactElement {
  const { t, dil } = useI18n()
  const { state } = useAppState()
  const { status: serialStatus } = useSerialStatus()
  const { toastGoster } = useToast()
  const [aciklama, setAciklama] = useState('')
  const [secimler, setSecimler] = useState<RaporSecimleri>({ sistem: true, kart: true, paketler: true, derleme: true, gunluk: true, kod: false })
  const [veri, setVeri] = useState<TanilamaVerisi | null>(null)
  const [hata, setHata] = useState(false)
  const [mesgul, setMesgul] = useState(false)

  useEffect(() => {
    let iptal = false
    window.api.diagnostics
      .collect()
      .then((v) => !iptal && setVeri(v))
      .catch(() => !iptal && setHata(true))
    return () => {
      iptal = true
    }
  }, [])

  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [onClose])

  const fqbn = state.arduinoCli.selectedFqbn
  const aktifSekme = state.sketch.tabs.find((sekme) => sekme.path === state.sketch.activeTabPath) ?? null
  const ayarlar = state.settings

  const rapor = useMemo(() => {
    if (!veri) return ''
    const hatalar = state.build.errors
    return raporuBicimle(
      {
        sistem: veri.sistem,
        aciklama,
        kart: fqbn ? { fqbn: temelFqbn(fqbn), secenekler: ayarlar?.boardOptions?.[temelFqbn(fqbn)] } : null,
        ayarlar: {
          'Yapay zekâ sağlayıcı': ayarlar?.selectedAiProvider,
          Model: ayarlar?.selectedAiProvider ? ayarlar.selectedModelPerProvider?.[ayarlar.selectedAiProvider] : undefined,
          'Değişiklik izni': ayarlar?.agentPermissionMode,
          'Otomatik derleme': ayarlar?.agentAutoCompile,
          'Yerel araç biçimi': ayarlar?.localToolMode,
          Baud: state.arduinoCli.selectedBaud,
          Port: state.arduinoCli.selectedPort,
          'Seri port açık': serialStatus.portlar.length
        },
        derleme: {
          basarili: state.build.boyut ? true : hatalar.some((h) => h.tur === 'error') ? false : null,
          hatalar: hatalar.map((h) => ({ dosya: h.dosya, satir: h.satir, tur: h.tur, mesaj: h.mesaj })),
          cikti: state.build.log
        },
        arayuzGunlugu: arayuzGunluguAl(),
        kod: aktifSekme ? { dosya: aktifSekme.path, icerik: aktifSekme.content } : null,
        secimler,
        zaman: new Date().toISOString()
      },
      veri.temizleme
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [veri, aciklama, secimler])

  const kopyala = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(rapor)
      toastGoster(t('Rapor panoya kopyalandı'), 'basari')
    } catch {
      toastGoster(t('Panoya kopyalanamadı. Raporu dosya olarak kaydedin.'), 'hata')
    }
  }

  const kaydet = async (): Promise<void> => {
    setMesgul(true)
    try {
      const yol = await window.api.diagnostics.saveReport(rapor)
      if (yol) toastGoster(t('Rapor kaydedildi'), 'basari')
    } catch {
      toastGoster(t('Rapor kaydedilemedi'), 'hata')
    } finally {
      setMesgul(false)
    }
  }

  const githubdaAc = async (): Promise<void> => {
    setMesgul(true)
    try {
      const baslik = aciklama.trim().split(/\r?\n/)[0].slice(0, 80) || 'Sorun bildirimi'
      await navigator.clipboard.writeText(rapor).catch(() => undefined)
      await window.api.diagnostics.openIssue(baslik, rapor)
      toastGoster(t('GitHub açıldı. Tam rapor panoda; sayfa kısaltılmış olabilir, eksikse yapıştırın.'), 'bilgi')
    } catch {
      toastGoster(t('GitHub açılamadı'), 'hata')
    } finally {
      setMesgul(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="cloud-modal-scrim fixed inset-0 z-[75] flex items-center justify-center p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label={t('Sorun bildir')}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-modal border border-strong bg-surface shadow-modal"
      >
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-hairline bg-chrome px-5">
          <h2 className="text-[14px] font-semibold tracking-[-0.015em] text-ink">{t('Sorun bildir')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Kapat')}
            className="flex h-7 w-7 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-[12px]">
          <label className="block font-medium text-ink">
            {t('Ne oldu? Ne bekliyordunuz?')}
            <textarea
              value={aciklama}
              onChange={(e) => setAciklama(e.target.value)}
              rows={4}
              maxLength={4000}
              placeholder={t('Örn. ESP32\'ye yüklerken "Connecting..." yazıp duruyor.\nAdımlar: 1) kartı seçtim 2) Yükle\'ye bastım')}
              className="mt-1.5 block w-full resize-y rounded-control border border-hairline bg-inset px-3 py-2 text-[12px] font-normal leading-relaxed text-ink outline-none placeholder:text-ink-muted focus:border-accent-text"
            />
          </label>

          <div className="mt-4">
            <p className="mb-2 font-semibold text-ink">{t('Rapora eklenecekler')}</p>
            <ul className="divide-y divide-hairline border-y border-hairline">
              {SECENEKLER.map((o) => (
                <li key={o.id}>
                  <label className="flex cursor-pointer items-start gap-2.5 py-2 text-ink-secondary hover:text-ink">
                    <input
                      type="checkbox"
                      checked={secimler[o.id]}
                      onChange={(e) => setSecimler((s) => ({ ...s, [o.id]: e.target.checked }))}
                      className="mt-0.5 accent-accent"
                    />
                    <span>
                      <span className="font-medium text-ink">{t(o.ad)}</span>
                      <span className="block text-[11px] text-ink-muted">{t(o.aciklama)}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>

          <Alert tur="info" className="mt-4">
            {t("Raporda API anahtarları, parolalar, e-posta, IP adresi ve kullanıcı adınız otomatik gizlenir. Hiçbir şey kendiliğinden gönderilmez: aşağıda tamamını görür, sonra kopyalar, kaydeder ya da GitHub'da sorun olarak açarsınız.")}
          </Alert>

          <details className="mt-4" open>
            <summary className="cursor-pointer font-medium text-ink">
              {t('Raporun önizlemesi')} {rapor ? `(${t('{n} karakter', { n: rapor.length.toLocaleString(dil === 'en' ? 'en-US' : 'tr-TR') })})` : ''}
            </summary>
            {hata ? (
              <p className="mt-2 text-status-err">{t('Sistem bilgisi toplanamadı. Yine de açıklamanızı kopyalayabilirsiniz.')}</p>
            ) : (
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-panel border border-hairline bg-codeblock p-3 font-mono text-[11px] leading-relaxed text-ink-secondary">
                {rapor || t('Hazırlanıyor…')}
              </pre>
            )}
          </details>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-hairline bg-chrome px-5 py-3">
          <Tus onClick={() => void kopyala()} disabled={!rapor || mesgul}>
            {t('Panoya kopyala')}
          </Tus>
          <Tus onClick={() => void kaydet()} disabled={!rapor || mesgul}>
            {t('Dosya olarak kaydet')}
          </Tus>
          <Tus tur="birincil" onClick={() => void githubdaAc()} disabled={!rapor || mesgul}>
            {t("GitHub'da sorun aç")}
          </Tus>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default SorunBildirModal
