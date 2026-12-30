import { useState, type ReactElement } from 'react'
import { RotateCcw } from 'lucide-react'
import type { Stm32Yedek } from '@shared/types'
import { useToast } from '../../state/ToastContext'
import ConfirmModal from './ConfirmModal'
import { useT } from '../../i18n'

interface Props {
  disabled?: boolean
}

/**
 * STM32 seçiliyken üst çubukta görünen "son Flash yedeğini geri yükle" düğmesi.
 * Yükleme öncesi alınan en yeni yedeği onay sorduktan sonra karta geri yazar.
 */
function Stm32YedekDugmesi({ disabled }: Props): ReactElement {
  const t = useT()
  const { toastGoster } = useToast()
  const [onay, setOnay] = useState<Stm32Yedek | null>(null)
  const [yukleniyor, setYukleniyor] = useState(false)

  const ac = async (): Promise<void> => {
    if (yukleniyor) return
    try {
      const yedekler = await window.api.arduinoCli.stm32Yedekleri()
      if (yedekler.length === 0) {
        toastGoster(t('STM32 yedeği bulunamadı; önce bir yükleme yapın.'), 'bilgi')
        return
      }
      setOnay(yedekler[0])
    } catch {
      toastGoster(t('STM32 yedeği bulunamadı; önce bir yükleme yapın.'), 'hata')
    }
  }

  const geriYukle = (): void => {
    const yedek = onay
    setOnay(null)
    if (!yedek) return
    setYukleniyor(true)
    void window.api.arduinoCli
      .stm32YedekGeriYukle(crypto.randomUUID(), yedek.dosya)
      .then((sonuc) => {
        toastGoster(sonuc.success ? t('STM32 yedeği geri yüklendi.') : t('STM32 yedeği geri yüklenemedi.'), sonuc.success ? 'basari' : 'hata')
        if (sonuc.success) window.dispatchEvent(new Event('cloudide:kart-reset'))
      })
      .catch(() => toastGoster(t('STM32 yedeği geri yüklenemedi.'), 'hata'))
      .finally(() => setYukleniyor(false))
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void ac()}
        disabled={disabled || yukleniyor}
        title={t('Son STM32 Flash yedeğini geri yükle')}
        aria-label={t('Son STM32 Flash yedeğini geri yükle')}
        className="hidden h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[5px] text-ink-muted transition-colors hover:enabled:bg-hover hover:enabled:text-ink disabled:cursor-not-allowed disabled:opacity-40 min-[1180px]:flex"
      >
        <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      </button>
      {onay && (
        <ConfirmModal
          baslik={t('STM32 yedeğini geri yükle')}
          onayMetni={t('Geri Yükle')}
          tehlikeli
          onOnay={geriYukle}
          onVazgec={() => setOnay(null)}
        >
          <p>{t('Son STM32 Flash yedeği karta geri yüklenecek. Karttaki mevcut firmware bu yedekle değiştirilir.')}</p>
          <p className="mt-2 font-mono text-[11px] text-ink">{onay.dosya}</p>
          <p className="text-ink-muted">
            {new Date(onay.olusturma).toLocaleString()} · {Math.round(onay.boyut / 1024)} KB
          </p>
        </ConfirmModal>
      )}
    </>
  )
}

export default Stm32YedekDugmesi
