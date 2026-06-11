import { useState, useCallback, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDropzone } from 'react-dropzone'
import {
  Upload,
  FolderPlus,
  Search,
  Grid3X3,
  List,
  Check,
  Eye,
  Download,
  Trash2,
  MoreVertical,
  X,
  Play,
  Pause,
  ImageIcon,
  FileAudio,
  FileVideo,
  Music,
  Tag,
  ChevronLeft,
  ChevronRight,
  FileImage,
  Waves,
  CheckSquare,
  Square,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from 'sonner'
import {
  uploadAsset, listAssets, deleteAsset,
  categoryLabelMap, assetCategories, formatFileSize,
} from '@/lib/api'
import type { AssetItem, AssetCategory, AssetType } from '@/lib/api'

/* ─── local UI types (not from API) ─── */

type ViewMode = 'grid' | 'list'
type SortOption = '最新上传' | '最旧上传' | '名称A-Z' | '名称Z-A' | '文件大小'

/* ─── badge color map per category ─── */

const categoryStyles: Record<AssetCategory, { color: string; bg: string }> = {
  avatar: { color: 'text-accent-purple', bg: 'bg-purple-50' },
  background: { color: 'text-primary-600', bg: 'bg-primary-100' },
  product: { color: 'text-accent-cyan', bg: 'bg-cyan-50' },
  bgm: { color: 'text-accent-pink', bg: 'bg-pink-50' },
  sticker: { color: 'text-accent-orange', bg: 'bg-orange-50' },
  cover: { color: 'text-success', bg: 'bg-emerald-50' },
}

/* ─── helpers ─── */

const easingStandard = [0.25, 0.46, 0.45, 0.94] as [number, number, number, number]
const easingSpring = [0.34, 1.56, 0.64, 1] as [number, number, number, number]

const staggerContainer = {
  animate: { transition: { staggerChildren: 0.04 } },
}

const gridItem = {
  initial: { opacity: 0, y: 20, scale: 0.97 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { duration: 0.4, ease: easingStandard },
}

const typeIcon = (type: AssetType) => {
  switch (type) {
    case 'image': return FileImage
    case 'video': return FileVideo
    case 'audio': return FileAudio
    default: return FileImage
  }
}

const extFromName = (name: string) => {
  const parts = name.split('.')
  return parts.length > 1 ? parts[parts.length - 1].toUpperCase() : 'FILE'
}

const formatDuration = (seconds: number | null): string | null => {
  if (seconds == null) return null
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

const sortAssets = (list: AssetItem[], sort: SortOption): AssetItem[] => {
  const sorted = [...list]
  switch (sort) {
    case '最新上传':
      return sorted.sort((a, b) => b.created_at.localeCompare(a.created_at))
    case '最旧上传':
      return sorted.sort((a, b) => a.created_at.localeCompare(b.created_at))
    case '名称A-Z':
      return sorted.sort((a, b) => a.name.localeCompare(b.name))
    case '名称Z-A':
      return sorted.sort((a, b) => b.name.localeCompare(a.name))
    case '文件大小':
      return sorted.sort((a, b) => b.size_bytes - a.size_bytes)
    default:
      return sorted
  }
}

/* ─── waveform bars (memoized) ─── */
const WaveformBars = ({ count = 24 }: { count?: number }) => {
  const bars = useMemo(
    () => Array.from({ length: count }, () => 20 + Math.random() * 80),
    [count],
  )
  return (
    <div className="flex items-center justify-center gap-[2px] h-full px-4">
      {bars.map((h, i) => (
        <motion.div
          key={i}
          className="w-1 bg-primary-400 rounded-full"
          style={{ height: `${h}%` }}
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ delay: i * 0.02, duration: 0.3 }}
        />
      ))}
    </div>
  )
}

/* ═══════════════════════════════════════════
   Asset Card (Grid View)
   ═══════════════════════════════════════════ */
function AssetCard({
  asset,
  isSelected,
  selectMode,
  onToggleSelect,
  onPreview,
  onDelete,
}: {
  asset: AssetItem
  isSelected: boolean
  selectMode: boolean
  onToggleSelect: (id: string) => void
  onPreview: (asset: AssetItem) => void
  onDelete: (asset: AssetItem) => void
}) {
  const [hovered, setHovered] = useState(false)
  const TypeIcon = typeIcon(asset.type)
  const isBg = asset.category === 'background'
  const aspectClass = isBg ? 'aspect-[9/16]' : asset.type === 'audio' ? 'aspect-square' : 'aspect-square'
  const durationLabel = formatDuration(asset.duration)

  return (
    <motion.div
      variants={gridItem}
      layout
      className={`group relative rounded-xl overflow-hidden bg-white border border-neutral-200 shadow-card transition-shadow hover:shadow-card-hover ${
        isSelected ? 'ring-2 ring-primary-500' : ''
      }`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Thumbnail area */}
      <div className={`relative ${aspectClass} overflow-hidden bg-neutral-100`}>
        {asset.type === 'audio' ? (
          <div className="w-full h-full bg-gradient-to-br from-primary-800 to-primary-600">
            <WaveformBars />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <Play className="w-5 h-5 text-white ml-0.5" />
              </div>
            </div>
          </div>
        ) : (
          <>
            <img
              src={asset.url}
              alt={asset.name}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              loading="lazy"
            />
            {/* Gradient overlay */}
            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent" />
            {/* File type badge */}
            <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-medium">
              {extFromName(asset.name)}
            </div>
            {/* Category badge */}
            <div className="absolute top-2 left-2">
              <Badge
                className={`text-[10px] px-1.5 py-0.5 border-0 ${categoryStyles[asset.category].bg} ${categoryStyles[asset.category].color}`}
              >
                {categoryLabelMap[asset.category]}
              </Badge>
            </div>
            {/* Checkbox */}
            <AnimatePresence>
              {(selectMode || hovered) && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.15, ease: easingSpring }}
                  className="absolute top-2 left-12"
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onToggleSelect(asset.id)
                    }}
                    className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${
                      isSelected
                        ? 'bg-primary-500 text-white'
                        : 'bg-white/80 text-neutral-500 hover:bg-white'
                    }`}
                  >
                    {isSelected ? <Check className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
            {/* Video play icon */}
            {asset.type === 'video' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-12 h-12 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
                  <Play className="w-5 h-5 text-white ml-0.5" />
                </div>
              </div>
            )}
            {/* Duration badge */}
            {durationLabel && (
              <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-mono">
                {durationLabel}
              </div>
            )}
            {/* Filename + size overlay */}
            <div className="absolute bottom-0 inset-x-0 px-2.5 pb-2 pt-6">
              <p className="text-white text-xs font-medium truncate">{asset.name}</p>
              <p className="text-neutral-300 text-[10px]">{formatFileSize(asset.size_bytes)}</p>
            </div>
          </>
        )}
        {/* Hover overlay with actions */}
        <AnimatePresence>
          {hovered && !selectMode && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0 bg-black/30 flex items-center justify-center gap-2"
            >
              <motion.button
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05, duration: 0.1 }}
                onClick={(e) => {
                  e.stopPropagation()
                  onPreview(asset)
                }}
                className="w-9 h-9 rounded-lg bg-white/90 hover:bg-white flex items-center justify-center text-neutral-700 hover:text-primary-500 transition-colors shadow-lg"
                title="预览"
              >
                <Eye className="w-4 h-4" />
              </motion.button>
              <motion.button
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, duration: 0.1 }}
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleSelect(asset.id)
                }}
                className="w-9 h-9 rounded-lg bg-white/90 hover:bg-white flex items-center justify-center text-neutral-700 hover:text-primary-500 transition-colors shadow-lg"
                title="选择"
              >
                <CheckSquare className="w-4 h-4" />
              </motion.button>
              <motion.button
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15, duration: 0.1 }}
                onClick={(e) => {
                  e.stopPropagation()
                  onDelete(asset)
                }}
                className="w-9 h-9 rounded-lg bg-white/90 hover:bg-white flex items-center justify-center text-neutral-700 hover:text-error transition-colors shadow-lg"
                title="删除"
              >
                <Trash2 className="w-4 h-4" />
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Info bar */}
      <div className="px-3 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <TypeIcon className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
          <span className="text-xs text-neutral-500 truncate">{asset.created_at}</span>
        </div>
        <span className="text-[10px] text-neutral-400">{asset.usage_count} 次使用</span>
      </div>
    </motion.div>
  )
}

/* ═══════════════════════════════════════════
   Asset List Row
   ═══════════════════════════════════════════ */
function AssetListRow({
  asset,
  isSelected,
  selectMode,
  onToggleSelect,
  onPreview,
  onDelete,
}: {
  asset: AssetItem
  isSelected: boolean
  selectMode: boolean
  onToggleSelect: (id: string) => void
  onPreview: (asset: AssetItem) => void
  onDelete: (asset: AssetItem) => void
}) {
  const TypeIcon = typeIcon(asset.type)

  return (
    <TableRow
      className={`group cursor-pointer transition-colors hover:bg-neutral-50 ${
        isSelected ? 'bg-primary-50/50' : ''
      }`}
      onClick={() => {
        if (selectMode) onToggleSelect(asset.id)
        else onPreview(asset)
      }}
    >
      <TableCell className="w-12">
        {selectMode && (
          <Checkbox
            checked={isSelected}
            onCheckedChange={() => onToggleSelect(asset.id)}
            onClick={(e) => e.stopPropagation()}
          />
        )}
      </TableCell>
      <TableCell>
        <div className="w-10 h-10 rounded-md overflow-hidden bg-neutral-100 flex items-center justify-center">
          {asset.type === 'audio' ? (
            <Waves className="w-5 h-5 text-primary-400" />
          ) : (
            <img
              src={asset.url}
              alt={asset.name}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          )}
        </div>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <TypeIcon className="w-4 h-4 text-neutral-400" />
          <span className="text-sm font-medium text-neutral-900">{asset.name}</span>
        </div>
      </TableCell>
      <TableCell>
        <Badge
          className={`text-[10px] border-0 ${categoryStyles[asset.category].bg} ${categoryStyles[asset.category].color}`}
        >
          {categoryLabelMap[asset.category]}
        </Badge>
      </TableCell>
      <TableCell className="text-xs text-neutral-500">{formatFileSize(asset.size_bytes)}</TableCell>
      <TableCell className="text-xs text-neutral-500">{asset.created_at}</TableCell>
      <TableCell className="text-xs text-neutral-500">{asset.usage_count} 次</TableCell>
      <TableCell>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => {
              e.stopPropagation()
              onPreview(asset)
            }}
            className="p-1.5 rounded-md hover:bg-neutral-100 text-neutral-500 hover:text-primary-500 transition-colors"
            title="预览"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation()
              toast.success(`已下载 ${asset.name}`)
            }}
            className="p-1.5 rounded-md hover:bg-neutral-100 text-neutral-500 hover:text-primary-500 transition-colors"
            title="下载"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onDelete(asset)
            }}
            className="p-1.5 rounded-md hover:bg-neutral-100 text-neutral-500 hover:text-error transition-colors"
            title="删除"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                onClick={(e) => e.stopPropagation()}
                className="p-1.5 rounded-md hover:bg-neutral-100 text-neutral-500 transition-colors"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onPreview(asset) }}>
                <Eye className="w-4 h-4 mr-2" /> 预览
              </DropdownMenuItem>
              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); toast.success(`已下载 ${asset.name}`) }}>
                <Download className="w-4 h-4 mr-2" /> 下载
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={(e) => { e.stopPropagation(); onDelete(asset) }}
                className="text-error focus:text-error"
              >
                <Trash2 className="w-4 h-4 mr-2" /> 删除
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TableCell>
    </TableRow>
  )
}

/* ═══════════════════════════════════════════
   Upload Modal
   ═══════════════════════════════════════════ */
function UploadModal({
  open,
  onClose,
  onUploadComplete,
}: {
  open: boolean
  onClose: () => void
  onUploadComplete: () => void
}) {
  const [uploadQueue, setUploadQueue] = useState<Array<{
    id: string
    name: string
    size: string
    status: 'uploading' | 'completed' | 'failed'
    category: AssetCategory
    file: File
  }>>([])

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newEntries = acceptedFiles.map((file) => {
      let category: AssetCategory = 'product'
      if (file.type.startsWith('image/')) category = 'product'
      if (file.type.startsWith('audio/')) category = 'bgm'
      if (file.type.startsWith('video/')) category = 'background'

      return {
        id: Math.random().toString(36).slice(2),
        name: file.name,
        size: formatFileSize(file.size),
        status: 'uploading' as const,
        category,
        file,
      }
    })
    setUploadQueue((prev) => [...prev, ...newEntries])

    // Upload each file immediately
    newEntries.forEach((entry) => {
      uploadAsset(entry.file, entry.category)
        .then(() => {
          setUploadQueue((prev) =>
            prev.map((f) =>
              f.id === entry.id ? { ...f, status: 'completed' as const } : f,
            ),
          )
        })
        .catch(() => {
          setUploadQueue((prev) =>
            prev.map((f) =>
              f.id === entry.id ? { ...f, status: 'failed' as const } : f,
            ),
          )
        })
    })
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpg', '.jpeg', '.png', '.gif', '.webp'],
      'video/*': ['.mp4', '.mov', '.avi'],
      'audio/*': ['.mp3', '.wav', '.aac'],
    },
    multiple: true,
  })

  const removeFile = (id: string) => {
    setUploadQueue((prev) => prev.filter((f) => f.id !== id))
  }

  const handleConfirm = () => {
    onUploadComplete()
    setUploadQueue([])
    onClose()
    toast.success('素材上传成功')
  }

  const allDone = uploadQueue.length > 0 && uploadQueue.every((f) => f.status !== 'uploading')

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="max-w-[640px] p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-2">
          <DialogTitle className="text-xl font-semibold">上传素材</DialogTitle>
        </DialogHeader>

        <div className="px-6 pb-6 space-y-4">
          {/* Dropzone */}
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
              isDragActive
                ? 'border-primary-500 bg-primary-50'
                : 'border-neutral-300 hover:border-neutral-400 bg-neutral-50'
            }`}
          >
            <input {...getInputProps()} />
            <Upload className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
            <p className="text-sm text-neutral-700 font-medium mb-1">
              {isDragActive ? '松开以上传文件' : '拖拽文件到此处，或点击选择'}
            </p>
            <p className="text-xs text-neutral-500">支持 JPG, PNG, MP4, MP3, WAV</p>
          </div>

          {/* Upload queue */}
          <AnimatePresence>
            {uploadQueue.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-2"
              >
                <p className="text-sm font-medium text-neutral-700">上传队列</p>
                <div className="max-h-[200px] overflow-y-auto space-y-2 pr-1">
                  {uploadQueue.map((entry) => (
                    <motion.div
                      key={entry.id}
                      layout
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="flex items-center gap-3 p-2.5 rounded-lg bg-neutral-50 border border-neutral-100"
                    >
                      {entry.file.type.startsWith('audio/') ? (
                        <Music className="w-5 h-5 text-accent-pink flex-shrink-0" />
                      ) : entry.file.type.startsWith('video/') ? (
                        <FileVideo className="w-5 h-5 text-success flex-shrink-0" />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-primary-500 flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-neutral-900 truncate">{entry.name}</p>
                        <p className="text-[10px] text-neutral-500">{entry.size}</p>
                        <div className="mt-1">
                          {entry.status === 'uploading' ? (
                            <div className="h-1.5 bg-neutral-200 rounded-full overflow-hidden">
                              <motion.div
                                className="h-full rounded-full bg-primary-500"
                                animate={{ width: ['0%', '90%'] }}
                                transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                              />
                            </div>
                          ) : entry.status === 'completed' ? (
                            <div className="h-1.5 bg-success/20 rounded-full overflow-hidden">
                              <div className="h-full rounded-full bg-success" style={{ width: '100%' }} />
                            </div>
                          ) : (
                            <div className="h-1.5 bg-error/20 rounded-full overflow-hidden">
                              <div className="h-full rounded-full bg-error" style={{ width: '100%' }} />
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {entry.status === 'completed' && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                          >
                            <Check className="w-4 h-4 text-success" />
                          </motion.div>
                        )}
                        {entry.status === 'failed' && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                          >
                            <X className="w-4 h-4 text-error" />
                          </motion.div>
                        )}
                        <button
                          onClick={() => removeFile(entry.id)}
                          className="p-1 rounded hover:bg-neutral-200 text-neutral-400 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <DialogFooter className="px-6 py-4 border-t border-neutral-100 gap-2">
          <Button variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button
            className="bg-gradient-brand text-white hover:brightness-110"
            disabled={!allDone}
            onClick={handleConfirm}
          >
            确认上传
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ═══════════════════════════════════════════
   Preview Modal
   ═══════════════════════════════════════════ */
function PreviewModal({
  asset,
  onClose,
  onDelete,
}: {
  asset: AssetItem | null
  onClose: () => void
  onDelete: (asset: AssetItem) => void
}) {
  const [isPlaying, setIsPlaying] = useState(false)

  useEffect(() => {
    setIsPlaying(false)
  }, [asset])

  if (!asset) return null

  const TypeIcon = typeIcon(asset.type)
  const dims = asset.width && asset.height ? `${asset.width} x ${asset.height}` : null
  const dur = formatDuration(asset.duration)

  return (
    <Dialog open={!!asset} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-[900px] p-0 overflow-hidden">
        <div className="flex flex-col md:flex-row">
          {/* Preview panel (60%) */}
          <div className="md:w-[60%] bg-neutral-900 flex items-center justify-center min-h-[300px] md:min-h-[450px] relative">
            {asset.type === 'audio' ? (
              <div className="w-full px-8">
                <div className="h-32 bg-primary-800/50 rounded-xl mb-4 overflow-hidden">
                  <WaveformBars count={40} />
                </div>
                <div className="flex items-center justify-center gap-4">
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="w-14 h-14 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                  >
                    {isPlaying ? (
                      <Pause className="w-6 h-6 text-white" />
                    ) : (
                      <Play className="w-6 h-6 text-white ml-1" />
                    )}
                  </button>
                </div>
              </div>
            ) : asset.type === 'video' ? (
              <div className="relative w-full h-full">
                <img
                  src={asset.url}
                  alt={asset.name}
                  className="w-full h-full object-contain"
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="w-16 h-16 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-sm flex items-center justify-center transition-colors"
                  >
                    {isPlaying ? (
                      <Pause className="w-7 h-7 text-white" />
                    ) : (
                      <Play className="w-7 h-7 text-white ml-1" />
                    )}
                  </button>
                </div>
                {dur && (
                  <div className="absolute bottom-3 right-3 px-2 py-1 rounded bg-black/60 text-white text-xs font-mono">
                    {dur}
                  </div>
                )}
              </div>
            ) : (
              <img
                src={asset.url}
                alt={asset.name}
                className="w-full h-full object-contain max-h-[450px]"
              />
            )}
            {/* Navigation arrows */}
            <button
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Info panel (40%) */}
          <div className="md:w-[40%] p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <TypeIcon className="w-4 h-4 text-neutral-400" />
                <h3 className="text-lg font-semibold text-neutral-900">{asset.name}</h3>
              </div>
              <Badge
                className={`text-xs border-0 mt-1 ${categoryStyles[asset.category].bg} ${categoryStyles[asset.category].color}`}
              >
                {categoryLabelMap[asset.category]}
              </Badge>
            </div>

            <div className="space-y-3">
              <InfoRow label="文件类型" value={extFromName(asset.name)} />
              <InfoRow label="文件大小" value={formatFileSize(asset.size_bytes)} />
              {dims && <InfoRow label="尺寸" value={dims} />}
              {dur && <InfoRow label="时长" value={dur} />}
              <InfoRow label="上传时间" value={asset.created_at} />
              <InfoRow label="使用次数" value={`已在 ${asset.usage_count} 个视频中使用`} />
            </div>

            {/* Tags */}
            <div>
              <p className="text-xs text-neutral-500 mb-2">标签</p>
              <div className="flex flex-wrap gap-1.5">
                {asset.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-600 text-xs"
                  >
                    <Tag className="w-3 h-3" />
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="pt-4 space-y-2 border-t border-neutral-100">
              <Button
                className="w-full bg-gradient-brand text-white hover:brightness-110"
                onClick={() => {
                  const a = document.createElement('a')
                  a.href = asset.url
                  a.download = asset.name
                  a.target = '_blank'
                  a.click()
                  toast.success(`已下载 ${asset.name}`)
                }}
              >
                <Download className="w-4 h-4 mr-2" />
                下载
              </Button>
              <Button
                variant="outline"
                className="w-full text-error border-error hover:bg-error/5"
                onClick={() => {
                  onClose()
                  onDelete(asset)
                }}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                删除
              </Button>
              <Button
                variant="ghost"
                className="w-full"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(asset.url)
                    toast.success('链接已复制到剪贴板')
                  } catch {
                    toast.error('复制失败，请重试')
                  }
                }}
              >
                复制链接
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-xs text-neutral-500">{label}</span>
      <span className="text-sm text-neutral-900">{value}</span>
    </div>
  )
}

/* ═══════════════════════════════════════════
   Delete Confirmation Dialog
   ═══════════════════════════════════════════ */
function DeleteDialog({
  asset,
  onConfirm,
  onCancel,
}: {
  asset: AssetItem | null
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Dialog open={!!asset} onOpenChange={() => onCancel()}>
      <DialogContent className="max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-error" />
            确认删除
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-neutral-600 py-2">
          确定要删除 <span className="font-semibold text-neutral-900">{asset?.name}</span> 吗？
          此操作不可撤销。
        </p>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={onCancel}>
            取消
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            删除
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ═══════════════════════════════════════════
   Empty State
   ═══════════════════════════════════════════ */
function EmptyState({ onUpload }: { onUpload: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: easingStandard }}
      className="flex flex-col items-center justify-center py-20"
    >
      <div className="w-24 h-24 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
        <ImageIcon className="w-10 h-10 text-neutral-300" />
      </div>
      <h4 className="text-lg font-semibold text-neutral-500 mb-1">还没有素材</h4>
      <p className="text-sm text-neutral-400 mb-6">点击上传素材按钮，或拖拽文件到页面</p>
      <Button
        className="bg-gradient-brand text-white hover:brightness-110"
        onClick={onUpload}
      >
        <Upload className="w-4 h-4 mr-2" />
        上传素材
      </Button>
    </motion.div>
  )
}

/* ═══════════════════════════════════════════
   Batch Action Bar
   ═══════════════════════════════════════════ */
function BatchActionBar({
  count,
  onSelectAll,
  onDeselectAll,
  onDelete,
  onCancel,
}: {
  count: number
  onSelectAll: () => void
  onDeselectAll: () => void
  onDelete: () => void
  onCancel: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.2, ease: easingStandard }}
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-white rounded-xl shadow-toast border border-neutral-200 px-4 py-3 flex items-center gap-4"
    >
      <span className="text-sm font-medium text-neutral-700">
        已选择 <span className="text-primary-500 font-semibold">{count}</span> 项
      </span>
      <div className="h-4 w-px bg-neutral-200" />
      <button
        onClick={onSelectAll}
        className="text-sm text-primary-500 hover:text-primary-600 transition-colors"
      >
        全选
      </button>
      <button
        onClick={onDeselectAll}
        className="text-sm text-neutral-500 hover:text-neutral-700 transition-colors"
      >
        取消选择
      </button>
      <div className="h-4 w-px bg-neutral-200" />
      <button
        onClick={onDelete}
        className="flex items-center gap-1 text-sm text-error hover:text-error/80 transition-colors"
      >
        <Trash2 className="w-4 h-4" />
        删除
      </button>
      <button
        onClick={onCancel}
        className="p-1 rounded hover:bg-neutral-100 text-neutral-400 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </motion.div>
  )
}

/* ═══════════════════════════════════════════
   MAIN PAGE COMPONENT
   ═══════════════════════════════════════════ */
export default function AssetLibrary() {
  const [assetList, setAssetList] = useState<AssetItem[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const PAGE_SIZE = 20

  const [activeCategory, setActiveCategory] = useState<string>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOption, setSortOption] = useState<SortOption>('最新上传')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [selectMode, setSelectMode] = useState(false)
  const [previewAsset, setPreviewAsset] = useState<AssetItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AssetItem | null>(null)
  const [uploadModalOpen, setUploadModalOpen] = useState(false)

  // Category tabs
  const categoryTabs = [
    { key: 'all' as const, label: '全部' },
    ...assetCategories.map((c) => ({ key: c, label: categoryLabelMap[c] })),
  ]

  // Fetch assets from API
  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const cat = activeCategory === 'all' ? undefined : activeCategory as AssetCategory
        const result = await listAssets(currentPage, PAGE_SIZE, cat)
        if (!cancelled) {
          setAssetList(result.items)
          setTotalCount(result.total)
        }
      } catch {
        if (!cancelled) toast.error('加载素材列表失败')
      }
      if (!cancelled) setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [activeCategory, currentPage, refreshKey])

  // Category counts (from current page only)
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { 'all': totalCount }
    assetCategories.forEach((cat) => {
      counts[cat] = assetList.filter((a) => a.category === cat).length
    })
    return counts
  }, [assetList, totalCount])

  // Filtered & sorted assets (client-side search + sort)
  const filteredAssets = useMemo(() => {
    let result = [...assetList]

    // Search filter (client-side)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.tags.some((t) => t.toLowerCase().includes(q)) ||
          categoryLabelMap[a.category].toLowerCase().includes(q),
      )
    }

    // Sort
    result = sortAssets(result, sortOption)

    return result
  }, [assetList, searchQuery, sortOption])

  // Storage stats (from currently loaded page)
  const totalStorageBytes = assetList.reduce((sum, a) => sum + a.size_bytes, 0)
  const storageUsedStr = formatFileSize(totalStorageBytes)
  const storageTotalStr = '无限制'
  // approximate percent capped at 100
  const storagePercent = Math.min(100, Math.round((totalStorageBytes / (10 * 1024 * 1024 * 1024)) * 100))

  // Handlers
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleDelete = (asset: AssetItem) => {
    setDeleteTarget(asset)
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteAsset(deleteTarget.id)
      setAssetList((prev) => prev.filter((a) => a.id !== deleteTarget.id))
      setTotalCount((prev) => prev - 1)
      setSelectedIds((prev) => {
        const next = new Set(prev)
        next.delete(deleteTarget.id)
        return next
      })
      toast.success(`已删除 ${deleteTarget.name}`)
    } catch {
      toast.error('删除失败')
    }
    setDeleteTarget(null)
  }

  const handleBatchDelete = async () => {
    const ids = Array.from(selectedIds)
    const count = ids.length
    if (count === 0) return
    try {
      await Promise.all(ids.map((id) => deleteAsset(id)))
      setAssetList((prev) => prev.filter((a) => !ids.includes(a.id)))
      setTotalCount((prev) => prev - count)
      setSelectedIds(new Set())
      setSelectMode(false)
      toast.success(`已删除 ${count} 个素材`)
    } catch {
      toast.error('批量删除失败')
    }
  }

  const handleUploadComplete = () => {
    setRefreshKey((k) => k + 1)
  }

  const clearSelection = () => {
    setSelectedIds(new Set())
    setSelectMode(false)
  }

  return (
    <div className="p-6 lg:p-8 max-w-[1200px] mx-auto min-h-[100dvh]">
      {/* ═══ Page Header ═══ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: easingStandard }}
        className="mb-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-[40px] font-bold text-neutral-900 leading-tight tracking-tight">
              素材库
            </h1>
            <p className="text-base text-neutral-500 mt-1">
              管理你的图片、视频、音频和背景素材
            </p>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            {/* Storage usage */}
            <div className="flex items-center gap-3">
              <div>
                <p className="text-xs text-neutral-500">
                  已用 {storageUsedStr} / {storageTotalStr}
                </p>
                <div className="w-[120px] h-1 bg-neutral-200 rounded-full mt-1 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${storagePercent}%` }}
                    transition={{ duration: 0.8, ease: easingStandard, delay: 0.3 }}
                    className="h-full rounded-full bg-gradient-brand"
                  />
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <Button
                className="bg-gradient-brand text-white hover:brightness-110 transition-all hover:scale-[1.02] active:scale-[0.98]"
                onClick={() => setUploadModalOpen(true)}
              >
                <Upload className="w-4 h-4 mr-2" />
                上传素材
              </Button>
              <Button variant="ghost" className="text-neutral-700">
                <FolderPlus className="w-4 h-4 mr-2" />
                新建文件夹
              </Button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ═══ Category Tabs ═══ */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1, duration: 0.4 }}
        className="sticky top-0 z-50 bg-neutral-50 pb-3 border-b border-neutral-200 mb-3"
      >
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-1">
          {categoryTabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => {
                setActiveCategory(tab.key)
                setCurrentPage(1)
                setSelectedIds(new Set())
              }}
              className={`relative px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-200 ${
                activeCategory === tab.key
                  ? 'bg-primary-500 text-white shadow-md'
                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
              }`}
            >
              {tab.label} ({categoryCounts[tab.key] || 0})
            </button>
          ))}
        </div>

        {/* ═══ Filter Row ═══ */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-3">
          <div className="flex items-center gap-3 flex-wrap">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <Input
                placeholder="搜索素材..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-[240px] h-9 text-sm"
              />
            </div>

            {/* Sort */}
            <Select
              value={sortOption}
              onValueChange={(v) => setSortOption(v as SortOption)}
            >
              <SelectTrigger className="w-[140px] h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="最新上传">最新上传</SelectItem>
                <SelectItem value="最旧上传">最旧上传</SelectItem>
                <SelectItem value="名称A-Z">名称 A-Z</SelectItem>
                <SelectItem value="名称Z-A">名称 Z-A</SelectItem>
                <SelectItem value="文件大小">文件大小</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            {/* View toggle */}
            <div className="flex items-center bg-neutral-100 rounded-lg p-0.5">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md transition-all ${
                  viewMode === 'grid'
                    ? 'bg-white text-primary-500 shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-600'
                }`}
                title="网格视图"
              >
                <Grid3X3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-md transition-all ${
                  viewMode === 'list'
                    ? 'bg-white text-primary-500 shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-600'
                }`}
                title="列表视图"
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            {/* Select mode toggle */}
            <Button
              variant={selectMode ? 'secondary' : 'ghost'}
              size="sm"
              className="h-8 text-sm"
              onClick={() => {
                setSelectMode(!selectMode)
                if (selectMode) setSelectedIds(new Set())
              }}
            >
              {selectMode ? '完成' : '选择'}
            </Button>
          </div>
        </div>
      </motion.div>

      {/* ═══ Asset Count ═══ */}
      <div className="mb-4">
        <p className="text-sm text-neutral-500">
          共 <span className="font-medium text-neutral-700">{filteredAssets.length}</span> 个素材
        </p>
      </div>

      {/* ═══ Content Area ═══ */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full"
          />
        </div>
      ) : filteredAssets.length === 0 ? (
        <EmptyState onUpload={() => setUploadModalOpen(true)} />
      ) : viewMode === 'grid' ? (
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4"
        >
          {filteredAssets.map((asset) => (
            <AssetCard
              key={asset.id}
              asset={asset}
              isSelected={selectedIds.has(asset.id)}
              selectMode={selectMode}
              onToggleSelect={toggleSelect}
              onPreview={setPreviewAsset}
              onDelete={handleDelete}
            />
          ))}
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
        >
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-12"></TableHead>
                <TableHead className="w-14">缩略图</TableHead>
                <TableHead>文件名</TableHead>
                <TableHead>分类</TableHead>
                <TableHead>大小</TableHead>
                <TableHead>上传时间</TableHead>
                <TableHead>使用</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAssets.map((asset, i) => (
                <motion.div
                  key={asset.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03, duration: 0.3, ease: easingStandard }}
                  className="contents"
                >
                  <AssetListRow
                    asset={asset}
                    isSelected={selectedIds.has(asset.id)}
                    selectMode={selectMode}
                    onToggleSelect={toggleSelect}
                    onPreview={setPreviewAsset}
                    onDelete={handleDelete}
                  />
                </motion.div>
              ))}
            </TableBody>
          </Table>
        </motion.div>
      )}

      {/* ═══ Modals ═══ */}
      <UploadModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onUploadComplete={handleUploadComplete}
      />

      <PreviewModal
        asset={previewAsset}
        onClose={() => setPreviewAsset(null)}
        onDelete={(a) => {
          setPreviewAsset(null)
          handleDelete(a)
        }}
      />

      <DeleteDialog
        asset={deleteTarget}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* ═══ Batch Action Bar ═══ */}
      <AnimatePresence>
        {selectedIds.size > 0 && (
          <BatchActionBar
            count={selectedIds.size}
            onSelectAll={() => {
              setSelectedIds(new Set(filteredAssets.map((a) => a.id)))
            }}
            onDeselectAll={() => setSelectedIds(new Set())}
            onDelete={handleBatchDelete}
            onCancel={clearSelection}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
