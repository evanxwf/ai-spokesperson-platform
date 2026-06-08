import { useState, useCallback, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Check,
  ChevronRight,
  ChevronLeft,
  Sparkles,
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
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { avatars, voiceOptions, videoTemplates } from '@/lib/mockData'
import {
  savedScripts,
  voicePresets,
  emotionStyles,
  bgmOptions,
  backgroundOptions,
  presetColors,
  stickerOptions,
  generationSteps,
  initialWizardState,
} from '@/lib/videoData'
import type { WizardState } from '@/lib/videoData'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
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

const stepIcons: Record<number, React.ReactNode> = {
  1: <FileText className="w-4 h-4" />,
  2: <User className="w-4 h-4" />,
  3: <Volume2 className="w-4 h-4" />,
  4: <Video className="w-4 h-4" />,
  5: <Wand2 className="w-4 h-4" />,
}

/* ------------------------------------------------------------------ */
/*  Step Icon Helper                                                   */
/* ------------------------------------------------------------------ */
function getStepIcon(stepId: number) {
  return stepIcons[stepId] || <span className="text-xs font-semibold">{stepId}</span>
}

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

        {steps.map((step, idx) => {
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
  const [activeTab, setActiveTab] = useState<'saved' | 'ai' | 'manual'>(state.scriptSource)
  const [isGenerating, setIsGenerating] = useState(false)
  const [aiProduct, setAiProduct] = useState('')
  const [aiIndustry, setAiIndustry] = useState('')
  const [aiStyle, setAiStyle] = useState('种草')

  const charCount = state.scriptContent.length
  const estDuration = Math.max(1, Math.round(charCount / 4))
  const isValid = charCount > 0

  const handleTabChange = (tab: 'saved' | 'ai' | 'manual') => {
    setActiveTab(tab)
    update({ scriptSource: tab })
  }

  const handleScriptSelect = (script: (typeof savedScripts)[0]) => {
    update({
      selectedScriptId: script.id,
      scriptContent: script.content,
      scriptTitle: script.title,
      scriptSource: 'saved',
    })
  }

  const handleGenerate = () => {
    if (!aiProduct.trim()) return
    setIsGenerating(true)
    setTimeout(() => {
      const generated = `亲测这款${aiProduct}真的超好用！

首先它的外观设计就非常高级，拿在手里质感满满。使用起来特别方便，只需要简单几步就能搞定。

最重要的是效果真的很明显，坚持用了两周，身边的朋友都在问我用了什么。

现在下单还有限时优惠，赶快点击下方链接抢购吧！`
      update({
        scriptContent: generated,
        scriptTitle: `${aiProduct}推广脚本`,
      })
      setIsGenerating(false)
    }, 2000)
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
          <h3 className="text-[22px] font-semibold text-neutral-900">选择或输入脚本</h3>
          <Button variant="outline" size="sm" className="text-primary-500 border-primary-500 hover:bg-primary-100">
            + 新建脚本
          </Button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-neutral-200 mb-6">
          {[
            { key: 'saved' as const, label: '我的脚本' },
            { key: 'ai' as const, label: 'AI生成' },
            { key: 'manual' as const, label: '手动输入' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => handleTabChange(tab.key)}
              className={cn(
                'px-5 py-3 text-sm font-medium transition-all border-b-2',
                activeTab === tab.key
                  ? 'text-primary-500 border-primary-500'
                  : 'text-neutral-500 border-transparent hover:text-neutral-700',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <AnimatePresence mode="wait">
          {activeTab === 'saved' && (
            <motion.div
              key="saved"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              {savedScripts.length > 0 ? (
                savedScripts.map((script, idx) => (
                  <motion.div
                    key={script.id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.06, duration: 0.3 }}
                    onClick={() => handleScriptSelect(script)}
                    className={cn(
                      'flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-all',
                      state.selectedScriptId === script.id
                        ? 'bg-primary-50 border-primary-500'
                        : 'bg-white border-neutral-200 hover:border-primary-300 hover:bg-neutral-50',
                    )}
                  >
                    <div className="mt-0.5">
                      <div
                        className={cn(
                          'w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors',
                          state.selectedScriptId === script.id
                            ? 'border-primary-500 bg-primary-500'
                            : 'border-neutral-300',
                        )}
                      >
                        {state.selectedScriptId === script.id && (
                          <Check className="w-2.5 h-2.5 text-white" />
                        )}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium text-neutral-900 truncate">
                          {script.title}
                        </span>
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                          {script.style}
                        </Badge>
                      </div>
                      <p className="text-sm text-neutral-500 line-clamp-1">{script.content}</p>
                      <p className="text-xs text-neutral-400 mt-1">{script.createdAt}</p>
                    </div>
                  </motion.div>
                ))
              ) : (
                <div className="text-center py-8 text-primary-500 cursor-pointer hover:underline">
                  还没有脚本，去AI脚本工作室生成吧 →
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'ai' && (
            <motion.div
              key="ai"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-neutral-700 mb-1.5 block">行业</label>
                  <Input
                    placeholder="如：餐饮、美妆、房产"
                    value={aiIndustry}
                    onChange={(e) => setAiIndustry(e.target.value)}
                    className="h-10"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-neutral-700 mb-1.5 block">风格</label>
                  <select
                    value={aiStyle}
                    onChange={(e) => setAiStyle(e.target.value)}
                    className="w-full h-10 px-3 rounded-md border border-neutral-300 text-sm bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none"
                  >
                    <option value="种草">种草推荐</option>
                    <option value="获客">获客引流</option>
                    <option value="成交">成交转化</option>
                    <option value="知识">知识科普</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-neutral-700 mb-1.5 block">产品/服务信息</label>
                <Textarea
                  placeholder="输入你的产品名称、卖点、优惠信息等..."
                  value={aiProduct}
                  onChange={(e) => setAiProduct(e.target.value)}
                  rows={3}
                />
              </div>
              <Button
                onClick={handleGenerate}
                disabled={isGenerating || !aiProduct.trim()}
                className="bg-gradient-brand text-white hover:brightness-110 btn-ai-magic"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    AI生成中...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    AI生成
                  </>
                )}
              </Button>

              {state.scriptContent && activeTab === 'ai' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="mt-4"
                >
                  <label className="text-sm font-medium text-neutral-700 mb-1.5 block">生成结果</label>
                  <Textarea
                    value={state.scriptContent}
                    onChange={(e) => update({ scriptContent: e.target.value })}
                    rows={6}
                    className="bg-primary-50"
                  />
                </motion.div>
              )}
            </motion.div>
          )}

          {activeTab === 'manual' && (
            <motion.div
              key="manual"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div>
                <label className="text-sm font-medium text-neutral-700 mb-1.5 block">标题（可选）</label>
                <Input
                  placeholder="给你的脚本起个名字"
                  value={state.scriptTitle}
                  onChange={(e) => update({ scriptTitle: e.target.value })}
                  className="h-10"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-neutral-700 mb-1.5 block">脚本内容</label>
                <Textarea
                  placeholder="直接输入你的口播文案..."
                  value={state.scriptContent}
                  onChange={(e) => update({ scriptContent: e.target.value })}
                  rows={8}
                  maxLength={800}
                  className="resize-none"
                />
                <div className="flex items-center justify-between mt-2 text-xs text-neutral-500">
                  <span>{charCount}/800</span>
                  <span>朗读时长预估：约{estDuration}秒</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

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
  const [previewAvatar, setPreviewAvatar] = useState<number | null>(null)
  const [filter, setFilter] = useState('全部')

  const filteredAvatars =
    filter === '全部'
      ? avatars
      : avatars.filter((a) => {
          if (filter === '商务') return a.style === 'professional'
          if (filter === '休闲') return a.style === 'casual'
          if (filter === '亲和') return a.tags.includes('亲和') || a.description.includes('亲和')
          if (filter === '权威') return a.style === 'professional'
          return true
        })

  const avatarMap: Record<number, string> = {
    1: '林小雅',
    2: '陈志远',
    3: '王甜甜',
    4: '张大力',
  }

  const styleMap: Record<string, string> = {
    professional: '商务',
    casual: '亲和',
  }

  const previewData = previewAvatar ? avatars.find((a) => a.id === previewAvatar) : null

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
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-9 px-3 rounded-md border border-neutral-300 text-sm bg-white focus:border-primary-500 outline-none"
          >
            <option value="全部">全部</option>
            <option value="商务">商务</option>
            <option value="休闲">休闲</option>
            <option value="亲和">亲和</option>
          </select>
        </div>

        {/* Avatar Grid */}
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
              onClick={() => update({ selectedAvatarId: avatar.id })}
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
                  className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full bg-primary-500 text-white flex items-center justify-center"
                >
                  <Check className="w-3.5 h-3.5" />
                </motion.div>
              )}

              {/* Image */}
              <div className="aspect-square overflow-hidden">
                <img
                  src={avatar.preview}
                  alt={avatar.name}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                {/* Hover Overlay */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={(e) => {
                      e.stopPropagation()
                      setPreviewAvatar(avatar.id)
                    }}
                    className="bg-white/90 hover:bg-white text-neutral-900"
                  >
                    <Play className="w-3.5 h-3.5 mr-1" />
                    预览
                  </Button>
                </div>
              </div>

              {/* Info */}
              <div className="p-3 text-center">
                <p className="text-sm font-semibold text-neutral-900">
                  {avatarMap[avatar.id] || avatar.name}
                </p>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-600 text-[11px] mt-1">
                  {styleMap[avatar.style] || avatar.style}
                </span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Preview Modal */}
        <Dialog open={!!previewAvatar} onOpenChange={() => setPreviewAvatar(null)}>
          <DialogContent className="sm:max-w-[480px]">
            <DialogHeader>
              <DialogTitle>数字人预览</DialogTitle>
              <DialogDescription>
                {previewData && (avatarMap[previewData.id] || previewData.name)}
              </DialogDescription>
            </DialogHeader>
            {previewData && (
              <div className="space-y-4">
                <div className="aspect-square rounded-xl overflow-hidden">
                  <img
                    src={previewData.preview}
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
                    update({ selectedAvatarId: previewData.id })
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
  const [playingVoice, setPlayingVoice] = useState<number | null>(null)

  const handlePlayVoice = (voiceId: number) => {
    if (playingVoice === voiceId) {
      setPlayingVoice(null)
    } else {
      setPlayingVoice(voiceId)
      setTimeout(() => setPlayingVoice(null), 3000)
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-8">
          {voicePresets.map((voice, idx) => (
            <motion.div
              key={voice.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06, duration: 0.3 }}
              onClick={() => update({ selectedVoiceId: voice.id })}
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
                    {voice.gender}
                  </Badge>
                </div>
                <p className="text-xs text-neutral-500 mt-0.5">{voice.description}</p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  handlePlayVoice(voice.id)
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
  const [templateFilter, setTemplateFilter] = useState('全部')
  const [previewTemplate, setPreviewTemplate] = useState<number | null>(null)

  const categories = ['全部', '推荐', '餐饮', '房产', '电商', '通用']

  const filteredTemplates =
    templateFilter === '全部'
      ? videoTemplates
      : templateFilter === '推荐'
        ? videoTemplates.filter((t) => t.id <= 3)
        : videoTemplates.filter((t) => {
            if (templateFilter === '餐饮') return t.tags.includes('餐饮')
            if (templateFilter === '房产') return t.tags.includes('房产')
            if (templateFilter === '电商') return t.tags.includes('电商')
            if (templateFilter === '通用') return t.category === '通用'
            return true
          })

  const toggleSticker = (id: number) => {
    const current = state.stickersEnabled
    if (current.includes(id)) {
      update({ stickersEnabled: current.filter((s) => s !== id) })
    } else {
      update({ stickersEnabled: [...current, id] })
    }
  }

  const previewData = previewTemplate ? videoTemplates.find((t) => t.id === previewTemplate) : null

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
                onClick={() => update({ selectedTemplateId: tmpl.id })}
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
                    src={tmpl.thumbnail}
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
                      {tmpl.aspectRatio}
                    </span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 text-[10px]">
                      {tmpl.duration}
                    </span>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>
      </Card>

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
              className="grid grid-cols-2 md:grid-cols-4 gap-3"
            >
              {backgroundOptions.map((bg) => (
                <div
                  key={bg.id}
                  onClick={() => update({ selectedBackgroundId: bg.id })}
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
                  <img src={bg.src} alt={bg.name} className="w-full aspect-video object-cover" />
                  <p className="text-xs text-neutral-600 p-2 text-center">{bg.name}</p>
                </div>
              ))}
            </motion.div>
          )}

          {state.backgroundTab === 'video' && (
            <motion.div
              key="bg-video"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-2 md:grid-cols-4 gap-3"
            >
              {backgroundOptions.map((bg) => (
                <div
                  key={`video-${bg.id}`}
                  onClick={() => update({ selectedBackgroundId: bg.id })}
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
                    <img src={bg.src} alt={bg.name} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <Play className="w-6 h-6 text-white" />
                    </div>
                  </div>
                  <p className="text-xs text-neutral-600 p-2 text-center">{bg.name}</p>
                </div>
              ))}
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
                  placeholder="#1a1a2e"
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
        <div className="space-y-2">
          {bgmOptions.map((bgm) => (
            <div
              key={bgm.id}
              onClick={() => update({ selectedBgmId: bgm.id })}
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
              {bgm.duration && <span className="text-xs text-neutral-500 flex-shrink-0">{bgm.duration}</span>}
              {bgm.category && (
                <Badge variant="secondary" className="text-[10px] flex-shrink-0">
                  {bgm.category}
                </Badge>
              )}
              <div
                className={cn(
                  'w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0',
                  state.selectedBgmId === bgm.id ? 'border-primary-500 bg-primary-500' : 'border-neutral-300',
                )}
              >
                {state.selectedBgmId === bgm.id && <Check className="w-2.5 h-2.5 text-white" />}
              </div>
            </div>
          ))}
        </div>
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
                  src={previewData.thumbnail}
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
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const avatarData = avatars.find((a) => a.id === state.selectedAvatarId)
  const templateData = videoTemplates.find((t) => t.id === state.selectedTemplateId)
  const voiceData = voicePresets.find((v) => v.id === state.selectedVoiceId)
  const bgmData = bgmOptions.find((b) => b.id === state.selectedBgmId)
  const bgData = backgroundOptions.find((b) => b.id === state.selectedBackgroundId)

  const avatarNames: Record<number, string> = {
    1: '林小雅',
    2: '陈志远',
    3: '王甜甜',
    4: '张大力',
  }

  const handleGenerate = () => {
    setIsGenerating(true)
    setShowError(false)
    setProgress(0)
    setCurrentGenStep(0)
    setGenComplete(false)
    update({ generationStatus: 'generating' })

    let step = 0
    let prog = 0
    progressRef.current = setInterval(() => {
      prog += Math.random() * 3 + 0.5
      if (prog > 100) prog = 100
      setProgress(Math.floor(prog))

      if (prog > (step + 1) * 20 && step < 4) {
        step++
        setCurrentGenStep(step)
      }

      if (prog >= 100) {
        if (progressRef.current) clearInterval(progressRef.current)
        setGenComplete(true)
        setIsGenerating(false)
        update({ generationStatus: 'completed' })
      }
    }, 200)
  }

  const handleRetry = () => {
    setShowError(false)
    handleGenerate()
  }

  useEffect(() => {
    return () => {
      if (progressRef.current) clearInterval(progressRef.current)
    }
  }, [])

  const stepStatuses = generationSteps.map((s, idx) => {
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
                    <span className="text-xs text-neutral-500">脚本</span>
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
                    {avatarData && (
                      <>
                        <img
                          src={avatarData.preview}
                          alt={avatarData.name}
                          className="w-5 h-5 rounded-full object-cover"
                        />
                        <span className="text-sm text-neutral-900">
                          {avatarNames[avatarData.id] || avatarData.name}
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
                      {voiceData ? `${voiceData.name} · ${state.voiceSpeed}x · ${state.emotionStyle}` : '未选择'}
                    </p>
                  </div>
                </div>

                {/* Template */}
                <div className="flex items-center gap-3">
                  <Video className="w-4 h-4 text-neutral-400 flex-shrink-0" />
                  <div>
                    <span className="text-xs text-neutral-500">模板</span>
                    <p className="text-sm text-neutral-900">
                      {templateData?.name || '未选择'}
                    </p>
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
                        : bgData?.name || '未选择'}
                    </p>
                  </div>
                </div>

                {/* BGM */}
                <div className="flex items-center gap-3">
                  <Music className="w-4 h-4 text-neutral-400 flex-shrink-0" />
                  <div>
                    <span className="text-xs text-neutral-500">BGM</span>
                    <p className="text-sm text-neutral-900">{bgmData?.name || '未选择'}</p>
                  </div>
                </div>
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
            <p className="text-sm text-neutral-500 mt-1">配音服务暂时不可用，请稍后重试</p>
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
                {avatarData && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center p-6">
                      <img
                        src={avatarData.preview}
                        alt={avatarData.name}
                        className="w-24 h-24 rounded-full object-cover mx-auto mb-4 border-3 border-white/20"
                      />
                      <p className="text-white text-sm font-medium">
                        {avatarNames[avatarData.id] || avatarData.name}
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
