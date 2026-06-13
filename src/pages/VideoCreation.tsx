import { useState, useCallback, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Check,
  ChevronRight,
  ChevronLeft,
  Play,
  Pause,
  Mic,
  User,
  Image,
  Music,
  Palette,
  Volume2,
  FileText,
  Video,
  Download,
  RefreshCw,
  Search,
  Link,
  CheckCircle,
  Clock,
  Wand2,
  Loader2,
  Maximize2,
  X,
  Star,
  Flame,
  Clock as ClockIcon,
  ThumbsUp,
  Plus,
  Trash2,
  FolderOpen,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  emotionStyles,
  presetColors,
  stickerOptions,
  generationSteps,
  initialWizardState,
} from '@/lib/videoData'
import type { WizardState } from '@/lib/videoData'
import {
  getScriptHistory,
  flattenHistoryItem,
  listAvatars,
  createAvatar,
  deleteAvatar,
  listAssets,
  getTTSVoices,
  synthesizeTTS,
  listTemplates,
  createVideoTask,
  getVideoTaskStatus,
  API_BASE,
} from '@/lib/api'
import type {
  HistoryDisplayItem,
  AvatarItem,
  AssetItem,
  TTSVoice,
  TemplateItem,
  VideoTaskStatus,
} from '@/lib/api'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
interface StepConfig {
  id: number
  label: string
}

const STEPS: StepConfig[] = [
  { id: 1, label: '选择脚本' },
  { id: 2, label: '选择数字人' },
  { id: 3, label: '配音设置' },
  { id: 4, label: '视频模板' },
  { id: 5, label: '预览生成' },
]

/* ------------------------------------------------------------------ */
/*  Validation                                                         */
/* ------------------------------------------------------------------ */
function canProceed(step: number, state: WizardState): boolean {
  switch (step) {
    case 1:
      return state.scriptContent.trim().length > 0
    case 2:
      return state.selectedAvatarId !== null
    case 3:
      return true
    case 4:
      return state.selectedTemplateId !== null
    case 5:
      return true
    default:
      return false
  }
}

/* ------------------------------------------------------------------ */
/*  Main Page Component                                                */
/* ------------------------------------------------------------------ */
export default function VideoCreation() {
  const [currentStep, setCurrentStep] = useState(1)
  const [state, setState] = useState<WizardState>({ ...initialWizardState })

  // Update helper
  const update = useCallback((partial: Partial<WizardState>) => {
    setState((prev) => ({ ...prev, ...partial }))
  }, [])

  const goNext = useCallback(() => {
    if (currentStep < 5 && canProceed(currentStep, state)) {
      setCurrentStep((s) => s + 1)
    }
  }, [currentStep, state])

  const goPrev = useCallback(() => {
    if (currentStep > 1) setCurrentStep((s) => s - 1)
  }, [currentStep])

  const goToStep = useCallback(
    (step: number) => {
      if (step < currentStep) setCurrentStep(step)
    },
    [currentStep],
  )

  return (
    <div className="p-6 lg:p-8 max-w-[1200px] mx-auto">
      {/* Wizard Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] }}
        className="mb-8"
      >
        <h1 className="text-[40px] font-bold text-neutral-900 tracking-tight leading-tight">
          制作视频
        </h1>
        <p className="text-base text-neutral-500 mt-1">
          选择数字人、声音和模板，一键生成口播视频
        </p>
      </motion.div>

      {/* Step Indicator */}
      <StepIndicator currentStep={currentStep} steps={STEPS} onStepClick={goToStep} />

      {/* Step Content */}
      <div className="mt-8">
        <AnimatePresence mode="wait">
          {currentStep === 1 && (
            <Step1Script
              key="step1"
              state={state}
              update={update}
              onNext={goNext}
            />
          )}
          {currentStep === 2 && (
            <Step2Avatar
              key="step2"
              state={state}
              update={update}
              onNext={goNext}
              onPrev={goPrev}
            />
          )}
          {currentStep === 3 && (
            <Step3Voice
              key="step3"
              state={state}
              update={update}
              onNext={goNext}
              onPrev={goPrev}
            />
          )}
          {currentStep === 4 && (
            <Step4Template
              key="step4"
              state={state}
              update={update}
              onNext={goNext}
              onPrev={goPrev}
            />
          )}
          {currentStep === 5 && (
            <Step5Preview
              key="step5"
              state={state}
              update={update}
              onPrev={goPrev}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

/* ================================================================== */
/*  STEP INDICATOR                                                     */
/* ================================================================== */
function StepIndicator({
  currentStep,
  steps,
  onStepClick,
}: {
  currentStep: number
  steps: StepConfig[]
  onStepClick: (step: number) => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] }}
      className="w-full"
    >
      <div className="flex items-start justify-between relative">
        {/* Connector Lines - Background */}
        <div className="absolute top-[15px] left-0 right-0 h-[1px] bg-neutral-200 -translate-y-1/2 z-0" />

        {/* Connector Lines - Active */}
        <div
          className="absolute top-[15px] left-0 h-[1px] bg-success -translate-y-1/2 z-0 transition-all duration-500"
          style={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
        />

        {steps.map((step) => {
          const isCompleted = currentStep > step.id
          const isCurrent = currentStep === step.id
          const isPending = currentStep < step.id

          return (
            <div
              key={step.id}
              className={cn(
                'flex flex-col items-center relative z-10 gap-2',
                isCompleted || isCurrent ? 'cursor-pointer' : 'cursor-default',
              )}
              onClick={() => {
                if (isCompleted || isCurrent) onStepClick(step.id)
              }}
            >
              {/* Circle */}
              <motion.div
                initial={false}
                animate={{
                  scale: isCurrent ? 1.05 : 1,
                }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center transition-colors duration-300',
                  isCompleted && 'bg-success text-white',
                  isCurrent && 'bg-primary-500 text-white ring-4 ring-primary-500/20',
                  isPending && 'bg-neutral-200 text-neutral-500',
                )}
              >
                {isCompleted ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <span className="text-xs font-semibold">{step.id}</span>
                )}
              </motion.div>

              {/* Label */}
              <span
                className={cn(
                  'text-xs font-medium transition-colors duration-300 whitespace-nowrap',
                  isCompleted && 'text-success',
                  isCurrent && 'text-primary-500 font-semibold',
                  isPending && 'text-neutral-500',
                )}
              >
                {step.label}
              </span>
            </div>
          )
        })}
      </div>
    </motion.div>
  )
}

/* ================================================================== */
/*  STEP 1: SCRIPT SELECTION                                           */
/* ================================================================== */
function Step1Script({
  state,
  update,
  onNext,
}: {
  state: WizardState
  update: (p: Partial<WizardState>) => void
  onNext: () => void
}) {
  const [historyItems, setHistoryItems] = useState<HistoryDisplayItem[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const PAGE_SIZE = 5

  const isValid = state.scriptContent.length > 0
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  // Fetch script history from backend
  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoadingHistory(true)
      try {
        const result = await getScriptHistory(currentPage, PAGE_SIZE, searchQuery)
        if (!cancelled) {
          setHistoryItems(result.items.map(flattenHistoryItem))
          setTotalCount(result.total)
        }
      } catch { /* keep empty list */ }
      if (!cancelled) setLoadingHistory(false)
    }
    load()
    return () => { cancelled = true }
  }, [currentPage, searchQuery])

  const handleSearchChange = (val: string) => {
    setSearchQuery(val)
    setCurrentPage(1) // reset to first page on new search
  }

  const handleScriptSelect = (item: HistoryDisplayItem) => {
    update({
      selectedScriptId: item.id,
      scriptContent: item.content,
      scriptTitle: item.title,
      scriptSource: 'saved',
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="p-6 rounded-2xl border border-neutral-200 bg-white shadow-card">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-[22px] font-semibold text-neutral-900">选择脚本</h3>
        </div>

        <div className="space-y-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="搜索脚本标题或内容..."
              className="w-full h-10 pl-9 pr-4 bg-neutral-50 border border-neutral-200 rounded-lg text-sm text-neutral-700 placeholder:text-neutral-400 focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 transition-all"
            />
          </div>

          {loadingHistory ? (
            <div className="text-center py-8 text-neutral-400">
              <Loader2 className="w-5 h-5 animate-spin inline-block mr-2" />
              加载中...
            </div>
          ) : historyItems.length > 0 ? (
            <>
              {historyItems.map((item, idx) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06, duration: 0.3 }}
                  onClick={() => handleScriptSelect(item)}
                  className={cn(
                    'flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-all',
                    state.selectedScriptId === item.id
                      ? 'bg-primary-50 border-primary-500'
                      : 'bg-white border-neutral-200 hover:border-primary-300 hover:bg-neutral-50',
                  )}
                >
                  <div className="mt-0.5">
                    <div
                      className={cn(
                        'w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors',
                        state.selectedScriptId === item.id
                          ? 'border-primary-500 bg-primary-500'
                          : 'border-neutral-300',
                      )}
                    >
                      {state.selectedScriptId === item.id && (
                        <Check className="w-2.5 h-2.5 text-white" />
                      )}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-medium text-neutral-900 truncate">
                        {item.title}
                      </span>
                      {item.style && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                          {item.style}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-neutral-500 line-clamp-1">{item.content}</p>
                    <p className="text-xs text-neutral-400 mt-1">{item.createdAt}</p>
                  </div>
                </motion.div>
              ))}

              {/* Pagination */}
              <div className="flex items-center justify-between pt-2 text-sm">
                <span className="text-neutral-500">
                  共 {totalCount} 条，第 {currentPage}/{totalPages} 页
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-600 hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    上一页
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      onClick={() => setCurrentPage(p)}
                      className={cn(
                        'w-8 h-8 rounded-md text-sm font-medium transition-all',
                        p === currentPage
                          ? 'bg-primary-500 text-white'
                          : 'text-neutral-600 hover:bg-neutral-100',
                      )}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage >= totalPages}
                    className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-600 hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    下一页
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-neutral-400">
              {searchQuery ? '没有匹配的脚本' : '还没有脚本，去AI脚本工作室生成吧 →'}
            </div>
          )}
        </div>

        {/* Bottom Navigation */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-neutral-100">
          <Button variant="ghost" className="text-neutral-700">
            取消
          </Button>
          <Button
            onClick={onNext}
            disabled={!isValid}
            className="bg-gradient-brand text-white hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            下一步：选择数字人
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </Card>
    </motion.div>
  )
}

/* ================================================================== */
/*  STEP 2: AVATAR SELECTION                                           */
/* ================================================================== */
function Step2Avatar({
  state,
  update,
  onNext,
  onPrev,
}: {
  state: WizardState
  update: (p: Partial<WizardState>) => void
  onNext: () => void
  onPrev: () => void
}) {
  const [avatarList, setAvatarList] = useState<AvatarItem[]>([])
  const [loading, setLoading] = useState(true)
  const [previewAvatar, setPreviewAvatar] = useState<string | null>(null)
  const [filter, setFilter] = useState('全部')
  const [showCreate, setShowCreate] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<AvatarItem | null>(null)

  // Create form state
  const [formName, setFormName] = useState('')
  const [formGender, setFormGender] = useState('female')
  const [formStyle, setFormStyle] = useState('professional')
  const [formDesc, setFormDesc] = useState('')
  const [formClothing, setFormClothing] = useState('')
  const [formAge, setFormAge] = useState('20-30')
  const [formImageUrl, setFormImageUrl] = useState('')
  const [creating, setCreating] = useState(false)

  // Asset picker
  const [showAssetPicker, setShowAssetPicker] = useState(false)
  const [assetList, setAssetList] = useState<AssetItem[]>([])
  const [loadingAssets, setLoadingAssets] = useState(false)

  const reloadAvatars = useCallback(async () => {
    try {
      const data = await listAvatars()
      setAvatarList(data)
    } catch { /* keep */ }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const data = await listAvatars()
        if (!cancelled) setAvatarList(data)
      } catch { /* keep empty list */ }
      if (!cancelled) setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [])

  const filteredAvatars =
    filter === '全部'
      ? avatarList
      : avatarList.filter((a) => {
          if (filter === '商务') return a.style === 'professional'
          if (filter === '亲和') return a.style === 'casual' || a.description.includes('亲和')
          if (filter === '权威') return a.style === 'professional'
          return true
        })

  const styleMap: Record<string, string> = {
    professional: '商务',
    casual: '亲和',
    friendly: '知性',
    luxury: '高端',
  }

  const previewData = previewAvatar ? avatarList.find((a) => a.id === previewAvatar) : null

  const handleSelect = (avatar: AvatarItem) => {
    update({
      selectedAvatarId: avatar.id,
      selectedAvatarName: avatar.name,
      selectedAvatarPreviewUrl: avatar.preview_image_url,
      selectedAvatarProvider: avatar.provider,
      selectedAvatarProviderAvatarId: avatar.provider_avatar_id,
    })
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteAvatar(deleteTarget.id)
      if (state.selectedAvatarId === deleteTarget.id) {
        update({ selectedAvatarId: null, selectedAvatarName: '', selectedAvatarPreviewUrl: '', selectedAvatarProvider: '', selectedAvatarProviderAvatarId: '' })
      }
      await reloadAvatars()
    } catch { /* ignore */ }
    setDeleteTarget(null)
  }

  const openAssetPicker = async () => {
    setShowAssetPicker(true)
    setLoadingAssets(true)
    try {
      const result = await listAssets(1, 50, undefined, 'image')
      setAssetList(result.items)
    } catch { /* keep empty */ }
    setLoadingAssets(false)
  }

  const handleCreate = async () => {
    if (!formName.trim() || !formImageUrl.trim()) return
    setCreating(true)
    try {
      await createAvatar({
        name: formName.trim(),
        gender: formGender,
        style: formStyle,
        preview_image_url: formImageUrl.trim(),
        description: formDesc.trim(),
        clothing: formClothing.trim(),
        age_range: formAge,
      })
      await reloadAvatars()
      // Reset form
      setFormName(''); setFormDesc(''); setFormClothing(''); setFormImageUrl('')
      setShowCreate(false)
    } catch { /* ignore */ }
    setCreating(false)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="p-6 rounded-2xl border border-neutral-200 bg-white shadow-card">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-[22px] font-semibold text-neutral-900">选择AI数字人</h3>
          <div className="flex items-center gap-2">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="h-9 px-3 rounded-md border border-neutral-300 text-sm bg-white focus:border-primary-500 outline-none"
            >
              <option value="全部">全部</option>
              <option value="商务">商务</option>
              <option value="亲和">亲和</option>
              <option value="权威">权威</option>
            </select>
            <Button
              size="sm"
              onClick={() => setShowCreate(true)}
              className="bg-gradient-brand text-white hover:brightness-110 h-9 px-3"
            >
              <Plus className="w-4 h-4 mr-1" />
              新增数字人
            </Button>
          </div>
        </div>

        {/* Avatar Grid */}
        {loading ? (
          <div className="text-center py-12 text-neutral-400">
            <Loader2 className="w-5 h-5 animate-spin inline-block mr-2" />
            加载中...
          </div>
        ) : filteredAvatars.length === 0 ? (
          <div className="text-center py-12 text-neutral-400">暂无可用数字人</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {filteredAvatars.map((avatar, idx) => (
              <motion.div
                key={avatar.id}
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  delay: idx * 0.08,
                  duration: 0.4,
                  ease: [0.34, 1.56, 0.64, 1] as [number, number, number, number],
                }}
                onClick={() => handleSelect(avatar)}
                className={cn(
                  'relative cursor-pointer rounded-xl overflow-hidden group transition-all duration-300',
                  state.selectedAvatarId === avatar.id
                    ? 'ring-[3px] ring-primary-500 shadow-card-gradient'
                    : 'hover:shadow-card-hover hover:-translate-y-1',
                )}
              >
                {/* Selected Checkmark */}
                {state.selectedAvatarId === avatar.id && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                    className="absolute top-2 left-2 z-10 w-6 h-6 rounded-full bg-primary-500 text-white flex items-center justify-center"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </motion.div>
                )}

                {/* Delete button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setDeleteTarget(avatar)
                  }}
                  className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full bg-red-500/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                >
                  <Trash2 className="w-3 h-3" />
                </button>

                {/* Image */}
                <div className="aspect-square overflow-hidden">
                  <img
                    src={avatar.preview_image_url}
                    alt={avatar.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  {/* Hover Overlay */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center pointer-events-none">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={(e) => {
                        e.stopPropagation()
                        setPreviewAvatar(avatar.id)
                      }}
                      className="bg-white/90 hover:bg-white text-neutral-900 pointer-events-auto"
                    >
                      <Play className="w-3.5 h-3.5 mr-1" />
                      预览
                    </Button>
                  </div>
                </div>

                {/* Info */}
                <div className="p-3 text-center">
                  <p className="text-sm font-semibold text-neutral-900">{avatar.name}</p>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-600 text-[11px] mt-1">
                    {styleMap[avatar.style] || avatar.style}
                    {avatar.is_custom && ' · 自定义'}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* Preview Modal */}
        <Dialog open={!!previewAvatar} onOpenChange={() => setPreviewAvatar(null)}>
          <DialogContent className="sm:max-w-[480px]">
            <DialogHeader>
              <DialogTitle>数字人预览</DialogTitle>
              <DialogDescription>{previewData?.name}</DialogDescription>
            </DialogHeader>
            {previewData && (
              <div className="space-y-4">
                <div className="aspect-square rounded-xl overflow-hidden">
                  <img
                    src={previewData.preview_image_url}
                    alt={previewData.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-sm text-neutral-500">{previewData.description}</p>
              </div>
            )}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setPreviewAvatar(null)}>
                关闭
              </Button>
              {previewData && (
                <Button
                  onClick={() => {
                    handleSelect(previewData)
                    setPreviewAvatar(null)
                  }}
                  className="bg-gradient-brand text-white hover:brightness-110"
                >
                  选择此数字人
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
          <DialogContent className="sm:max-w-[400px]">
            <DialogHeader>
              <DialogTitle>确认删除</DialogTitle>
              <DialogDescription>
                确定要删除数字人「{deleteTarget?.name}」吗？此操作不可撤销。
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setDeleteTarget(null)}>取消</Button>
              <Button onClick={handleDelete} className="bg-red-500 text-white hover:bg-red-600">
                确认删除
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Create Avatar Modal */}
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogContent className="sm:max-w-[520px] max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>新增数字人</DialogTitle>
              <DialogDescription>创建一个自定义数字人，可从素材库选择头像</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {/* Name */}
              <div>
                <label className="text-sm font-medium text-neutral-700">名称 *</label>
                <Input
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="例如：小明-商务"
                  className="mt-1"
                />
              </div>
              {/* Gender + Style */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-neutral-700">性别</label>
                  <select
                    value={formGender}
                    onChange={(e) => setFormGender(e.target.value)}
                    className="mt-1 w-full h-9 px-3 rounded-md border border-neutral-300 text-sm bg-white focus:border-primary-500 outline-none"
                  >
                    <option value="female">女</option>
                    <option value="male">男</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-neutral-700">风格</label>
                  <select
                    value={formStyle}
                    onChange={(e) => setFormStyle(e.target.value)}
                    className="mt-1 w-full h-9 px-3 rounded-md border border-neutral-300 text-sm bg-white focus:border-primary-500 outline-none"
                  >
                    <option value="professional">商务</option>
                    <option value="casual">亲和</option>
                    <option value="friendly">知性</option>
                    <option value="luxury">高端</option>
                  </select>
                </div>
              </div>
              {/* Age + Clothing */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-neutral-700">年龄段</label>
                  <select
                    value={formAge}
                    onChange={(e) => setFormAge(e.target.value)}
                    className="mt-1 w-full h-9 px-3 rounded-md border border-neutral-300 text-sm bg-white focus:border-primary-500 outline-none"
                  >
                    <option value="20-30">20-30</option>
                    <option value="30-40">30-40</option>
                    <option value="40-50">40-50</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-neutral-700">着装</label>
                  <Input
                    value={formClothing}
                    onChange={(e) => setFormClothing(e.target.value)}
                    placeholder="例如：商务套装"
                    className="mt-1"
                  />
                </div>
              </div>
              {/* Description */}
              <div>
                <label className="text-sm font-medium text-neutral-700">描述</label>
                <Input
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="例如：专业干练，适合商务场景"
                  className="mt-1"
                />
              </div>
              {/* Preview Image */}
              <div>
                <label className="text-sm font-medium text-neutral-700">头像图片 *</label>
                <div className="flex gap-2 mt-1">
                  <Input
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    placeholder="输入图片URL或从素材库选择"
                    className="flex-1"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={openAssetPicker}
                    className="flex-shrink-0"
                  >
                    <FolderOpen className="w-4 h-4 mr-1" />
                    素材库
                  </Button>
                </div>
                {formImageUrl && (
                  <img
                    src={formImageUrl}
                    alt="预览"
                    className="mt-2 w-20 h-20 rounded-lg object-cover border border-neutral-200"
                  />
                )}
              </div>
              {/* Asset Picker */}
              {showAssetPicker && (
                <div className="border border-neutral-200 rounded-lg p-3">
                  <p className="text-sm font-medium text-neutral-700 mb-2">素材库 — 图片</p>
                  {loadingAssets ? (
                    <div className="text-center py-4 text-neutral-400 text-sm">
                      <Loader2 className="w-4 h-4 animate-spin inline-block mr-1" />
                      加载中...
                    </div>
                  ) : assetList.length === 0 ? (
                    <p className="text-sm text-neutral-400 text-center py-4">
                      暂无图片素材，请先到素材库上传
                    </p>
                  ) : (
                    <div className="grid grid-cols-4 gap-2 max-h-[200px] overflow-y-auto">
                      {assetList.map((asset) => (
                        <button
                          key={asset.id}
                          onClick={() => {
                            setFormImageUrl(asset.url)
                            setShowAssetPicker(false)
                          }}
                          className={cn(
                            'relative aspect-square rounded-lg overflow-hidden border-2 transition-all',
                            formImageUrl === asset.url
                              ? 'border-primary-500'
                              : 'border-transparent hover:border-primary-300',
                          )}
                        >
                          <img
                            src={asset.thumbnail_url || asset.url}
                            alt={asset.name}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <DialogFooter className="mt-4">
              <Button variant="ghost" onClick={() => setShowCreate(false)}>取消</Button>
              <Button
                onClick={handleCreate}
                disabled={!formName.trim() || !formImageUrl.trim() || creating}
                className="bg-gradient-brand text-white hover:brightness-110 disabled:opacity-40"
              >
                {creating && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
                创建数字人
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Bottom Navigation */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-neutral-100">
          <Button variant="ghost" onClick={onPrev} className="text-neutral-700">
            <ChevronLeft className="w-4 h-4 mr-1" />
            上一步
          </Button>
          <Button
            onClick={onNext}
            disabled={state.selectedAvatarId === null}
            className="bg-gradient-brand text-white hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            下一步：配音设置
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </Card>
    </motion.div>
  )
}

/* ================================================================== */
/*  STEP 3: VOICE CONFIGURATION                                        */
/* ================================================================== */
function Step3Voice({
  state,
  update,
  onNext,
  onPrev,
}: {
  state: WizardState
  update: (p: Partial<WizardState>) => void
  onNext: () => void
  onPrev: () => void
}) {
  const [voices, setVoices] = useState<TTSVoice[]>([])
  const [loadingVoices, setLoadingVoices] = useState(true)
  const [playingVoice, setPlayingVoice] = useState<string | null>(null)
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null)

  // Fetch voices from API on mount
  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoadingVoices(true)
      try {
        const data = await getTTSVoices()
        if (!cancelled) setVoices(data)
      } catch { /* keep empty */ }
      if (!cancelled) setLoadingVoices(false)
    }
    load()
    return () => {
      cancelled = true
      if (audioElement) {
        audioElement.pause()
        audioElement.src = ''
      }
    }
  }, [])

  const handlePlayVoice = async (voice: TTSVoice) => {
    // Stop current playback
    if (audioElement) {
      audioElement.pause()
      audioElement.src = ''
    }

    if (playingVoice === voice.id) {
      setPlayingVoice(null)
      return
    }

    setPlayingVoice(voice.id)

    // Use pre-generated sample file if available, otherwise synthesize on the fly
    const audioUrl = voice.preview_url
      ? `${API_BASE}/static/voices/${voice.id}.mp3`
      : null

    if (audioUrl) {
      const audio = new Audio(audioUrl)
      audio.onended = () => setPlayingVoice(null)
      audio.onerror = () => setPlayingVoice(null)
      setAudioElement(audio)
      audio.play()
      return
    }

    try {
      const result = await synthesizeTTS({
        voice_id: voice.id,
        text: '你好，欢迎使用AI口播短视频生成平台。我是' + voice.name + '，这是音色试听。',
        speed: state.voiceSpeed,
      })
      const audio = new Audio(`${API_BASE}/tts/${result.id}/preview`)
      audio.onended = () => setPlayingVoice(null)
      audio.onerror = () => setPlayingVoice(null)
      setAudioElement(audio)
      audio.play()
    } catch {
      setPlayingVoice(null)
    }
  }

  const speedLabels: Record<number, string> = {
    0.5: '0.5x 慢速',
    0.75: '0.75x 较慢',
    1.0: '1.0x 正常',
    1.25: '1.25x 较快',
    1.5: '1.5x 快速',
    2.0: '2.0x 急速',
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="p-6 rounded-2xl border border-neutral-200 bg-white shadow-card">
        {/* Voice Selection */}
        <h3 className="text-[22px] font-semibold text-neutral-900 mb-5">选择配音音色</h3>

        {loadingVoices ? (
          <div className="text-center py-8 text-neutral-400 mb-8">
            <Loader2 className="w-5 h-5 animate-spin inline-block mr-2" />
            加载音色列表...
          </div>
        ) : voices.length === 0 ? (
          <div className="text-center py-8 text-neutral-400 mb-8">暂无可用音色</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-8">
            {voices.map((voice, idx) => (
              <motion.div
                key={voice.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06, duration: 0.3 }}
                onClick={() => update({ selectedVoiceId: voice.id, selectedVoiceName: voice.name, selectedVoiceProvider: voice.provider })}
                className={cn(
                  'flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all duration-200',
                  state.selectedVoiceId === voice.id
                    ? 'border-primary-500 bg-primary-50'
                    : 'border-neutral-200 bg-white hover:border-primary-300 hover:bg-neutral-50',
                )}
              >
                <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                  <Mic className="w-5 h-5 text-primary-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-neutral-900">{voice.name}</p>
                    <Badge variant="secondary" className="text-[10px]">
                      {voice.gender === 'female' ? '女' : voice.gender === 'male' ? '男' : voice.gender}
                    </Badge>
                  </div>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {voice.style}
                  </p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    handlePlayVoice(voice)
                  }}
                  className={cn(
                    'p-2 rounded-full transition-all flex-shrink-0',
                    playingVoice === voice.id
                      ? 'bg-primary-500 text-white animate-pulse'
                      : 'bg-neutral-100 text-neutral-500 hover:bg-primary-100 hover:text-primary-500',
                  )}
                >
                  {playingVoice === voice.id ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                </button>
                <div
                  className={cn(
                    'w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors',
                    state.selectedVoiceId === voice.id
                      ? 'border-primary-500 bg-primary-500'
                      : 'border-neutral-300',
                  )}
                >
                  {state.selectedVoiceId === voice.id && <Check className="w-2.5 h-2.5 text-white" />}
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* Voice Parameters */}
        <div className="space-y-6 border-t border-neutral-100 pt-6">
          {/* Speed Slider */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h5 className="text-sm font-semibold text-neutral-900">语速调节</h5>
              <span className="text-xs text-neutral-500">
                {speedLabels[state.voiceSpeed] || `${state.voiceSpeed}x`}
              </span>
            </div>
            <Slider
              value={[state.voiceSpeed]}
              onValueChange={(v) => update({ voiceSpeed: v[0] })}
              min={0.5}
              max={2.0}
              step={0.25}
              className="w-full"
            />
            <div className="flex justify-between mt-2 text-[11px] text-neutral-400">
              <span>0.5x</span>
              <span>1.0x</span>
              <span>1.5x</span>
              <span>2.0x</span>
            </div>
          </div>

          {/* Emotion Style */}
          <div>
            <h5 className="text-sm font-semibold text-neutral-900 mb-3">情绪风格</h5>
            <div className="flex gap-2">
              {emotionStyles.map((style) => (
                <button
                  key={style.value}
                  onClick={() => update({ emotionStyle: style.value })}
                  className={cn(
                    'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                    state.emotionStyle === style.value
                      ? 'bg-primary-500 text-white'
                      : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200',
                  )}
                >
                  {style.label}
                </button>
              ))}
            </div>
          </div>

          {/* Pause Settings */}
          <div>
            <h5 className="text-sm font-semibold text-neutral-900 mb-3">停顿设置</h5>
            <div className="space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <Checkbox
                  checked={state.pauseAtPunctuation}
                  onCheckedChange={(checked) => update({ pauseAtPunctuation: checked === true })}
                />
                <span className="text-sm text-neutral-700">在标点处添加自然停顿</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <Checkbox
                  checked={state.pauseAtParagraph}
                  onCheckedChange={(checked) => update({ pauseAtParagraph: checked === true })}
                />
                <span className="text-sm text-neutral-700">段落间长停顿</span>
              </label>
            </div>
          </div>

          {/* Pitch */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h5 className="text-sm font-semibold text-neutral-900">音调微调</h5>
              <span className="text-xs text-neutral-500">{state.voicePitch > 0 ? `+${state.voicePitch}` : state.voicePitch}</span>
            </div>
            <Slider
              value={[state.voicePitch]}
              onValueChange={(v) => update({ voicePitch: v[0] })}
              min={-10}
              max={10}
              step={1}
              className="w-full"
            />
            <div className="flex justify-between mt-2 text-[11px] text-neutral-400">
              <span>低沉</span>
              <span>默认</span>
              <span>高昂</span>
            </div>
          </div>
        </div>

        {/* Bottom Navigation */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-neutral-100">
          <Button variant="ghost" onClick={onPrev} className="text-neutral-700">
            <ChevronLeft className="w-4 h-4 mr-1" />
            上一步
          </Button>
          <Button
            onClick={onNext}
            className="bg-gradient-brand text-white hover:brightness-110"
          >
            下一步：视频模板
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </Card>
    </motion.div>
  )
}


/* ================================================================== */
/*  STEP 4: TEMPLATE & BACKGROUND                                      */
/* ================================================================== */
function Step4Template({
  state,
  update,
  onNext,
  onPrev,
}: {
  state: WizardState
  update: (p: Partial<WizardState>) => void
  onNext: () => void
  onPrev: () => void
}) {
  const [templates, setTemplates] = useState<TemplateItem[]>([])
  const [loadingTemplates, setLoadingTemplates] = useState(true)
  const [templateFilter, setTemplateFilter] = useState('全部')
  const [previewTemplate, setPreviewTemplate] = useState<string | null>(null)

  // Background & BGM assets from API
  const [bgAssets, setBgAssets] = useState<AssetItem[]>([])
  const [bgmAssets, setBgmAssets] = useState<AssetItem[]>([])
  const [loadingAssets, setLoadingAssets] = useState(false)

  // Mock fallback when backend is unavailable
  const MOCK_TEMPLATES: TemplateItem[] = [
    {
      id: 'mock-001',
      name: '餐饮门店推广',
      category: '本地生活',
      thumbnail_url: '/template-restaurant.jpg',
      duration: 15,
      aspect_ratio: '9:16',
      tags: ['餐饮', '促销'],
      is_active: true,
    },
    {
      id: 'mock-002',
      name: '房产项目介绍',
      category: '销售获客',
      thumbnail_url: '/template-realestate.jpg',
      duration: 20,
      aspect_ratio: '9:16',
      tags: ['房产', '介绍'],
      is_active: true,
    },
    {
      id: 'mock-003',
      name: '电商商品种草',
      category: '电商运营',
      thumbnail_url: '/template-ecommerce.jpg',
      duration: 15,
      aspect_ratio: '9:16',
      tags: ['电商', '种草'],
      is_active: true,
    },
    {
      id: 'mock-004',
      name: '活动促销宣传',
      category: '通用',
      thumbnail_url: '/bg-nature.jpg',
      duration: 15,
      aspect_ratio: '9:16',
      tags: ['促销', '活动'],
      is_active: true,
    },
  ]

  // Fetch templates from API
  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoadingTemplates(true)
      try {
        const data = await listTemplates()
        if (!cancelled) setTemplates(data.length > 0 ? data : MOCK_TEMPLATES)
      } catch {
        if (!cancelled) setTemplates(MOCK_TEMPLATES)
      }
      if (!cancelled) setLoadingTemplates(false)
    }
    load()
    return () => { cancelled = true }
  }, [])

  // Fetch background & BGM assets
  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoadingAssets(true)
      try {
        const [bgResult, bgmResult] = await Promise.all([
          listAssets(1, 50, 'background'),
          listAssets(1, 50, 'bgm'),
        ])
        if (!cancelled) {
          setBgAssets(bgResult.items)
          setBgmAssets(bgmResult.items)
        }
      } catch { /* keep empty */ }
      if (!cancelled) setLoadingAssets(false)
    }
    load()
    return () => { cancelled = true }
  }, [])

  // Derive categories from template data
  const categories = ['全部', ...Array.from(new Set(templates.map((t) => t.category)))]

  const filteredTemplates =
    templateFilter === '全部'
      ? templates
      : templates.filter((t) => t.category === templateFilter)

  const toggleSticker = (id: number) => {
    const current = state.stickersEnabled
    if (current.includes(id)) {
      update({ stickersEnabled: current.filter((s) => s !== id) })
    } else {
      update({ stickersEnabled: [...current, id] })
    }
  }

  const previewData = previewTemplate ? templates.find((t) => t.id === previewTemplate) : null

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'flame': return <Flame className="w-4 h-4" />
      case 'star': return <Star className="w-4 h-4" />
      case 'clock': return <ClockIcon className="w-4 h-4" />
      case 'thumbs-up': return <ThumbsUp className="w-4 h-4" />
      default: return <Star className="w-4 h-4" />
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Template Selection Card */}
      <Card className="p-6 rounded-2xl border border-neutral-200 bg-white shadow-card">
        <h3 className="text-[22px] font-semibold text-neutral-900 mb-5">选择视频模板</h3>

        {/* Category Tabs */}
        <div className="flex gap-1 mb-5 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setTemplateFilter(cat)}
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap',
                templateFilter === cat
                  ? 'bg-primary-500 text-white'
                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200',
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Template Grid */}
        {loadingTemplates ? (
          <div className="text-center py-10 text-neutral-400">
            <Loader2 className="w-5 h-5 animate-spin inline-block mr-2" />
            加载模板列表...
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="text-center py-10 text-neutral-400">暂无可用模板</div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={templateFilter}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-2 md:grid-cols-3 gap-5"
            >
              {filteredTemplates.map((tmpl, idx) => (
                <motion.div
                  key={tmpl.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.08, duration: 0.4 }}
                  onClick={() => update({ selectedTemplateId: tmpl.id, selectedTemplateName: tmpl.name })}
                  className={cn(
                    'relative cursor-pointer rounded-xl overflow-hidden group transition-all',
                    state.selectedTemplateId === tmpl.id
                      ? 'ring-[3px] ring-primary-500'
                      : 'hover:shadow-card-hover hover:-translate-y-1',
                  )}
                >
                  {/* Selected Checkmark */}
                  {state.selectedTemplateId === tmpl.id && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                      className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full bg-primary-500 text-white flex items-center justify-center"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </motion.div>
                  )}

                  {/* Thumbnail */}
                  <div className="aspect-[9/16] overflow-hidden relative">
                    <img
                      src={tmpl.thumbnail_url}
                      alt={tmpl.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-opacity duration-150 flex items-center justify-center">
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={(e) => {
                            e.stopPropagation()
                            setPreviewTemplate(tmpl.id)
                          }}
                          className="bg-white/90 hover:bg-white text-neutral-900"
                        >
                          <Play className="w-3.5 h-3.5 mr-1" />
                          预览
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Info */}
                  <div className="p-3">
                    <p className="text-sm font-semibold text-neutral-900">{tmpl.name}</p>
                    <div className="flex gap-1.5 mt-1.5">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 text-[10px]">
                        {tmpl.aspect_ratio}
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 text-[10px]">
                        {tmpl.duration}s
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </AnimatePresence>
        )}
      </Card>

      {/* Template Parameter Editing */}
      {state.selectedTemplateId && (
        <Card className="p-6 rounded-2xl border border-neutral-200 bg-white shadow-card">
          <h3 className="text-[22px] font-semibold text-neutral-900 mb-5">模板参数</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Title */}
            <div>
              <label className="text-sm font-medium text-neutral-700 mb-1.5 block">
                主标题 <span className="text-neutral-400 text-xs">（15字以内）</span>
              </label>
              <Input
                value={state.templateTitle}
                onChange={(e) => update({ templateTitle: e.target.value })}
                placeholder="输入视频主标题"
                maxLength={15}
                className="h-10"
              />
              <p className="text-xs text-neutral-400 mt-1">{state.templateTitle.length}/15</p>
            </div>

            {/* Subtitle */}
            <div>
              <label className="text-sm font-medium text-neutral-700 mb-1.5 block">
                副标题 <span className="text-neutral-400 text-xs">（选填，20字以内）</span>
              </label>
              <Input
                value={state.templateSubtitle}
                onChange={(e) => update({ templateSubtitle: e.target.value })}
                placeholder="输入视频副标题"
                maxLength={20}
                className="h-10"
              />
              <p className="text-xs text-neutral-400 mt-1">{state.templateSubtitle.length}/20</p>
            </div>

            {/* Primary Color */}
            <div>
              <label className="text-sm font-medium text-neutral-700 mb-1.5 block">主题色</label>
              <div className="flex items-center gap-3">
                <div className="grid grid-cols-6 gap-2">
                  {presetColors.slice(0, 6).map((color) => (
                    <button
                      key={color}
                      onClick={() => update({ templatePrimaryColor: color })}
                      className={cn(
                        'w-7 h-7 rounded-md border-2 transition-all',
                        state.templatePrimaryColor === color
                          ? 'border-primary-500 scale-110'
                          : 'border-neutral-200 hover:border-neutral-400',
                      )}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="text"
                    value={state.templatePrimaryColor}
                    onChange={(e) => update({ templatePrimaryColor: e.target.value })}
                    className="w-28 h-8 text-sm"
                    placeholder="#FF6B35"
                  />
                  <div
                    className="w-8 h-8 rounded-md border border-neutral-200 flex-shrink-0"
                    style={{ backgroundColor: state.templatePrimaryColor }}
                  />
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Background Selection Card */}
      <Card className="p-6 rounded-2xl border border-neutral-200 bg-white shadow-card">
        <h3 className="text-[22px] font-semibold text-neutral-900 mb-5">选择背景</h3>

        {/* Background Tabs */}
        <div className="flex gap-1 mb-5">
          {[
            { key: 'image' as const, label: '图片背景', icon: Image },
            { key: 'video' as const, label: '视频背景', icon: Video },
            { key: 'color' as const, label: '纯色背景', icon: Palette },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => update({ backgroundTab: tab.key })}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all',
                state.backgroundTab === tab.key
                  ? 'bg-primary-500 text-white'
                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200',
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {state.backgroundTab === 'image' && (
            <motion.div
              key="bg-image"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {loadingAssets ? (
                <div className="text-center py-6 text-neutral-400">
                  <Loader2 className="w-4 h-4 animate-spin inline-block mr-2" />
                  加载背景素材...
                </div>
              ) : bgAssets.filter((a) => a.type === 'image').length === 0 ? (
                <div className="text-center py-6 text-neutral-400">暂无背景素材</div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {bgAssets
                    .filter((a) => a.type === 'image')
                    .map((bg) => (
                      <div
                        key={bg.id}
                        onClick={() =>
                          update({
                            selectedBackgroundId: bg.id,
                            selectedBackgroundUrl: bg.url,
                            selectedBackgroundName: bg.name,
                          })
                        }
                        className={cn(
                          'relative cursor-pointer rounded-lg overflow-hidden border-2 transition-all',
                          state.selectedBackgroundId === bg.id
                            ? 'border-primary-500'
                            : 'border-transparent hover:border-neutral-300',
                        )}
                      >
                        {state.selectedBackgroundId === bg.id && (
                          <div className="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-primary-500 text-white flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </div>
                        )}
                        <img
                          src={bg.thumbnail_url || bg.url}
                          alt={bg.name}
                          className="w-full aspect-video object-cover"
                        />
                        <p className="text-xs text-neutral-600 p-2 text-center truncate">
                          {bg.name}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </motion.div>
          )}

          {state.backgroundTab === 'video' && (
            <motion.div
              key="bg-video"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {bgAssets.filter((a) => a.type === 'video').length === 0 ? (
                <div className="text-center py-6 text-neutral-400">暂无视频背景素材</div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {bgAssets
                    .filter((a) => a.type === 'video')
                    .map((bg) => (
                      <div
                        key={`video-${bg.id}`}
                        onClick={() =>
                          update({
                            selectedBackgroundId: bg.id,
                            selectedBackgroundUrl: bg.url,
                            selectedBackgroundName: bg.name,
                          })
                        }
                        className={cn(
                          'relative cursor-pointer rounded-lg overflow-hidden border-2 transition-all',
                          state.selectedBackgroundId === bg.id
                            ? 'border-primary-500'
                            : 'border-transparent hover:border-neutral-300',
                        )}
                      >
                        {state.selectedBackgroundId === bg.id && (
                          <div className="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-primary-500 text-white flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </div>
                        )}
                        <div className="relative aspect-video">
                          <img
                            src={bg.thumbnail_url || bg.url}
                            alt={bg.name}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                            <Play className="w-6 h-6 text-white" />
                          </div>
                        </div>
                        <p className="text-xs text-neutral-600 p-2 text-center truncate">
                          {bg.name}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </motion.div>
          )}

          {state.backgroundTab === 'color' && (
            <motion.div
              key="bg-color"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              <div className="grid grid-cols-6 md:grid-cols-12 gap-3">
                {presetColors.map((color) => (
                  <button
                    key={color}
                    onClick={() => update({ selectedColor: color })}
                    className={cn(
                      'w-full aspect-square rounded-lg border-2 transition-all',
                      state.selectedColor === color
                        ? 'border-primary-500 scale-110'
                        : 'border-neutral-200 hover:border-neutral-400',
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-neutral-600">自定义颜色：</span>
                <Input
                  type="text"
                  value={state.selectedColor}
                  onChange={(e) => update({ selectedColor: e.target.value })}
                  className="w-32 h-9 text-sm"
                  placeholder="#3D3A5C"
                />
                <div
                  className="w-9 h-9 rounded-lg border border-neutral-200"
                  style={{ backgroundColor: state.selectedColor }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {/* BGM Selection Card */}
      <Card className="p-6 rounded-2xl border border-neutral-200 bg-white shadow-card">
        <h3 className="text-[22px] font-semibold text-neutral-900 mb-5">选择背景音乐</h3>
        {loadingAssets ? (
          <div className="text-center py-6 text-neutral-400">
            <Loader2 className="w-4 h-4 animate-spin inline-block mr-2" />
            加载音乐素材...
          </div>
        ) : (
          <div className="space-y-2">
            {/* No BGM option */}
            <div
              key="no-bgm"
              onClick={() =>
                update({
                  selectedBgmId: null,
                  selectedBgmUrl: '',
                  selectedBgmName: '',
                })
              }
              className={cn(
                'flex items-center gap-4 p-3 rounded-lg border cursor-pointer transition-all',
                state.selectedBgmId === null
                  ? 'border-primary-500 bg-primary-50'
                  : 'border-neutral-100 hover:border-neutral-200 hover:bg-neutral-50',
              )}
            >
              <div className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center flex-shrink-0">
                <Music className="w-4 h-4 text-neutral-500" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-neutral-900">无背景音乐</p>
              </div>
              <div
                className={cn(
                  'w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0',
                  state.selectedBgmId === null
                    ? 'border-primary-500 bg-primary-500'
                    : 'border-neutral-300',
                )}
              >
                {state.selectedBgmId === null && <Check className="w-2.5 h-2.5 text-white" />}
              </div>
            </div>
            {bgmAssets.map((bgm) => (
              <div
                key={bgm.id}
                onClick={() =>
                  update({
                    selectedBgmId: bgm.id,
                    selectedBgmUrl: bgm.url,
                    selectedBgmName: bgm.name,
                  })
                }
                className={cn(
                  'flex items-center gap-4 p-3 rounded-lg border cursor-pointer transition-all',
                  state.selectedBgmId === bgm.id
                    ? 'border-primary-500 bg-primary-50'
                    : 'border-neutral-100 hover:border-neutral-200 hover:bg-neutral-50',
                )}
              >
                <div className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center flex-shrink-0">
                  <Music className="w-4 h-4 text-neutral-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-neutral-900">{bgm.name}</p>
                </div>
                {bgm.duration && (
                  <span className="text-xs text-neutral-500 flex-shrink-0">
                    {Math.round(bgm.duration)}s
                  </span>
                )}
                {bgm.tags.length > 0 && (
                  <Badge variant="secondary" className="text-[10px] flex-shrink-0">
                    {bgm.tags[0]}
                  </Badge>
                )}
                <div
                  className={cn(
                    'w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0',
                    state.selectedBgmId === bgm.id
                      ? 'border-primary-500 bg-primary-500'
                      : 'border-neutral-300',
                  )}
                >
                  {state.selectedBgmId === bgm.id && <Check className="w-2.5 h-2.5 text-white" />}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Sticker Toggles */}
      <Card className="p-6 rounded-2xl border border-neutral-200 bg-white shadow-card">
        <h3 className="text-[22px] font-semibold text-neutral-900 mb-5">装饰贴纸</h3>
        <div className="flex flex-wrap gap-3">
          {stickerOptions.map((sticker) => {
            const isEnabled = state.stickersEnabled.includes(sticker.id)
            return (
              <button
                key={sticker.id}
                onClick={() => toggleSticker(sticker.id)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all border',
                  isEnabled
                    ? 'bg-primary-50 border-primary-500 text-primary-600'
                    : 'bg-neutral-50 border-neutral-200 text-neutral-600 hover:border-neutral-300',
                )}
              >
                {getIcon(sticker.icon)}
                {sticker.name}
              </button>
            )
          })}
        </div>
      </Card>

      {/* Template Preview Modal */}
      <Dialog open={!!previewTemplate} onOpenChange={() => setPreviewTemplate(null)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>模板预览</DialogTitle>
            <DialogDescription>{previewData?.name}</DialogDescription>
          </DialogHeader>
          {previewData && (
            <div className="space-y-4">
              <div className="aspect-[9/16] rounded-xl overflow-hidden max-h-[400px]">
                <img
                  src={previewData.thumbnail_url}
                  alt={previewData.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium text-neutral-700">模板图层</p>
                <div className="flex flex-wrap gap-2">
                  {['数字人层', '字幕层', '标题层', '背景层', 'BGM层'].map((layer) => (
                    <span
                      key={layer}
                      className="inline-flex items-center px-2 py-1 rounded-md bg-neutral-100 text-neutral-600 text-xs"
                    >
                      {layer}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPreviewTemplate(null)}>
              关闭
            </Button>
            {previewData && (
              <Button
                onClick={() => {
                  update({ selectedTemplateId: previewData.id })
                  setPreviewTemplate(null)
                }}
                className="bg-gradient-brand text-white hover:brightness-110"
              >
                使用此模板
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bottom Navigation */}
      <Card className="p-6 rounded-2xl border border-neutral-200 bg-white shadow-card">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={onPrev} className="text-neutral-700">
            <ChevronLeft className="w-4 h-4 mr-1" />
            上一步
          </Button>
          <Button
            onClick={onNext}
            disabled={state.selectedTemplateId === null}
            className="bg-gradient-brand text-white hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            下一步：生成视频
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </Card>
    </motion.div>
  )
}

/* ================================================================== */
/*  STEP 5: PREVIEW & GENERATE                                         */
/* ================================================================== */
function Step5Preview({
  state,
  update,
  onPrev,
}: {
  state: WizardState
  update: (p: Partial<WizardState>) => void
  onPrev: () => void
}) {
  const [summaryOpen, setSummaryOpen] = useState(true)
  const [isGenerating, setIsGenerating] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentGenStep, setCurrentGenStep] = useState(0)
  const [genComplete, setGenComplete] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [showError, setShowError] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Map backend pipeline status to wizard step index (0-5)
  const statusToStep: Record<string, number> = {
    pending: 0,
    queued: 0,
    script_generating: 1,
    tts_synthesizing: 2,
    avatar_rendering: 3,
    subtitle_generating: 4,
    video_composing: 5,
    completed: 5,
  }

  const handleGenerate = async () => {
    setIsGenerating(true)
    setShowError(false)
    setErrorMessage('')
    setProgress(0)
    setCurrentGenStep(0)
    setGenComplete(false)
    update({ generationStatus: 'generating' })

    try {
      // Create video task on backend → pipeline starts in background
      const result = await createVideoTask({
        script_content: state.scriptContent,
        script_title: state.scriptTitle,
        avatar_id: state.selectedAvatarId!,
        avatar_name: state.selectedAvatarName,
        voice_id: state.selectedVoiceId!,
        voice_name: state.selectedVoiceName,
        voice_provider: state.selectedVoiceProvider || 'mock',
        voice_speed: state.voiceSpeed,
        voice_pitch: state.voicePitch,
        emotion_style: state.emotionStyle,
        pause_config: {
          punctuation: state.pauseAtPunctuation,
          paragraph: state.pauseAtParagraph,
        },
        template_id: state.selectedTemplateId || '',
        template_name: state.selectedTemplateName,
        template_title: state.templateTitle,
        template_subtitle: state.templateSubtitle,
        template_primary_color: state.templatePrimaryColor,
        background: {
          type: state.backgroundTab,
          url: state.selectedBackgroundUrl || undefined,
          color: state.selectedColor || undefined,
        },
        bgm_url: state.selectedBgmUrl || undefined,
        bgm_name: state.selectedBgmName || undefined,
        sticker_ids: state.stickersEnabled,
      })

      const taskId = result.id
      setCurrentGenStep(1)
      setProgress(5)

      // Poll for status updates every 2 seconds
      pollRef.current = setInterval(async () => {
        try {
          const status: VideoTaskStatus = await getVideoTaskStatus(taskId)

          setProgress(status.progress)
          const step = statusToStep[status.status] ?? 0
          setCurrentGenStep(step)

          if (status.status === 'completed') {
            // Done
            if (pollRef.current) clearInterval(pollRef.current)
            pollRef.current = null
            setIsGenerating(false)
            setGenComplete(true)
            setProgress(100)
            setCurrentGenStep(5)
            update({ generationStatus: 'completed' })
          } else if (status.status === 'failed') {
            // Failed
            if (pollRef.current) clearInterval(pollRef.current)
            pollRef.current = null
            setIsGenerating(false)
            setShowError(true)
            setErrorMessage(status.error_message || '视频生成失败，请重试')
            update({ generationStatus: 'failed' })
          }
          // Else: still processing, next poll will update
        } catch (pollErr) {
          console.error('Poll error:', pollErr)
          // Don't stop on transient poll errors
        }
      }, 2000)
    } catch (err: unknown) {
      setIsGenerating(false)
      const msg = err instanceof Error ? err.message : '未知错误'
      console.error('Video generation failed:', msg)
      setShowError(true)
      setErrorMessage(msg)
      update({ generationStatus: 'failed' })
    }
  }

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current)
        pollRef.current = null
      }
    }
  }, [])

  const handleRetry = () => {
    setShowError(false)
    setErrorMessage('')
    handleGenerate()
  }

  const stepStatuses = generationSteps.map((_, idx) => {
    if (idx < currentGenStep) return 'completed'
    if (idx === currentGenStep && isGenerating) return 'processing'
    if (idx === currentGenStep && genComplete) return 'completed'
    return 'pending'
  })

  const statusText: Record<string, string> = {
    pending: '等待中',
    processing: '进行中…',
    completed: '✅ 完成',
  }

  const statusIcons: Record<string, React.ReactNode> = {
    pending: <Clock className="w-4 h-4 text-neutral-400" />,
    processing: <Loader2 className="w-4 h-4 text-primary-500 animate-spin" />,
    completed: <CheckCircle className="w-4 h-4 text-success" />,
  }

  const stepIconMap: Record<string, React.ReactNode> = {
    'file-text': <FileText className="w-4 h-4" />,
    'volume-2': <Volume2 className="w-4 h-4" />,
    'user': <User className="w-4 h-4" />,
    'type': <FileText className="w-4 h-4" />,
    'video': <Video className="w-4 h-4" />,
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Summary Card */}
      <Card className="p-6 rounded-2xl border border-neutral-200 bg-white shadow-card">
        <button
          onClick={() => setSummaryOpen(!summaryOpen)}
          className="flex items-center justify-between w-full"
        >
          <h3 className="text-[22px] font-semibold text-neutral-900">生成设置摘要</h3>
          <ChevronRight
            className={cn(
              'w-5 h-5 text-neutral-400 transition-transform',
              summaryOpen && 'rotate-90',
            )}
          />
        </button>

        <AnimatePresence>
          {summaryOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="overflow-hidden"
            >
              <div className="mt-4 space-y-3 pt-4 border-t border-neutral-100">
                {/* Script */}
                <div className="flex items-start gap-3">
                  <FileText className="w-4 h-4 text-neutral-400 mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs text-neutral-500">
                      脚本
                      <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-500 text-[10px]">
                        {state.scriptSource === 'saved' ? '历史记录' : state.scriptSource === 'ai' ? 'AI生成' : '手动输入'}
                      </span>
                    </span>
                    <p className="text-sm text-neutral-900 truncate">
                      {state.scriptTitle || state.scriptContent.slice(0, 40)}
                      {state.scriptContent.length > 40 && '...'}
                    </p>
                  </div>
                </div>

                {/* Avatar */}
                <div className="flex items-center gap-3">
                  <User className="w-4 h-4 text-neutral-400 flex-shrink-0" />
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-neutral-500">数字人</span>
                    {state.selectedAvatarId && (
                      <>
                        {state.selectedAvatarPreviewUrl && (
                          <img
                            src={state.selectedAvatarPreviewUrl}
                            alt={state.selectedAvatarName}
                            className="w-5 h-5 rounded-full object-cover"
                          />
                        )}
                        <span className="text-sm text-neutral-900">
                          {state.selectedAvatarName}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Voice */}
                <div className="flex items-center gap-3">
                  <Volume2 className="w-4 h-4 text-neutral-400 flex-shrink-0" />
                  <div>
                    <span className="text-xs text-neutral-500">配音</span>
                    <p className="text-sm text-neutral-900">
                      {state.selectedVoiceName
                        ? `${state.selectedVoiceName} · ${state.voiceSpeed}x · ${state.emotionStyle}`
                        : '未选择'}
                    </p>
                    {state.selectedVoiceName && (
                      <div className="flex gap-4 mt-1 flex-wrap">
                        <span className="text-xs text-neutral-500">
                          音调：{state.voicePitch > 0 ? `+${state.voicePitch}` : state.voicePitch}
                        </span>
                        <span className="text-xs text-neutral-500">
                          标点停顿：{state.pauseAtPunctuation ? '开' : '关'}
                        </span>
                        <span className="text-xs text-neutral-500">
                          段落停顿：{state.pauseAtParagraph ? '开' : '关'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Template */}
                <div className="flex items-start gap-3">
                  <Video className="w-4 h-4 text-neutral-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <span className="text-xs text-neutral-500">模板</span>
                    <p className="text-sm text-neutral-900">
                      {state.selectedTemplateName || '未选择'}
                    </p>
                    {state.selectedTemplateName && (
                      <div className="flex gap-4 mt-1">
                        {state.templateTitle && (
                          <span className="text-xs text-neutral-500">
                            标题：{state.templateTitle}
                          </span>
                        )}
                        {state.templateSubtitle && (
                          <span className="text-xs text-neutral-500">
                            副标题：{state.templateSubtitle}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                          主题色：
                          <span
                            className="inline-block w-3 h-3 rounded-full border border-neutral-300"
                            style={{ backgroundColor: state.templatePrimaryColor }}
                          />
                          {state.templatePrimaryColor}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Background */}
                <div className="flex items-center gap-3">
                  <Image className="w-4 h-4 text-neutral-400 flex-shrink-0" />
                  <div>
                    <span className="text-xs text-neutral-500">背景</span>
                    <p className="text-sm text-neutral-900">
                      {state.backgroundTab === 'color'
                        ? `纯色 ${state.selectedColor}`
                        : state.selectedBackgroundName || '未选择'}
                    </p>
                  </div>
                </div>

                {/* BGM */}
                <div className="flex items-center gap-3">
                  <Music className="w-4 h-4 text-neutral-400 flex-shrink-0" />
                  <div>
                    <span className="text-xs text-neutral-500">BGM</span>
                    <p className="text-sm text-neutral-900">
                      {state.selectedBgmName || '无背景音乐'}
                    </p>
                  </div>
                </div>

                {/* Stickers */}
                {state.stickersEnabled.length > 0 && (
                  <div className="flex items-center gap-3">
                    <Star className="w-4 h-4 text-neutral-400 flex-shrink-0" />
                    <div>
                      <span className="text-xs text-neutral-500">贴纸</span>
                      <p className="text-sm text-neutral-900">
                        {state.stickersEnabled
                          .map((id) => stickerOptions.find((s) => s.id === id)?.name)
                          .filter(Boolean)
                          .join('、')}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {/* Generate Button Area */}
      {!isGenerating && !genComplete && !showError && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center py-8"
        >
          <Button
            onClick={handleGenerate}
            className="bg-gradient-brand text-white hover:brightness-110 btn-ai-magic h-14 px-10 text-lg font-semibold rounded-xl shadow-card-gradient"
          >
            <Wand2 className="w-5 h-5 mr-2" />
            开始生成视频
          </Button>
          <p className="text-sm text-neutral-500 mt-3">预计生成时间约 2-3 分钟</p>
        </motion.div>
      )}

      {/* Error State */}
      {showError && (
        <motion.div
          initial={{ opacity: 0, x: 0 }}
          animate={{ opacity: 1, x: [0, -4, 4, -4, 4, 0] }}
          transition={{ duration: 0.3 }}
          className="flex flex-col items-center py-8 space-y-4"
        >
          <div className="w-12 h-12 rounded-full bg-error/10 flex items-center justify-center">
            <X className="w-6 h-6 text-error" />
          </div>
          <div className="text-center">
            <h4 className="text-lg font-semibold text-error">视频生成失败</h4>
            <p className="text-sm text-neutral-500 mt-1">{errorMessage || '服务暂时不可用，请稍后重试'}</p>
          </div>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={() => setShowError(false)}>
              返回修改
            </Button>
            <Button onClick={handleRetry} className="bg-gradient-brand text-white hover:brightness-110">
              <RefreshCw className="w-4 h-4 mr-2" />
              重试
            </Button>
          </div>
        </motion.div>
      )}

      {/* Progress Panel */}
      {isGenerating && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          transition={{ duration: 0.4 }}
          className="overflow-hidden"
        >
          <Card className="p-6 rounded-2xl border border-primary-200 bg-white shadow-card">
            {/* Overall Progress */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-neutral-900">总体进度</span>
                <span className="text-sm font-semibold text-primary-500">{progress}%</span>
              </div>
              <Progress value={progress} className="h-2.5" />
              <div className="flex items-center gap-1.5 mt-2 text-xs text-neutral-500">
                <Clock className="w-3.5 h-3.5" />
                <span>预计还需 {Math.max(1, Math.ceil((100 - progress) / 20))} 分钟</span>
              </div>
            </div>

            {/* Step Progress List */}
            <div className="space-y-3">
              {generationSteps.map((step, idx) => (
                <motion.div
                  key={step.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="flex items-center gap-3"
                >
                  <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0 text-primary-500">
                    {stepIconMap[step.icon]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-neutral-900">{step.name}</span>
                      <div className="flex items-center gap-1.5">
                        {statusIcons[stepStatuses[idx]]}
                        <span
                          className={cn(
                            'text-xs',
                            stepStatuses[idx] === 'completed' && 'text-success',
                            stepStatuses[idx] === 'processing' && 'text-primary-500',
                            stepStatuses[idx] === 'pending' && 'text-neutral-400',
                          )}
                        >
                          {statusText[stepStatuses[idx]]}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                      <motion.div
                        className={cn(
                          'h-full rounded-full',
                          stepStatuses[idx] === 'completed' && 'bg-success',
                          stepStatuses[idx] === 'processing' && 'bg-gradient-brand',
                          stepStatuses[idx] === 'pending' && 'bg-neutral-200',
                        )}
                        initial={{ width: '0%' }}
                        animate={{
                          width:
                            stepStatuses[idx] === 'completed'
                              ? '100%'
                              : stepStatuses[idx] === 'processing'
                                ? `${Math.min(100, (progress % 20) * 5)}%`
                                : '0%',
                        }}
                        transition={{ duration: 0.3 }}
                      />
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </Card>
        </motion.div>
      )}

      {/* Result Panel */}
      {genComplete && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="space-y-6"
        >
          {/* Video Player */}
          <Card className="p-6 rounded-2xl border border-neutral-200 bg-white shadow-card">
            <div className="flex flex-col items-center">
              {/* Video Placeholder */}
              <div className="relative w-full max-w-[320px] aspect-[9/16] rounded-2xl overflow-hidden bg-gradient-to-b from-primary-800 to-primary-900 shadow-card-dark">
                {state.selectedAvatarId && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center p-6">
                      {state.selectedAvatarPreviewUrl && (
                        <img
                          src={state.selectedAvatarPreviewUrl}
                          alt={state.selectedAvatarName}
                          className="w-24 h-24 rounded-full object-cover mx-auto mb-4 border-3 border-white/20"
                        />
                      )}
                      <p className="text-white text-sm font-medium">
                        {state.selectedAvatarName}
                      </p>
                      <p className="text-white/60 text-xs mt-2 line-clamp-3">
                        {state.scriptContent.slice(0, 60)}...
                      </p>
                    </div>
                  </div>
                )}

                {/* Play Overlay */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <button
                    onClick={() => setPlaying(!playing)}
                    className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center hover:bg-white/30 transition-colors"
                  >
                    {playing ? (
                      <Pause className="w-6 h-6 text-white" />
                    ) : (
                      <Play className="w-6 h-6 text-white ml-0.5" />
                    )}
                  </button>
                </div>

                {/* Controls */}
                <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/60 to-transparent">
                  <div className="flex items-center gap-2">
                    <button onClick={() => setPlaying(!playing)}>
                      {playing ? (
                        <Pause className="w-4 h-4 text-white" />
                      ) : (
                        <Play className="w-4 h-4 text-white" />
                      )}
                    </button>
                    <div className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden">
                      <div className="h-full w-1/3 bg-white/80 rounded-full" />
                    </div>
                    <Volume2 className="w-4 h-4 text-white" />
                    <Maximize2 className="w-4 h-4 text-white" />
                  </div>
                </div>
              </div>

              {/* Success Message */}
              <div className="text-center mt-4">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <CheckCircle className="w-5 h-5 text-success" />
                  <span className="text-base font-semibold text-success">视频生成完成！</span>
                </div>
                <p className="text-xs text-neutral-500">1080x1920 · {Math.ceil(state.scriptContent.length / 4)}秒 · 12.5MB</p>
              </div>
            </div>
          </Card>

          {/* Action Buttons */}
          <div className="flex flex-wrap justify-center gap-3">
            <Button className="bg-gradient-brand text-white hover:brightness-110">
              <Download className="w-4 h-4 mr-2" />
              下载视频
            </Button>
            <Button variant="outline" className="text-primary-500 border-primary-500 hover:bg-primary-100">
              <RefreshCw className="w-4 h-4 mr-2" />
              重新生成
            </Button>
            <Button variant="ghost" className="text-neutral-700">
              <Link className="w-4 h-4 mr-2" />
              复制链接
            </Button>
          </div>

          <div className="text-center">
            <Button variant="ghost" className="text-neutral-500 hover:text-neutral-700">
              制作下一条
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </motion.div>
      )}

      {/* Bottom Navigation (only when not generating/complete) */}
      {!isGenerating && !genComplete && !showError && (
        <Card className="p-6 rounded-2xl border border-neutral-200 bg-white shadow-card">
          <div className="flex items-center justify-between">
            <Button variant="ghost" onClick={onPrev} className="text-neutral-700">
              <ChevronLeft className="w-4 h-4 mr-1" />
              上一步
            </Button>
          </div>
        </Card>
      )}
    </motion.div>
  )
}
