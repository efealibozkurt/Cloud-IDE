import { useState, useEffect, type ReactElement } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Loader2 } from 'lucide-react'
import type { CustomSkill, RagChunkSummary, SkillsInfoResult } from '@shared/types'
import { ArchitecturesView } from './ArchitecturesView'
import { RagVectorView } from './RagVectorView'
import { CustomMarkdownSkillsView } from './CustomSkillsView'
import { useT } from '../../i18n'
import { Tus } from '../common/Tus'
import { Alert } from '../ui/Alert'
import { CloseIcon, CpuIcon, DatabaseIcon, FileCodeIcon } from './skillsIcons'
import { cn } from '../../utils/cn'

interface RagSkillsModalProps {
  isOpen: boolean
  onClose: () => void
  activeBoardContext?: {
    name?: string
    fqbn?: string
    platformName?: string
  }
}

type TabType = 'architectures' | 'rag' | 'custom'

export function RagSkillsModal({ isOpen, onClose, activeBoardContext }: RagSkillsModalProps): ReactElement | null {
  const t = useT()
  const [activeTab, setActiveTab] = useState<TabType>('architectures')
  const [loading, setLoading] = useState(true)
  const [loadingError, setLoadingError] = useState<string | null>(null)
  const [skillsInfo, setSkillsInfo] = useState<SkillsInfoResult | null>(null)
  const [customSkills, setCustomSkills] = useState<CustomSkill[]>([])
  const [skillsDirectory, setSkillsDirectory] = useState<string>('')
  const [selectedCustomSkill, setSelectedCustomSkill] = useState<CustomSkill | null>(null)

  const [ragSearchQuery, setRagSearchQuery] = useState('')
  const [ragFamilyFilter, setRagFamilyFilter] = useState('all')
  const [reindexing, setReindexing] = useState(false)
  const [selectedChunk, setSelectedChunk] = useState<RagChunkSummary | null>(null)

  const [isAddingSkill, setIsAddingSkill] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newBoardFamily, setNewBoardFamily] = useState('general')
  const [newType, setNewType] = useState<'snippet' | 'rule'>('snippet')
  const [newContent, setNewContent] = useState('')
  const [savingSkill, setSavingSkill] = useState(false)
  const [kopyalandi, setKopyalandi] = useState(false)

  const verileriYukle = async (): Promise<void> => {
    setLoading(true)
    setLoadingError(null)
    try {
      const yuklemeIslemi = Promise.all([
        window.api.skills.getSkillsInfo(activeBoardContext),
        window.api.skills.listCustomSkills(),
        window.api.skills.getSkillsDirectory()
      ])
      const zamanAsimi = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(t('Yükleme zaman aşımına uğradı'))), 8000)
      )
      const [info, customList, dirPath] = await Promise.race([yuklemeIslemi, zamanAsimi])
      setSkillsInfo(info)
      setCustomSkills(customList)
      setSkillsDirectory(dirPath)
      if (customList.length > 0 && !selectedCustomSkill) setSelectedCustomSkill(customList[0])
      if (info.chunks.length > 0 && !selectedChunk) setSelectedChunk(info.chunks[0])
    } catch (err: unknown) {
      console.error('RAG ve Beceri verileri yüklenemedi:', err)
      setLoadingError(err instanceof Error ? err.message : t('Veriler yüklenirken bir sorun oluştu.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen) void verileriYukle()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeBoardContext?.fqbn])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }
    return undefined
  }, [isOpen, onClose])

  const filteredChunks = (skillsInfo?.chunks || []).filter((c) => {
    if (ragFamilyFilter !== 'all' && (c.boardFamily || 'general').toLowerCase() !== ragFamilyFilter.toLowerCase()) {
      return false
    }
    if (!ragSearchQuery.trim()) return true
    const q = ragSearchQuery.toLowerCase().trim()
    return c.title.toLowerCase().includes(q) || c.sourceOwner.toLowerCase().includes(q) || c.content.toLowerCase().includes(q)
  })

  const handleAddSkill = async (): Promise<void> => {
    if (!newTitle.trim() || !newContent.trim()) return
    setSavingSkill(true)
    try {
      const added = await window.api.skills.addCustomSkill({
        title: newTitle.trim(),
        boardFamily: newBoardFamily,
        type: newType,
        content: newContent.trim()
      })
      setNewTitle('')
      setNewContent('')
      setIsAddingSkill(false)
      await verileriYukle()
      setSelectedCustomSkill(added)
    } catch (err) {
      console.error('Özel beceri kaydedilemedi:', err)
    } finally {
      setSavingSkill(false)
    }
  }

  const handleDeleteSkill = async (id: string): Promise<void> => {
    try {
      await window.api.skills.deleteCustomSkill(id)
      const guncel = customSkills.filter((s) => s.id !== id)
      setCustomSkills(guncel)
      if (selectedCustomSkill?.id === id) setSelectedCustomSkill(guncel[0] || null)
      await verileriYukle()
    } catch (err) {
      console.error('Özel beceri silinemedi:', err)
    }
  }

  const handleReindex = async (): Promise<void> => {
    setReindexing(true)
    try {
      await window.api.skills.reindexRag()
      await verileriYukle()
    } catch (err) {
      console.error('RAG yeniden indeksleme hatası:', err)
    } finally {
      setReindexing(false)
    }
  }

  const handleOpenFolder = async (): Promise<void> => {
    try {
      await window.api.skills.openSkillsFolder()
    } catch (err) {
      console.error('Beceriler klasörü açılamadı:', err)
    }
  }

  const kopyalaMetin = async (text: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text)
      setKopyalandi(true)
      setTimeout(() => setKopyalandi(false), 2000)
    } catch {
      // yok sayılır
    }
  }

  const sekmeler: Array<{ id: TabType; ad: string; sayi?: number; ikon: typeof CpuIcon }> = [
    { id: 'architectures', ad: t('Kartlar'), sayi: skillsInfo?.boardProfiles.length || 0, ikon: CpuIcon },
    { id: 'rag', ad: t('Bilgi tabanı'), sayi: skillsInfo?.chunks.length || 0, ikon: DatabaseIcon },
    { id: 'custom', ad: t('Kurallarım'), sayi: customSkills.length, ikon: FileCodeIcon }
  ]

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose()
          }}
        >
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="cloud-modal-scrim pointer-events-none fixed inset-0"
          />
          <motion.div
            initial={{ opacity: 1, scale: 0.98, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={t('Donanım ve bilgi tabanı')}
            className="relative isolate flex h-[86vh] max-h-[800px] min-h-[500px] w-full max-w-[1060px] flex-col overflow-hidden rounded-modal border border-strong bg-surface text-ink shadow-modal"
          >
            <header className="shrink-0 border-b border-hairline bg-chrome">
              <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-4">
                <div className="min-w-0">
                  <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-ink">
                    {t('Donanım ve bilgi tabanı')}
                  </h2>
                  <p className="mt-0.5 text-[12px] text-ink-muted">
                    {t('Yapay zekânın kartınız, kütüphaneleriniz ve kendi kurallarınız hakkında bildiklerini buradan görür ve düzenlersiniz.')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  title={t('Kapat (Esc)')}
                  aria-label={t('Kapat')}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              </div>

              <nav role="tablist" aria-label={t('Donanım ve bilgi tabanı')} className="mt-1 flex items-center gap-1 px-4">
                {sekmeler.map((sek) => {
                  const secili = activeTab === sek.id
                  const Ikon = sek.ikon
                  return (
                    <button
                      key={sek.id}
                      type="button"
                      role="tab"
                      aria-selected={secili}
                      onClick={() => setActiveTab(sek.id)}
                      className={cn(
                        'relative flex items-center gap-2 px-3 py-2.5 text-[12.5px] font-medium transition-colors',
                        secili ? 'text-ink' : 'text-ink-muted hover:text-ink-secondary'
                      )}
                    >
                      <Ikon className={cn('h-3.5 w-3.5', secili && 'text-accent-text')} />
                      <span>{sek.ad}</span>
                      {sek.sayi !== undefined && (
                        <span className="font-mono text-[10.5px] tabular-nums text-ink-muted">{sek.sayi}</span>
                      )}
                      {secili && (
                        <motion.span
                          layoutId="rag-modal-tab-indicator"
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                          className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-accent"
                        />
                      )}
                    </button>
                  )
                })}
              </nav>
            </header>

            <div className="min-h-0 flex-1 overflow-hidden bg-surface">
              {loading ? (
                <div className="flex h-full items-center justify-center gap-2 text-[12.5px] text-ink-muted">
                  <Loader2 className="h-4 w-4 animate-spin text-accent-text" />
                  {t('Yükleniyor…')}
                </div>
              ) : loadingError ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6">
                  <Alert tur="error" className="max-w-md">
                    {loadingError}
                  </Alert>
                  <Tus onClick={verileriYukle}>{t('Tekrar dene')}</Tus>
                </div>
              ) : activeTab === 'architectures' ? (
                <ArchitecturesView
                  profiles={skillsInfo?.boardProfiles || []}
                  activeFamily={skillsInfo?.activeBoardFamily || 'general'}
                  activeBoardName={activeBoardContext?.name}
                  onRefresh={verileriYukle}
                />
              ) : activeTab === 'rag' ? (
                <RagVectorView
                  ragStatus={skillsInfo?.rag}
                  chunks={filteredChunks}
                  query={ragSearchQuery}
                  onQueryChange={setRagSearchQuery}
                  familyFilter={ragFamilyFilter}
                  onFamilyFilterChange={setRagFamilyFilter}
                  onReindex={handleReindex}
                  reindexing={reindexing}
                  selectedChunk={selectedChunk || filteredChunks[0] || null}
                  onSelectChunk={setSelectedChunk}
                  kopyalaMetin={kopyalaMetin}
                  kopyalandi={kopyalandi}
                />
              ) : (
                <CustomMarkdownSkillsView
                  skills={customSkills}
                  skillsDirectory={skillsDirectory}
                  selectedSkill={selectedCustomSkill || customSkills[0] || null}
                  onSelectSkill={setSelectedCustomSkill}
                  isAdding={isAddingSkill}
                  onToggleAdd={() => setIsAddingSkill((p) => !p)}
                  title={newTitle}
                  onTitleChange={setNewTitle}
                  boardFamily={newBoardFamily}
                  onBoardFamilyChange={setNewBoardFamily}
                  type={newType}
                  onTypeChange={setNewType}
                  content={newContent}
                  onContentChange={setNewContent}
                  saving={savingSkill}
                  onSave={handleAddSkill}
                  onDelete={handleDeleteSkill}
                  onOpenFolder={handleOpenFolder}
                  onRefresh={verileriYukle}
                  kopyalaMetin={kopyalaMetin}
                  kopyalandi={kopyalandi}
                />
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export default RagSkillsModal
