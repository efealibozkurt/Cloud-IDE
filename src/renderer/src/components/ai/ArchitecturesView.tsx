import { useState, useEffect, type ReactElement } from 'react'
import { Plus, RotateCcw, Trash2, X } from 'lucide-react'
import type { BoardProfileInfo, BoardModelVariant } from '@shared/types'
import { kartGorseli, kartRengi } from '../../utils/boardImages'
import BoardThumb from '../common/BoardThumb'
import { BrandLogo } from '../common/BrandLogo'
import { Tus } from '../common/Tus'
import { cevir, useT } from '../../i18n'
import { VoltageIcon, QuartzIcon, CpuIcon, MemoryIcon } from './skillsIcons'
import { cn } from '../../utils/cn'

const girdiSinifi =
  'w-full rounded-control border border-hairline bg-inset px-2.5 py-1.5 text-[12px] text-ink placeholder:text-ink-muted transition-[border-color] duration-150 focus:border-accent-text'
const metinButonu = 'text-[11.5px] font-medium text-accent-text transition-opacity hover:opacity-80'

function familyBrandId(family: string): string | null {
  const k = family.toLowerCase()
  if (k === 'avr' || k.includes('arduino')) return 'arduino'
  if (k.includes('esp')) return 'espressif'
  if (k.includes('rp2040') || k.includes('raspberry')) return 'raspberrypi'
  return null
}

function Bolum({
  baslik,
  aciklama,
  sayac,
  sag,
  children
}: {
  baslik: string
  aciklama?: string
  sayac?: number
  sag?: ReactElement
  children: ReactElement | ReactElement[]
}): ReactElement {
  return (
    <section className="border-t border-hairline px-6 py-5 first:border-t-0">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{baslik}</h3>
            {sayac !== undefined && (
              <span className="font-mono text-[11px] tabular-nums text-ink-muted">{sayac}</span>
            )}
          </div>
          {aciklama && <p className="mt-0.5 text-[11.5px] text-ink-muted">{aciklama}</p>}
        </div>
        {sag}
      </div>
      {children}
    </section>
  )
}

function EkleSatiri({
  deger,
  onDegisim,
  onEkle,
  placeholder
}: {
  deger: string
  onDegisim: (v: string) => void
  onEkle: () => void
  placeholder: string
}): ReactElement {
  const t = useT()
  return (
    <div className="mt-3 flex gap-2">
      <input
        value={deger}
        onChange={(e) => onDegisim(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onEkle()
        }}
        placeholder={placeholder}
        className={girdiSinifi}
      />
      <Tus onClick={onEkle} disabled={!deger.trim()}>
        <Plus className="h-3.5 w-3.5" strokeWidth={2} />
        {t('Ekle')}
      </Tus>
    </div>
  )
}

/**
 * İki bölmeli donanım profili denetçisi:
 * solda resmi marka SVG'li kart aileleri listesi, sağda sakin veri sayfası (datasheet).
 */
export function ArchitecturesView({
  profiles,
  activeFamily,
  activeBoardName,
  onRefresh
}: {
  profiles: BoardProfileInfo[]
  activeFamily: string
  activeBoardName?: string
  onRefresh?: () => Promise<void>
}): ReactElement {
  const t = useT()
  const [selectedFamily, setSelectedFamily] = useState<string>(activeFamily || profiles[0]?.family || 'deneyap')
  const currentProfile = profiles.find((p) => p.family.toLowerCase() === selectedFamily.toLowerCase()) || profiles[0]

  const [selectedModelId, setSelectedModelId] = useState<string>(
    currentProfile?.selectedModelId || currentProfile?.models?.[0]?.id || ''
  )

  useEffect(() => {
    if (currentProfile) {
      const match = currentProfile.models?.find((m) => m.id === selectedModelId)
      if (!match) setSelectedModelId(currentProfile.selectedModelId || currentProfile.models?.[0]?.id || '')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFamily, currentProfile])

  const currentModel: BoardModelVariant =
    currentProfile?.models?.find((m) => m.id === selectedModelId) ||
    currentProfile?.models?.[0] || {
      id: 'default',
      name: currentProfile?.name || cevir('Varsayılan model'),
      voltage: currentProfile?.voltage || '3.3V',
      clockSpeed: currentProfile?.clockSpeed || '240 MHz',
      architecture: currentProfile?.architecture || 'ESP32',
      flashRam: currentProfile?.flashRam || '4MB Flash',
      features: currentProfile?.features || [],
      pins: currentProfile?.pins || [],
      rules: currentProfile?.rules || []
    }

  const [newPinInput, setNewPinInput] = useState('')
  const [editingPinIdx, setEditingPinIdx] = useState<number | null>(null)
  const [editingPinVal, setEditingPinVal] = useState('')
  const [isBatchPinMode, setIsBatchPinMode] = useState(false)
  const [batchPinText, setBatchPinText] = useState('')

  const [isEditingSpecs, setIsEditingSpecs] = useState(false)
  const [specVoltage, setSpecVoltage] = useState('')
  const [specClock, setSpecClock] = useState('')
  const [specArch, setSpecArch] = useState('')
  const [specFlashRam, setSpecFlashRam] = useState('')

  const [newFeatureInput, setNewFeatureInput] = useState('')
  const [newRuleInput, setNewRuleInput] = useState('')

  const [isAddingModel, setIsAddingModel] = useState(false)
  const [newModelName, setNewModelName] = useState('')
  const [newModelArch, setNewModelArch] = useState('')
  const [newModelVoltage, setNewModelVoltage] = useState('3.3V')
  const [newModelClock, setNewModelClock] = useState('240 MHz')
  const [newModelFlashRam, setNewModelFlashRam] = useState('4MB Flash / 520KB SRAM')
  const [newModelPinsText, setNewModelPinsText] = useState('')
  const [newModelFeaturesText, setNewModelFeaturesText] = useState('')

  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const showToast = (msg: string): void => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 2600)
  }

  const saveCurrentModel = async (updatedModel: BoardModelVariant): Promise<void> => {
    try {
      await window.api.skills.saveBoardModel(currentProfile.family, updatedModel)
      showToast(t('Kaydedildi'))
      if (onRefresh) await onRefresh()
    } catch (err) {
      console.error('Model kaydedilemedi:', err)
      showToast(t('Kaydedilemedi'))
    }
  }

  const handleAddPin = async (): Promise<void> => {
    const pin = newPinInput.trim()
    if (!pin) return
    setNewPinInput('')
    if (currentModel.pins.includes(pin)) return
    await saveCurrentModel({ ...currentModel, pins: [...currentModel.pins, pin], isCustom: true })
  }

  const handleDeletePin = async (index: number): Promise<void> => {
    await saveCurrentModel({ ...currentModel, pins: currentModel.pins.filter((_, idx) => idx !== index), isCustom: true })
  }

  const handleSavePinEdit = async (index: number): Promise<void> => {
    const val = editingPinVal.trim()
    setEditingPinIdx(null)
    setEditingPinVal('')
    if (!val) return
    const updatedPins = [...currentModel.pins]
    updatedPins[index] = val
    await saveCurrentModel({ ...currentModel, pins: updatedPins, isCustom: true })
  }

  const handleOpenBatchPin = (): void => {
    setBatchPinText(currentModel.pins.join(', '))
    setIsBatchPinMode(true)
  }

  const handleSaveBatchPin = async (): Promise<void> => {
    const parsed = batchPinText
      .split(/[\n,]+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0)
    setIsBatchPinMode(false)
    await saveCurrentModel({ ...currentModel, pins: parsed, isCustom: true })
  }

  const handleOpenEditSpecs = (): void => {
    setSpecVoltage(currentModel.voltage || currentProfile.voltage)
    setSpecClock(currentModel.clockSpeed || currentProfile.clockSpeed)
    setSpecArch(currentModel.architecture || currentProfile.architecture)
    setSpecFlashRam(currentModel.flashRam || currentProfile.flashRam)
    setIsEditingSpecs(true)
  }

  const handleSaveSpecs = async (): Promise<void> => {
    setIsEditingSpecs(false)
    await saveCurrentModel({
      ...currentModel,
      voltage: specVoltage.trim(),
      clockSpeed: specClock.trim(),
      architecture: specArch.trim(),
      flashRam: specFlashRam.trim(),
      isCustom: true
    })
  }

  const handleAddFeature = async (): Promise<void> => {
    const feat = newFeatureInput.trim()
    if (!feat) return
    setNewFeatureInput('')
    await saveCurrentModel({ ...currentModel, features: [...(currentModel.features || []), feat], isCustom: true })
  }

  const handleDeleteFeature = async (index: number): Promise<void> => {
    await saveCurrentModel({ ...currentModel, features: (currentModel.features || []).filter((_, i) => i !== index), isCustom: true })
  }

  const handleAddRule = async (): Promise<void> => {
    const rule = newRuleInput.trim()
    if (!rule) return
    setNewRuleInput('')
    await saveCurrentModel({ ...currentModel, rules: [...(currentModel.rules || []), rule], isCustom: true })
  }

  const handleDeleteRule = async (index: number): Promise<void> => {
    await saveCurrentModel({ ...currentModel, rules: (currentModel.rules || []).filter((_, i) => i !== index), isCustom: true })
  }

  const handleOpenAddModel = (): void => {
    setNewModelName('')
    setNewModelArch(currentModel.architecture || '')
    setNewModelVoltage(currentModel.voltage || '3.3V')
    setNewModelClock(currentModel.clockSpeed || '240 MHz')
    setNewModelFlashRam(currentModel.flashRam || '4MB Flash / 520KB SRAM')
    setNewModelPinsText(currentModel.pins.join(', '))
    setNewModelFeaturesText((currentModel.features || []).join('\n'))
    setIsAddingModel(true)
  }

  const handleSaveNewModel = async (): Promise<void> => {
    if (!newModelName.trim()) return
    const newId = `${currentProfile.family}_${Date.now()}`
    const pins = newModelPinsText.split(/[\n,]+/).map((p) => p.trim()).filter((p) => p.length > 0)
    const features = newModelFeaturesText.split('\n').map((f) => f.trim()).filter((f) => f.length > 0)
    const newVariant: BoardModelVariant = {
      id: newId,
      name: newModelName.trim(),
      architecture: newModelArch.trim() || currentProfile.architecture,
      voltage: newModelVoltage.trim() || currentProfile.voltage,
      clockSpeed: newModelClock.trim() || currentProfile.clockSpeed,
      flashRam: newModelFlashRam.trim() || currentProfile.flashRam,
      pins: pins.length > 0 ? pins : ['D0', 'D1', 'A0', 'LED_BUILTIN'],
      features: features.length > 0 ? features : [cevir('Özel kullanıcı kartı')],
      rules: [cevir('Bu model \'{ad}\' kullanıcı tarafından eklenmiştir.', { ad: newModelName.trim() }), cevir('Pin haritasında tanımlı isimleri kullan.')],
      isCustom: true
    }
    await window.api.skills.addBoardModel(currentProfile.family, newVariant)
    setSelectedModelId(newId)
    setIsAddingModel(false)
    showToast(t("'{ad}' eklendi", { ad: newModelName.trim() }))
    if (onRefresh) await onRefresh()
  }

  const handleResetToDefault = async (): Promise<void> => {
    if (!window.confirm(t("'{ad}' modeli fabrika ayarlarına döndürülsün mü?", { ad: currentModel.name }))) return
    await window.api.skills.resetBoardModel(currentProfile.family, currentModel.id)
    showToast(t('Varsayılana döndürüldü'))
    if (onRefresh) await onRefresh()
  }

  const handleDeleteCurrentModel = async (): Promise<void> => {
    if (!window.confirm(t("'{ad}' modeli silinsin mi?", { ad: currentModel.name }))) return
    await window.api.skills.deleteBoardModel(currentProfile.family, currentModel.id)
    showToast(t('Model silindi'))
    if (onRefresh) await onRefresh()
  }

  if (!currentProfile) {
    return <div className="flex h-full items-center justify-center text-[12px] text-ink-muted">{t('Kart profili bulunamadı.')}</div>
  }

  const ozellikler: Array<{ ad: string; deger: string; ikon: typeof VoltageIcon }> = [
    { ad: t('Mantık voltajı'), deger: currentModel.voltage || currentProfile.voltage, ikon: VoltageIcon },
    { ad: t('Saat hızı'), deger: currentModel.clockSpeed || currentProfile.clockSpeed, ikon: QuartzIcon },
    { ad: t('Mimari'), deger: currentModel.architecture || currentProfile.architecture, ikon: CpuIcon },
    { ad: t('Bellek'), deger: currentModel.flashRam || currentProfile.flashRam, ikon: MemoryIcon }
  ]
  const silinebilir = currentModel.isCustom && (currentProfile.models?.length || 0) > 1
  const modeller = currentProfile.models || []

  return (
    <div className="relative flex h-full min-h-0">
      {/* Sol bölme: Kart aileleri */}
      <aside className="flex w-56 shrink-0 flex-col border-r border-hairline bg-chrome">
        <div className="border-b border-hairline px-3.5 py-2.5 text-[11px] font-medium text-ink-muted">
          {t('Kart ailesi')}
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-hairline overflow-y-auto">
          {profiles.map((p) => {
            const secili = p.family.toLowerCase() === currentProfile.family.toLowerCase()
            const aktifAile = p.family.toLowerCase() === activeFamily.toLowerCase()
            const bId = familyBrandId(p.family)
            return (
              <li key={p.family}>
                <button
                  type="button"
                  onClick={() => setSelectedFamily(p.family)}
                  className={cn(
                    'relative flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-hover',
                    secili && 'secili-satir'
                  )}
                >
                  {secili && <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-r bg-accent" />}
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-control border border-hairline bg-elevated text-ink-secondary">
                    {bId ? (
                      <BrandLogo id={bId} size={14} className={secili ? 'text-accent-text' : 'text-ink-secondary'} />
                    ) : (
                      <CpuIcon className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className={cn('truncate text-[12.5px]', secili ? 'font-semibold text-ink' : 'font-medium text-ink-secondary')}>
                        {p.name}
                      </span>
                      {aktifAile && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-status-ok" title={t('seçili kart')} />
                      )}
                    </span>
                    <span className="block truncate font-mono text-[11px] tabular-nums text-ink-muted">
                      {p.models?.length || 1} · {p.voltage}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </aside>

      {/* Sağ bölme: Seçili kart veri sayfası */}
      <div className="min-w-0 flex-1 overflow-y-auto bg-canvas">
        <div className="flex flex-wrap items-center gap-4 border-b border-hairline px-6 py-5">
          <BoardThumb
            src={kartGorseli({ name: currentModel.name, fqbn: currentModel.fqbnMatch?.[0] })}
            renk={kartRengi({ name: `${currentProfile.name} ${currentModel.name}`, fqbn: currentModel.fqbnMatch?.[0] })}
            genislik={78}
            alt={currentModel.name}
          />
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-display text-[19px] font-semibold tracking-[-0.02em] text-ink">
              {currentModel.name}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-ink-muted">
              {currentProfile.name}
              {currentModel.isCustom ? ` · ${t('Özelleştirildi')}` : ''}
              {activeBoardName ? ` · ${t('Derleme için seçili kart: {ad}. Burada yaptığınız değişiklikler yapay zekânın kod yazarken kullandığı bilgiyi etkiler.', { ad: activeBoardName }).split('.')[0]}` : ''}
            </p>
            {modeller.length > 1 && (
              <div className="mt-2.5 flex items-center gap-2">
                <label className="sr-only" htmlFor="arch-model-select">{t('Model')}</label>
                <select
                  id="arch-model-select"
                  value={currentModel.id}
                  onChange={(e) => setSelectedModelId(e.target.value)}
                  className={cn(girdiSinifi, 'w-auto min-w-[200px] py-1 text-[11.5px]')}
                >
                  {modeller.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                      {m.isCustom ? ' •' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Tus onClick={handleOpenAddModel}>
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              {t('Yeni model')}
            </Tus>
            <Tus onClick={handleResetToDefault} title={t('Bu modeli fabrika ayarlarına döndürür')}>
              <RotateCcw className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.8} />
              {t('Sıfırla')}
            </Tus>
            {silinebilir && (
              <Tus tur="tehlike" onClick={handleDeleteCurrentModel} aria-label={t('Sil')}>
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
              </Tus>
            )}
          </div>
        </div>

        <Bolum
          baslik={t('Özellikler')}
          sag={
            isEditingSpecs ? undefined : (
              <button type="button" onClick={handleOpenEditSpecs} className={metinButonu}>
                {t('Düzenle')}
              </button>
            )
          }
        >
          {isEditingSpecs ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-[11.5px] text-ink-muted">
                  {t('Mantık voltajı')}
                  <input value={specVoltage} onChange={(e) => setSpecVoltage(e.target.value)} className={cn(girdiSinifi, 'mt-1')} />
                </label>
                <label className="text-[11.5px] text-ink-muted">
                  {t('Saat hızı')}
                  <input value={specClock} onChange={(e) => setSpecClock(e.target.value)} className={cn(girdiSinifi, 'mt-1')} />
                </label>
                <label className="text-[11.5px] text-ink-muted">
                  {t('Mimari')}
                  <input value={specArch} onChange={(e) => setSpecArch(e.target.value)} className={cn(girdiSinifi, 'mt-1')} />
                </label>
                <label className="text-[11.5px] text-ink-muted">
                  {t('Bellek')}
                  <input value={specFlashRam} onChange={(e) => setSpecFlashRam(e.target.value)} className={cn(girdiSinifi, 'mt-1')} />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <Tus onClick={() => setIsEditingSpecs(false)}>{t('Vazgeç')}</Tus>
                <Tus tur="birincil" onClick={() => void handleSaveSpecs()}>
                  {t('Kaydet')}
                </Tus>
              </div>
            </div>
          ) : (
            <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {ozellikler.map((o) => {
                const Ikon = o.ikon
                return (
                  <div
                    key={o.ad}
                    className="rounded-panel border border-hairline bg-surface px-3 py-2.5"
                  >
                    <dt className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                      <Ikon className="h-3.5 w-3.5 text-ink-muted" />
                      <span className="truncate">{o.ad}</span>
                    </dt>
                    <dd className="mt-1.5 truncate font-mono text-[11.5px] font-semibold tabular-nums text-ink" title={o.deger}>
                      {o.deger || '–'}
                    </dd>
                  </div>
                )
              })}
            </dl>
          )}
        </Bolum>

        <Bolum
          baslik={t('Pinler')}
          sayac={currentModel.pins.length}
          aciklama={t('Yapay zekâ kod yazarken yalnızca bu isimleri kullanır.')}
          sag={
            isBatchPinMode ? undefined : (
              <button type="button" onClick={handleOpenBatchPin} className={metinButonu}>
                {t('Toplu düzenle')}
              </button>
            )
          }
        >
          {isBatchPinMode ? (
            <div className="space-y-2">
              <textarea
                value={batchPinText}
                onChange={(e) => setBatchPinText(e.target.value)}
                rows={4}
                placeholder={t('Pinleri virgül veya satır ile ayırın')}
                className={cn(girdiSinifi, 'font-mono leading-relaxed')}
              />
              <div className="flex justify-end gap-2">
                <Tus onClick={() => setIsBatchPinMode(false)}>{t('Vazgeç')}</Tus>
                <Tus tur="birincil" onClick={() => void handleSaveBatchPin()}>
                  {t('Kaydet')}
                </Tus>
              </div>
            </div>
          ) : (
            <>
              <ul className="flex flex-wrap gap-1.5">
                {currentModel.pins.length === 0 && <li className="text-[12px] text-ink-muted">{t('Henüz pin tanımlı değil.')}</li>}
                {currentModel.pins.map((pin, idx) => (
                  <li
                    key={`${pin}-${idx}`}
                    className="group flex items-center rounded-control border border-hairline bg-surface text-[11.5px] transition-colors hover:border-strong"
                  >
                    {editingPinIdx === idx ? (
                      <input
                        autoFocus
                        value={editingPinVal}
                        onChange={(e) => setEditingPinVal(e.target.value)}
                        onBlur={() => void handleSavePinEdit(idx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleSavePinEdit(idx)
                          if (e.key === 'Escape') setEditingPinIdx(null)
                        }}
                        className="w-28 bg-transparent px-2 py-1 font-mono text-ink"
                      />
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPinIdx(idx)
                            setEditingPinVal(pin)
                          }}
                          title={t('Düzenlemek için tıklayın')}
                          className="px-2 py-1 font-mono text-ink-secondary hover:text-ink"
                        >
                          {pin}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePin(idx)}
                          aria-label={t('{pin} pinini sil', { pin })}
                          className="hidden pr-1.5 text-ink-muted hover:text-status-err group-hover:flex"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
              <EkleSatiri deger={newPinInput} onDegisim={setNewPinInput} onEkle={() => void handleAddPin()} placeholder={t('Yeni pin, örn. GPIO4 ya da D_RGB')} />
            </>
          )}
        </Bolum>

        <Bolum baslik={t('Çevre birimleri')} sayac={currentModel.features?.length || 0} aciklama={t('Kartın dahili sensörleri ve donanımları.')}>
          <>
            <ul className="divide-y divide-hairline">
              {(currentModel.features || []).length === 0 && <li className="py-1 text-[12px] text-ink-muted">{t('Henüz eklenmedi.')}</li>}
              {(currentModel.features || []).map((f, i) => (
                <li key={`${f}-${i}`} className="group flex items-start justify-between gap-3 py-2 text-[12.5px] text-ink-secondary">
                  <span className="flex items-start gap-2.5">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-status-ok" />
                    {f}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteFeature(i)}
                    aria-label={t('Çevre birimini sil')}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] text-ink-muted opacity-0 transition-[opacity,color,background-color] hover:bg-status-err-soft hover:text-status-err group-hover:opacity-100 focus:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <EkleSatiri deger={newFeatureInput} onDegisim={setNewFeatureInput} onEkle={() => void handleAddFeature()} placeholder={t('Örn. Dahili IMU (LSM6DSM)')} />
          </>
        </Bolum>

        <Bolum baslik={t('Yapay zekâ kuralları')} sayac={currentModel.rules?.length || 0} aciklama={t('Bu kart için kod yazarken her zaman uyulacak yönergeler.')}>
          <>
            <ul className="divide-y divide-hairline">
              {(currentModel.rules || []).length === 0 && <li className="py-1 text-[12px] text-ink-muted">{t('Henüz kural yok.')}</li>}
              {(currentModel.rules || []).map((r, i) => (
                <li key={`${r}-${i}`} className="group flex items-start justify-between gap-3 py-2 text-[12.5px] text-ink-secondary">
                  <span className="flex items-start gap-2.5">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent-text" />
                    {r}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRule(i)}
                    aria-label={t('Kuralı sil')}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] text-ink-muted opacity-0 transition-[opacity,color,background-color] hover:bg-status-err-soft hover:text-status-err group-hover:opacity-100 focus:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <EkleSatiri deger={newRuleInput} onDegisim={setNewRuleInput} onEkle={() => void handleAddRule()} placeholder={t('Örn. Seri portu 115200 baud ile başlat')} />
          </>
        </Bolum>
      </div>

      {toastMessage && (
        <div role="status" className="absolute bottom-3 right-5 rounded-control border border-strong bg-elevated px-3 py-1.5 text-[12px] text-ink shadow-popover">
          {toastMessage}
        </div>
      )}

      {isAddingModel && (
        <div className="cloud-modal-scrim absolute inset-0 z-20 flex items-center justify-center p-6">
          <div role="dialog" aria-label={t('Yeni model')} className="max-h-full w-full max-w-lg overflow-y-auto rounded-modal border border-strong bg-elevated p-5 shadow-modal">
            <h3 className="text-[14px] font-semibold text-ink">{t('Yeni model')}</h3>
            <p className="mt-0.5 text-[12px] text-ink-muted">{t('{ad} ailesine eklenir. Boş bıraktığınız alanlar ailenin değerleriyle doldurulur.', { ad: currentProfile.name })}</p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="col-span-2 text-[11.5px] text-ink-muted">
                {t('Model adı')}
                <input autoFocus value={newModelName} onChange={(e) => setNewModelName(e.target.value)} placeholder={t('Örn. ESP32-S3 DevKit')} className={cn(girdiSinifi, 'mt-1')} />
              </label>
              <label className="text-[11.5px] text-ink-muted">
                {t('Mimari')}
                <input value={newModelArch} onChange={(e) => setNewModelArch(e.target.value)} className={cn(girdiSinifi, 'mt-1')} />
              </label>
              <label className="text-[11.5px] text-ink-muted">
                {t('Mantık voltajı')}
                <input value={newModelVoltage} onChange={(e) => setNewModelVoltage(e.target.value)} className={cn(girdiSinifi, 'mt-1')} />
              </label>
              <label className="text-[11.5px] text-ink-muted">
                {t('Saat hızı')}
                <input value={newModelClock} onChange={(e) => setNewModelClock(e.target.value)} className={cn(girdiSinifi, 'mt-1')} />
              </label>
              <label className="text-[11.5px] text-ink-muted">
                {t('Bellek')}
                <input value={newModelFlashRam} onChange={(e) => setNewModelFlashRam(e.target.value)} className={cn(girdiSinifi, 'mt-1')} />
              </label>
              <label className="col-span-2 text-[11.5px] text-ink-muted">
                {t('Pinler (virgül veya satır ile ayırın)')}
                <textarea value={newModelPinsText} onChange={(e) => setNewModelPinsText(e.target.value)} rows={3} className={cn(girdiSinifi, 'mt-1 font-mono')} />
              </label>
              <label className="col-span-2 text-[11.5px] text-ink-muted">
                {t('Çevre birimleri (her satıra bir tane)')}
                <textarea value={newModelFeaturesText} onChange={(e) => setNewModelFeaturesText(e.target.value)} rows={3} className={cn(girdiSinifi, 'mt-1')} />
              </label>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <Tus onClick={() => setIsAddingModel(false)}>{t('Vazgeç')}</Tus>
              <Tus tur="birincil" onClick={() => void handleSaveNewModel()} disabled={!newModelName.trim()}>
                {t('Modeli ekle')}
              </Tus>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
