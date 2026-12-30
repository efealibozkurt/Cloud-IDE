import { useEffect, useRef, useState, type ReactElement } from 'react'
import { Cpu, Loader2 } from 'lucide-react'
import { STM32_CORE_ID } from '@shared/stm32'
import { useAppState } from '../../state/AppStateContext'
import { useToast } from '../../state/ToastContext'
import { Tus } from './Tus'
import { useT } from '../../i18n'

/**
 * STM32F407 seçili ama STM32duino çekirdeği kurulu değilse üstte çıkan kurulum şeridi.
 * Kullanıcı tek tıkla kurar; kurulum sırasında canlı satır ve iptal düğmesi gösterilir.
 */
function Stm32CekirdekBandi(): ReactElement | null {
  const t = useT()
  const { toastGoster } = useToast()
  const { state, refreshPlatforms } = useAppState()
  const { platforms, selectedFqbn, busy } = state.arduinoCli
  const [kuruluyor, setKuruluyor] = useState(false)
  const [satir, setSatir] = useState('')
  const [hata, setHata] = useState('')
  const operasyonRef = useRef<string | null>(null)
  const iptalRef = useRef(false)

  const stm32Secili = Boolean(selectedFqbn && /^STMicroelectronics:stm32:/i.test(selectedFqbn))
  const stm32Kurulu = platforms.some((p) => p.id === STM32_CORE_ID && Boolean(p.installedVersion))

  useEffect(() => {
    return window.api.arduinoCli.onOperationEvent((olay) => {
      if (olay.kind !== 'installCore' || olay.operationId !== operasyonRef.current || olay.phase !== 'log' || !olay.message) return
      setSatir(olay.message.trim().slice(0, 120))
    })
  }, [])

  if (!stm32Secili || stm32Kurulu) return null

  const kur = async (): Promise<void> => {
    const operationId = crypto.randomUUID()
    operasyonRef.current = operationId
    iptalRef.current = false
    setKuruluyor(true)
    setSatir('')
    setHata('')
    try {
      await window.api.arduinoCli.installCore(STM32_CORE_ID, operationId)
      await refreshPlatforms()
      toastGoster(t('STM32duino çekirdeği kuruldu.'), 'basari')
    } catch (e) {
      if (!iptalRef.current) {
        const mesaj = e instanceof Error ? e.message : String(e)
        setHata(mesaj)
        toastGoster(t('STM32 çekirdeği kurulamadı: {hata}', { hata: mesaj }), 'hata')
      }
    } finally {
      if (operasyonRef.current === operationId) {
        operasyonRef.current = null
        setKuruluyor(false)
      }
    }
  }

  const iptal = (): void => {
    if (!operasyonRef.current) return
    iptalRef.current = true
    void window.api.arduinoCli.cancelOperation(operasyonRef.current)
  }

  return (
    <div role="status" className="flex shrink-0 items-center gap-3 border-b border-accent-border bg-accent-soft px-3.5 py-1.5 text-[12px]">
      {kuruluyor ? (
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent-text" aria-hidden="true" />
      ) : (
        <Cpu className="h-3.5 w-3.5 shrink-0 text-accent-text" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1 text-ink-secondary">
        {kuruluyor ? (
          <>
            <span className="font-medium text-ink">{t('STM32duino çekirdeği kuruluyor…')}</span>{' '}
            <span className="text-ink-muted">{satir || t('Paket listesi hazırlanıyor…')}</span>
          </>
        ) : hata ? (
          <span className="text-status-err">{t('STM32 çekirdeği kurulamadı: {hata}', { hata })}</span>
        ) : (
          <span>{t('STM32F407 seçildi; derleme için STM32duino çekirdeği kurulu değil.')}</span>
        )}
      </div>
      {kuruluyor ? (
        <Tus tur="hayalet" onClick={iptal}>
          {t('İptal')}
        </Tus>
      ) : (
        <Tus tur="birincil" onClick={() => void kur()} disabled={busy}>
          {t('STM32 çekirdeğini kur')}
        </Tus>
      )}
    </div>
  )
}

export default Stm32CekirdekBandi
