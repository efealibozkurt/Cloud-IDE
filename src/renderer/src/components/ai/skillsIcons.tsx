import {
  Check,
  Clock,
  Copy,
  Cpu,
  Database,
  FileCode2,
  FolderOpen,
  MemoryStick,
  Microchip,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
  Zap
} from 'lucide-react'
import type { ReactElement } from 'react'

type IconProps = { className?: string }

export const MicrochipIcon = ({ className }: IconProps): ReactElement => (
  <Microchip className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const CpuIcon = ({ className }: IconProps): ReactElement => (
  <Cpu className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const VoltageIcon = ({ className }: IconProps): ReactElement => (
  <Zap className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const QuartzIcon = ({ className }: IconProps): ReactElement => (
  <Clock className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const MemoryIcon = ({ className }: IconProps): ReactElement => (
  <MemoryStick className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const DatabaseIcon = ({ className }: IconProps): ReactElement => (
  <Database className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const FileCodeIcon = ({ className }: IconProps): ReactElement => (
  <FileCode2 className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const FolderOpenIcon = ({ className }: IconProps): ReactElement => (
  <FolderOpen className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const RefreshIcon = ({ className }: IconProps): ReactElement => (
  <RefreshCw className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const CopyIcon = ({ className }: IconProps): ReactElement => (
  <Copy className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const TrashIcon = ({ className }: IconProps): ReactElement => (
  <Trash2 className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const EditIcon = ({ className }: IconProps): ReactElement => (
  <Pencil className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const SearchIcon = ({ className }: IconProps): ReactElement => (
  <Search className={className} strokeWidth={1.75} aria-hidden="true" />
)
export const CloseIcon = ({ className }: IconProps): ReactElement => (
  <X className={className} strokeWidth={1.85} aria-hidden="true" />
)
export const CheckIcon = ({ className }: IconProps): ReactElement => (
  <Check className={className} strokeWidth={2.3} aria-hidden="true" />
)
export const PlusSmallIcon = ({ className }: IconProps): ReactElement => (
  <Plus className={className} strokeWidth={2} aria-hidden="true" />
)
