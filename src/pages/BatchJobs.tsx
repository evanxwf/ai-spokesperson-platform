import { useState, useEffect, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload,
  Download,
  FileSpreadsheet,
  Pause,
  Square,
  RefreshCw,
  CheckCircle,
  Loader,
  AlertCircle,
  Clock,
  Search,
  ArrowRight,
  ArrowLeft,
  Settings,
  Table,
  BarChart3,
  Package,
  ChevronDown,
  ChevronUp,
  X,
  Sparkles,
  Wand2,
  Eye,
  Redo,
  Check,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { avatars, voiceOptions, videoTemplates } from '@/lib/mockData'
import type { BatchJob } from '@/lib/mockData'
import {
  batchJobDetails,
  videoFields,
  scriptStyles,
  backgroundOptions,
  bgmOptions,
  statusFilters,
} from '@/lib/batchData'
import type {
  BatchJobDetail,
  FieldMapping,
  StatusFilterKey,
} from '@/lib/batchData'
import { uploadBatchFile, createBatchJob, listBatchJobs, cancelBatchJob, retryBatchJob } from '@/lib/api'
import type { BatchJobCreateRequest, BatchJobItem } from '@/lib/api'
import { toast } from 'sonner'

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible'

/* ------------------------------------------------------------------ */
/*  Animation helpers                                                  */
/* ------------------------------------------------------------------ */

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] } }),
}

const scaleIn = {
  hidden: { opacity: 0, scale: 0.95 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.4, ease: [0.34, 1.56, 0.64, 1] as [number, number, number, number] } },
}

/* ------------------------------------------------------------------ */
/*  Utility components                                                 */
/* ------------------------------------------------------------------ */

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
    completed: { bg: 'bg-success/15', text: 'text-success', icon: <CheckCircle className="w-3.5 h-3.5" /> },
    processing: { bg: 'bg-info/15', text: 'text-info', icon: <Loader className="w-3.5 h-3.5 animate-spin" /> },
    pending: { bg: 'bg-warning/15', text: 'text-warning', icon: <Clock className="w-3.5 h-3.5" /> },
    failed: { bg: 'bg-error/15', text: 'text-error', icon: <AlertCircle className="w-3.5 h-3.5" /> },
    queued: { bg: 'bg-neutral-100', text: 'text-neutral-500', icon: <Clock className="w-3.5 h-3.5" /> },
  }
  const c = config[status] || config.queued
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium', c.bg, c.text)}>
      {c.icon}
      {status === 'completed' && '已完成'}
      {status === 'processing' && '进行中'}
      {status === 'pending' && '待处理'}
      {status === 'failed' && '失败'}
      {status === 'queued' && '排队中'}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/*  Section 1: Upload Area                                             */
/* ------------------------------------------------------------------ */

function UploadArea({
  onFileAccepted,
  hasFile,
  fileInfo,
  onReset,
  onProceed,
}: {
  onFileAccepted: (result: { rows: Record<string, string>[]; columns: string[]; rowCount: number; fileName: string; fileSize: string }) => void
  hasFile: boolean
  fileInfo: { name: string; size: string; rows: number } | null
  onReset: () => void
  onProceed: () => void
}) {
  const [isDragOver, setIsDragOver] = useState(false)

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      setIsDragOver(false)
      const file = acceptedFiles[0]
      if (!file) return
      try {
        const result = await uploadBatchFile(file)
        onFileAccepted({
          rows: result.preview_rows,
          columns: result.columns,
          rowCount: result.row_count,
          fileName: result.file_name,
          fileSize: `${(file.size / 1024).toFixed(1)} KB`,
        })
      } catch (err) {
        const msg = err instanceof Error ? err.message : '未知错误'
        toast.error('文件解析失败', { description: msg })
      }
    },
    [onFileAccepted]
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'text/csv': ['.csv'],
    },
    maxSize: 10 * 1024 * 1024,
    multiple: false,
    onDragEnter: () => setIsDragOver(true),
    onDragLeave: () => setIsDragOver(false),
  })

  const dragActive = isDragActive || isDragOver

  return (
    <motion.div variants={fadeUp} initial="hidden" animate="visible" className="max-w-[720px] mx-auto">
      <Card className="rounded-2xl border shadow-card">
        <CardContent className="pt-12 pb-10 px-8">
          <div className="text-center mb-8">
            <motion.h2
              className="text-[28px] font-semibold text-neutral-900 tracking-tight"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              批量生成视频
            </motion.h2>
            <p className="text-sm text-neutral-500 mt-2">上传Excel文件，每行数据自动生成一条视频</p>
          </div>

          {!hasFile ? (
            <motion.div
              className={cn(
                'border-2 border-dashed rounded-2xl p-16 text-center cursor-pointer transition-all duration-200',
                dragActive
                  ? 'border-primary-500 bg-primary-100/50'
                  : 'border-neutral-300 bg-neutral-50 hover:border-primary-500 hover:bg-primary-50/50'
              )}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              <div {...getRootProps()} className="w-full h-full">
                <input {...getInputProps()} />
                <motion.div
                  className="w-40 h-40 mx-auto mb-6 rounded-2xl bg-gradient-brand/10 flex items-center justify-center"
                  animate={dragActive ? { scale: [1, 1.05, 1] } : {}}
                  transition={{ duration: 0.6, repeat: dragActive ? Infinity : 0 }}
                >
                  <Upload className="w-16 h-16 text-primary-500" />
                </motion.div>
                <h5 className="text-lg font-semibold text-neutral-700 mb-1">
                  点击或拖拽文件至此处上传
                </h5>
                <p className="text-xs text-neutral-500">支持 .xlsx, .csv 格式，单个文件不超过10MB</p>
              </div>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="border rounded-2xl p-8 bg-neutral-50 text-center"
            >
              <FileSpreadsheet className="w-16 h-16 text-primary-500 mx-auto mb-3" />
              <h5 className="text-lg font-semibold text-neutral-900">{fileInfo?.name}</h5>
              <p className="text-xs text-neutral-500 mt-1">{fileInfo?.size}</p>
              <p className="text-xs text-success mt-2 flex items-center justify-center gap-1">
                <Check className="w-3.5 h-3.5" />
                已验证 · {fileInfo?.rows}行数据
              </p>
              <div className="flex items-center justify-center gap-3 mt-6">
                <Button variant="ghost" size="sm" onClick={onReset}>
                  重新上传
                </Button>
                <Button size="sm" onClick={onProceed} className="bg-gradient-brand hover:brightness-110 text-white">
                  字段映射
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* Download template */}
          {!hasFile && (
            <div className="text-center mt-6">
              <Button variant="ghost" size="sm" className="text-neutral-500 hover:text-primary-500">
                <Download className="w-4 h-4 mr-1" />
                下载示例模板
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/*  Section 2: Field Mapping                                           */
/* ------------------------------------------------------------------ */

function FieldMappingSection({
  mappings,
  onMappingChange,
  onAutoMap,
  onBack,
  onNext,
  columns,
  parsedRows,
}: {
  mappings: FieldMapping[]
  onMappingChange: (idx: number, col: string) => void
  onAutoMap: () => void
  onBack: () => void
  onNext: () => void
  columns: string[]
  parsedRows: Record<string, string>[]
}) {
  const [showPreview, setShowPreview] = useState(false)

  return (
    <motion.div variants={fadeUp} initial="hidden" animate="visible" className="max-w-[900px] mx-auto">
      <Card className="rounded-2xl border shadow-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-[28px] font-semibold text-neutral-900">字段映射</CardTitle>
              <CardDescription className="text-sm text-neutral-500 mt-1">
                将Excel列映射到视频生成所需的字段
              </CardDescription>
            </div>
            <Button variant="secondary" size="sm" onClick={onAutoMap} className="gap-1">
              <Wand2 className="w-4 h-4" />
              自动匹配
            </Button>
          </div>
          {/* Step indicator */}
          <div className="flex items-center gap-2 mt-4">
            {[1, 2, 3, 4].map((s) => (
              <div key={s} className="flex items-center gap-2 flex-1">
                <div
                  className={cn(
                    'w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium',
                    s === 2 ? 'bg-primary-500 text-white' : s < 2 ? 'bg-success text-white' : 'bg-neutral-200 text-neutral-500'
                  )}
                >
                  {s < 2 ? <Check className="w-3.5 h-3.5" /> : s}
                </div>
                <div className={cn('h-1 flex-1 rounded-full', s < 2 ? 'bg-success' : 'bg-neutral-200')} />
              </div>
            ))}
          </div>
        </CardHeader>

        <CardContent>
          <div className="rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-neutral-50 border-b">
                  <th className="text-left py-3 px-4 font-medium text-neutral-700">视频字段</th>
                  <th className="text-left py-3 px-4 font-medium text-neutral-700">对应Excel列</th>
                  <th className="text-left py-3 px-4 font-medium text-neutral-700">预览值</th>
                </tr>
              </thead>
              <tbody>
                {mappings.map((m, idx) => (
                  <motion.tr
                    key={m.videoField}
                    className="border-b last:border-0 hover:bg-neutral-50/50"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.06 }}
                  >
                    <td className="py-3 px-4">
                      <span className="font-medium text-neutral-900">{m.videoField}</span>
                      {videoFields.find((f) => f.field === m.videoField)?.required && (
                        <span className="text-error ml-1">*</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <Select value={m.selectedColumn} onValueChange={(v) => onMappingChange(idx, v)}>
                        <SelectTrigger className="w-48">
                          <SelectValue placeholder="选择列..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">不映射</SelectItem>
                          {columns.map((col) => (
                            <SelectItem key={col} value={col}>
                              {col}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="py-3 px-4 text-neutral-500">
                      {m.selectedColumn && m.selectedColumn !== '__none__' && parsedRows.length > 0
                        ? parsedRows[0][m.selectedColumn] || '-'
                        : '-'}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Data preview accordion */}
          <Collapsible open={showPreview} onOpenChange={setShowPreview} className="mt-6">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-1 text-neutral-500">
                <Eye className="w-4 h-4" />
                预览前5行数据
                {showPreview ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                transition={{ duration: 0.3 }}
                className="overflow-auto mt-3"
              >
                <table className="w-full text-xs border rounded-lg">
                  <thead>
                    <tr className="bg-neutral-50 border-b">
                      {columns.map((col) => (
                        <th key={col} className="py-2 px-3 text-left font-medium text-neutral-700 whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsedRows.map((row, idx) => (
                      <tr key={idx} className="border-b last:border-0">
                        {columns.map((col) => (
                          <td key={col} className="py-2 px-3 text-neutral-600 whitespace-nowrap max-w-[120px] truncate">
                            {row[col] || '-'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </motion.div>
            </CollapsibleContent>
          </Collapsible>

          {/* Navigation */}
          <div className="flex items-center justify-between mt-8">
            <Button variant="ghost" onClick={onBack} className="gap-1">
              <ArrowLeft className="w-4 h-4" />
              重新上传
            </Button>
            <Button onClick={onNext} className="gap-1 bg-gradient-brand hover:brightness-110 text-white">
              下一步：选择配置
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/*  Section 3: Configuration Panel                                     */
/* ------------------------------------------------------------------ */

function ConfigurationPanel({
  selectedAvatar,
  onAvatarChange,
  selectedVoice,
  onVoiceChange,
  selectedTemplate,
  onTemplateChange,
  selectedScriptStyle,
  onScriptStyleChange,
  speed,
  onSpeedChange,
  background,
  onBackgroundChange,
  bgm,
  onBgmChange,
  taskCount,
  onBack,
  onSubmit,
  isSubmitting,
}: {
  selectedAvatar: number
  onAvatarChange: (id: number) => void
  selectedVoice: number
  onVoiceChange: (id: number) => void
  selectedTemplate: number
  onTemplateChange: (id: number) => void
  selectedScriptStyle: string
  onScriptStyleChange: (s: string) => void
  speed: number
  onSpeedChange: (v: number) => void
  background: string
  onBackgroundChange: (s: string) => void
  bgm: string
  onBgmChange: (s: string) => void
  taskCount: number
  onBack: () => void
  onSubmit: () => void
  isSubmitting?: boolean
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false)

  return (
    <motion.div variants={fadeUp} initial="hidden" animate="visible" className="max-w-[900px] mx-auto">
      <Card className="rounded-2xl border shadow-card">
        <CardHeader>
          <CardTitle className="text-[28px] font-semibold text-neutral-900">批量配置</CardTitle>
          <CardDescription className="text-sm text-neutral-500 mt-1">
            选择数字人、声音、模板等通用配置
          </CardDescription>
          {/* Step indicator */}
          <div className="flex items-center gap-2 mt-4">
            {[1, 2, 3, 4].map((s) => (
              <div key={s} className="flex items-center gap-2 flex-1">
                <div
                  className={cn(
                    'w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium',
                    s === 3 ? 'bg-primary-500 text-white' : s < 3 ? 'bg-success text-white' : 'bg-neutral-200 text-neutral-500'
                  )}
                >
                  {s < 3 ? <Check className="w-3.5 h-3.5" /> : s}
                </div>
                <div className={cn('h-1 flex-1 rounded-full', s < 3 ? 'bg-success' : 'bg-neutral-200')} />
              </div>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-8">
          {/* 2-column grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Left column */}
            <div className="space-y-6">
              {/* Avatar selection */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-3">数字人选择</label>
                <div className="flex items-center gap-2 flex-wrap">
                  {avatars.map((avatar) => (
                    <motion.button
                      key={avatar.id}
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => onAvatarChange(avatar.id)}
                      className={cn(
                        'w-10 h-10 rounded-full overflow-hidden border-2 transition-all',
                        selectedAvatar === avatar.id
                          ? 'border-primary-500 shadow-md ring-2 ring-primary-200'
                          : 'border-transparent opacity-60 hover:opacity-100'
                      )}
                      title={avatar.name}
                    >
                      <img src={avatar.preview} alt={avatar.name} className="w-full h-full object-cover" />
                    </motion.button>
                  ))}
                  <span className="text-xs text-primary-500 cursor-pointer hover:underline ml-1">更多 &rarr;</span>
                </div>
              </div>

              {/* Voice selection */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-3">配音音色</label>
                <Select value={String(selectedVoice)} onValueChange={(v) => onVoiceChange(Number(v))}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {voiceOptions.map((v) => (
                      <SelectItem key={v.id} value={String(v.id)}>
                        {v.name} - {v.sample}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Speed slider */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-3">语速: {speed}x</label>
                <Slider
                  value={[speed]}
                  onValueChange={([v]) => onSpeedChange(v)}
                  min={0.8}
                  max={1.5}
                  step={0.1}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-neutral-400 mt-1">
                  <span>0.8x</span>
                  <span>1.5x</span>
                </div>
              </div>
            </div>

            {/* Right column */}
            <div className="space-y-6">
              {/* Template selection */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-3">视频模板</label>
                <div className="flex items-center gap-3">
                  {videoTemplates.slice(0, 3).map((t) => (
                    <motion.button
                      key={t.id}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onTemplateChange(t.id)}
                      className={cn(
                        'relative w-20 h-28 rounded-xl overflow-hidden border-2 transition-all',
                        selectedTemplate === t.id
                          ? 'border-primary-500 shadow-md ring-2 ring-primary-200'
                          : 'border-transparent opacity-60 hover:opacity-100'
                      )}
                    >
                      <img src={t.thumbnail} alt={t.name} className="w-full h-full object-cover" />
                      <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] py-0.5 px-1 truncate">
                        {t.name}
                      </span>
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Background */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-3">背景</label>
                <Select value={background} onValueChange={onBackgroundChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {backgroundOptions.map((b) => (
                      <SelectItem key={b} value={b}>
                        {b}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* BGM */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-3">BGM</label>
                <Select value={bgm} onValueChange={onBgmChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {bgmOptions.map((b) => (
                      <SelectItem key={b} value={b}>
                        {b}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Script style */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-3">脚本风格（应用于所有行）</label>
            <div className="flex flex-wrap gap-2">
              {scriptStyles.map((style) => (
                <motion.button
                  key={style}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onScriptStyleChange(style)}
                  className={cn(
                    'px-4 py-2 rounded-lg text-sm font-medium border transition-all',
                    selectedScriptStyle === style
                      ? 'border-primary-500 bg-primary-100 text-primary-600'
                      : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300'
                  )}
                >
                  {style}
                </motion.button>
              ))}
            </div>
          </div>

          {/* Advanced options */}
          <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-1 text-neutral-500">
                <Settings className="w-4 h-4" />
                高级选项
                {advancedOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                transition={{ duration: 0.3 }}
                className="grid grid-cols-3 gap-4 mt-3"
              >
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">每行生成视频数量</label>
                  <Input type="number" defaultValue={1} min={1} max={5} className="h-9" />
                </div>
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">失败重试次数</label>
                  <Input type="number" defaultValue={3} min={1} max={10} className="h-9" />
                </div>
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">并发数</label>
                  <Input type="number" defaultValue={3} min={1} max={10} className="h-9" />
                </div>
              </motion.div>
            </CollapsibleContent>
          </Collapsible>

          {/* Summary bar */}
          <div className="sticky bottom-0 bg-white border-t pt-4 pb-2 -mx-6 px-6 mt-8">
            <div className="flex items-center justify-between">
              <p className="text-sm text-neutral-700">
                将生成 <span className="font-semibold text-primary-500">{taskCount}</span> 条视频 ·
                预计耗时约 <span className="font-semibold">{Math.ceil(taskCount * 0.5)}</span> 分钟 ·
                消耗 <span className="font-semibold">{taskCount}</span> 条额度
              </p>
              <div className="flex items-center gap-3">
                <Button variant="ghost" onClick={onBack} className="gap-1">
                  <ArrowLeft className="w-4 h-4" />
                  返回字段映射
                </Button>
                <Button
                  onClick={onSubmit}
                  disabled={isSubmitting}
                  className="gap-1 bg-gradient-brand hover:brightness-110 text-white h-12 px-8"
                >
                  {isSubmitting ? (
                    <Loader className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {isSubmitting ? '提交中...' : '确认并开始生成'}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/*  Section 4: Active Batch Job Card                                   */
/* ------------------------------------------------------------------ */

function BatchJobCard({
  job,
  isExpanded,
  onToggleExpand,
  onPause,
  onCancel,
  onRetry,
  onDownload,
}: {
  job: BatchJobDetail
  isExpanded: boolean
  onToggleExpand: () => void
  onPause: () => void
  onCancel: () => void
  onRetry: () => void
  onDownload: () => void
}) {
  const progressSegments = [
    { count: job.completed, color: 'bg-success' },
    { count: job.tasks.filter((t) => t.status === 'processing').length, color: 'bg-info' },
    { count: job.failed, color: 'bg-error' },
  ]
  const totalSegments = job.total || 1

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Card className="rounded-2xl border shadow-card hover:shadow-card-hover transition-shadow">
        <CardContent className="pt-6 pb-4 px-6">
          {/* Header row */}
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-1">
                <h3 className="text-lg font-semibold text-neutral-900">批量任务 #{job.name}</h3>
                <StatusBadge status={job.status} />
              </div>
              <p className="text-xs text-neutral-500">
                {job.total}条视频 · 开始于 {job.createdAt.split(' ')[1]}
                {job.status === 'processing' && (
                  <span className="ml-2">· 预计完成：{job.estimatedEnd.split(' ')[1]}</span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {job.status === 'processing' && (
                <>
                  <Button variant="ghost" size="sm" onClick={onPause} className="gap-1 text-neutral-500">
                    <Pause className="w-4 h-4" />
                    暂停
                  </Button>
                  <Button variant="ghost" size="sm" onClick={onCancel} className="gap-1 text-neutral-500">
                    <Square className="w-4 h-4" />
                    取消
                  </Button>
                </>
              )}
              {job.status === 'failed' && (
                <Button variant="ghost" size="sm" onClick={onRetry} className="gap-1 text-neutral-500">
                  <RefreshCw className="w-4 h-4" />
                  重试失败
                </Button>
              )}
              {job.status === 'completed' && (
                <Button variant="ghost" size="sm" onClick={onDownload} className="gap-1 text-neutral-500">
                  <Download className="w-4 h-4" />
                  下载
                </Button>
              )}
            </div>
          </div>

          {/* Progress bar */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-2xl font-bold text-primary-500">{job.progress}%</span>
              <span className="text-xs text-neutral-500">
                {job.completed}/{job.total} 已完成 · {job.tasks.filter((t) => t.status === 'processing').length} 处理中 · {job.failed} 失败 · {job.total - job.completed - job.failed} 排队
              </span>
            </div>
            <div className="w-full h-3 bg-neutral-200 rounded-full overflow-hidden flex">
              {progressSegments.map((seg, i) =>
                seg.count > 0 ? (
                  <div
                    key={i}
                    className={cn('h-full transition-all duration-500', seg.color)}
                    style={{ width: `${(seg.count / totalSegments) * 100}%` }}
                  />
                ) : null
              )}
            </div>
          </div>

          {/* Status summary cards */}
          <div className="grid grid-cols-4 gap-3 mb-4">
            {[
              { label: '已完成', value: job.completed, color: 'text-success', bg: 'bg-success/10', icon: CheckCircle },
              { label: '进行中', value: job.tasks.filter((t) => t.status === 'processing').length, color: 'text-info', bg: 'bg-info/10', icon: Loader },
              { label: '失败', value: job.failed, color: 'text-error', bg: 'bg-error/10', icon: AlertCircle },
              { label: '排队中', value: job.total - job.completed - job.failed, color: 'text-neutral-500', bg: 'bg-neutral-100', icon: Clock },
            ].map((s) => (
              <div key={s.label} className={cn('rounded-xl p-3 flex items-center gap-3', s.bg)}>
                <s.icon className={cn('w-5 h-5', s.color)} />
                <div>
                  <div className={cn('text-xl font-bold leading-none', s.color)}>{s.value}</div>
                  <div className="text-[10px] text-neutral-500 mt-0.5">{s.label}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Expand button */}
          {job.tasks.length > 0 && (
            <button
              onClick={onToggleExpand}
              className="flex items-center gap-1 text-sm text-primary-500 hover:text-primary-600 transition-colors mx-auto"
            >
              {isExpanded ? (
                <>收起详情 <ChevronUp className="w-4 h-4" /></>
              ) : (
                <>查看任务详情 <ChevronDown className="w-4 h-4" /></>
              )}
            </button>
          )}

          {/* Task list */}
          <AnimatePresence>
            {isExpanded && job.tasks.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden"
              >
                <div className="mt-4 border rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-neutral-50 border-b">
                        <th className="text-left py-2.5 px-4 font-medium text-neutral-700">序号</th>
                        <th className="text-left py-2.5 px-4 font-medium text-neutral-700">商品名称</th>
                        <th className="text-left py-2.5 px-4 font-medium text-neutral-700">状态</th>
                        <th className="text-left py-2.5 px-4 font-medium text-neutral-700">耗时</th>
                        <th className="text-left py-2.5 px-4 font-medium text-neutral-700">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {job.tasks.map((task) => (
                        <motion.tr
                          key={task.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className={cn(
                            'border-b last:border-0 hover:bg-neutral-50',
                            task.status === 'failed' && 'bg-error/5'
                          )}
                        >
                          <td className="py-2.5 px-4 text-neutral-500">{task.rowIndex}</td>
                          <td className="py-2.5 px-4">
                            <div>
                              <span className="font-medium text-neutral-900">{task.name}</span>
                              {task.description && (
                                <p className="text-xs text-neutral-500">{task.description}</p>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-4">
                            <StatusBadge status={task.status} />
                          </td>
                          <td className="py-2.5 px-4 text-neutral-500">
                            {task.duration || '-'}
                          </td>
                          <td className="py-2.5 px-4">
                            {task.status === 'completed' && (
                              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1 text-primary-500">
                                <Download className="w-3.5 h-3.5" />
                                下载
                              </Button>
                            )}
                            {task.status === 'failed' && (
                              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1 text-error">
                                <Redo className="w-3.5 h-3.5" />
                                重试
                              </Button>
                            )}
                            {task.status === 'processing' && (
                              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1 text-info">
                                <Eye className="w-3.5 h-3.5" />
                                查看
                              </Button>
                            )}
                            {task.status === 'queued' && (
                              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1 text-neutral-400">
                                <X className="w-3.5 h-3.5" />
                                取消
                              </Button>
                            )}
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/*  Section 5: Batch History                                           */
/* ------------------------------------------------------------------ */

function BatchHistory({
  jobs,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
}: {
  jobs: BatchJob[]
  searchQuery: string
  onSearchChange: (v: string) => void
  statusFilter: StatusFilterKey
  onStatusFilterChange: (v: StatusFilterKey) => void
}) {
  const filtered = jobs.filter((j) => {
    const matchSearch = !searchQuery || j.name.toLowerCase().includes(searchQuery.toLowerCase())
    const matchStatus = statusFilter === 'all' || j.status === statusFilter
    return matchSearch && matchStatus
  })

  const statusConfig: Record<string, { bg: string; text: string }> = {
    completed: { bg: 'bg-success/15', text: 'text-success' },
    processing: { bg: 'bg-info/15', text: 'text-info' },
    pending: { bg: 'bg-warning/15', text: 'text-warning' },
    failed: { bg: 'bg-error/15', text: 'text-error' },
  }

  return (
    <motion.div variants={fadeUp} initial="hidden" animate="visible">
      <Card className="rounded-2xl border shadow-card">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="text-[28px] font-semibold text-neutral-900">批量任务历史</CardTitle>
              <CardDescription className="text-sm text-neutral-500 mt-1">
                查看和管理所有批量生成任务
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <Input
                  placeholder="搜索任务名称..."
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  className="pl-9 h-9 w-52"
                />
              </div>
            </div>
          </div>

          {/* Status filters */}
          <div className="flex items-center gap-2 mt-4">
            {statusFilters.map((f) => (
              <button
                key={f.key}
                onClick={() => onStatusFilterChange(f.key)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-medium transition-all',
                  statusFilter === f.key
                    ? 'bg-primary-500 text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent>
          <div className="border rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-neutral-50 border-b">
                  <th className="text-left py-3 px-4 font-medium text-neutral-700">任务ID</th>
                  <th className="text-left py-3 px-4 font-medium text-neutral-700">任务名称</th>
                  <th className="text-left py-3 px-4 font-medium text-neutral-700">视频数</th>
                  <th className="text-left py-3 px-4 font-medium text-neutral-700">成功率</th>
                  <th className="text-left py-3 px-4 font-medium text-neutral-700">状态</th>
                  <th className="text-left py-3 px-4 font-medium text-neutral-700">时间</th>
                  <th className="text-left py-3 px-4 font-medium text-neutral-700">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((job, idx) => {
                  const successRate = job.total > 0 ? Math.round((job.completed / job.total) * 100) : 0
                  const sc = statusConfig[job.status] || statusConfig.pending
                  return (
                    <motion.tr
                      key={job.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: idx * 0.05 }}
                      className="border-b last:border-0 hover:bg-neutral-50"
                    >
                      <td className="py-3 px-4 text-neutral-500 font-mono text-xs">
                        B-{String(job.id).padStart(3, '0')}
                      </td>
                      <td className="py-3 px-4 font-medium text-neutral-900">{job.name}</td>
                      <td className="py-3 px-4 text-neutral-700">{job.total}</td>
                      <td className="py-3 px-4">
                        <span
                          className={cn(
                            'text-sm font-medium',
                            successRate >= 90 ? 'text-success' : successRate >= 60 ? 'text-warning' : 'text-error'
                          )}
                        >
                          {successRate}%
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={cn('inline-flex px-2 py-0.5 rounded-md text-xs font-medium', sc.bg, sc.text)}>
                          {job.status === 'completed' && '已完成'}
                          {job.status === 'processing' && '进行中'}
                          {job.status === 'pending' && '待处理'}
                          {job.status === 'failed' && '失败'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-neutral-500 text-xs">{job.createdAt}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1 text-primary-500">
                            <Eye className="w-3.5 h-3.5" />
                            查看
                          </Button>
                          {job.completed > 0 && (
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1 text-neutral-500">
                              <Download className="w-3.5 h-3.5" />
                              下载
                            </Button>
                          )}
                          {job.failed > 0 && (
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1 text-error">
                              <RefreshCw className="w-3.5 h-3.5" />
                              重试失败
                            </Button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <div className="py-12 text-center text-neutral-400">
                <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>没有找到匹配的任务</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/*  Main BatchJobs Page                                                */
/* ------------------------------------------------------------------ */

export default function BatchJobs() {
  const [activeTab, setActiveTab] = useState('new')
  const [wizardStep, setWizardStep] = useState<'upload' | 'mapping' | 'config' | 'submitted'>('upload')

  // Upload state
  const [uploadedFile, setUploadedFile] = useState<{ name: string; size: string; rows: number } | null>(null)
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([])

  // Field mapping state
  const [mappings, setMappings] = useState<FieldMapping[]>(
    videoFields.map((f) => ({ videoField: f.field, required: f.required, selectedColumn: '__none__' }))
  )

  // Config state
  const [selectedAvatar, setSelectedAvatar] = useState(1)
  const [selectedVoice, setSelectedVoice] = useState(1)
  const [selectedTemplate, setSelectedTemplate] = useState(1)
  const [selectedScriptStyle, setSelectedScriptStyle] = useState('种草推荐型')
  const [speed, setSpeed] = useState(1.0)
  const [background, setBackground] = useState('使用商品图片')
  const [bgm, setBgm] = useState('轻快活泼')

  // Column state
  const [columns, setColumns] = useState<string[]>([])
  const [rowCount, setRowCount] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Active jobs state
  const [activeJobs, setActiveJobs] = useState<BatchJobDetail[]>(batchJobDetails)
  const [expandedJobId, setExpandedJobId] = useState<number | null>(null)

  // History state
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>('all')

  /* ---------- Simulated progress ---------- */
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveJobs((prev) =>
        prev.map((job) => {
          if (job.status !== 'processing') return job
          const nextProgress = Math.min(job.progress + Math.random() * 3, 99)
          const nextCompleted = Math.floor((nextProgress / 100) * job.total)
          return {
            ...job,
            progress: Math.round(nextProgress),
            completed: nextCompleted,
            failed: Math.min(job.failed + (Math.random() > 0.9 ? 1 : 0), job.total - nextCompleted),
          }
        })
      )
    }, 3000)
    return () => clearInterval(interval)
  }, [])

  /* ---------- Handlers ---------- */
  const handleFileAccepted = (result: { rows: Record<string, string>[]; columns: string[]; rowCount: number; fileName: string; fileSize: string }) => {
    setParsedRows(result.rows)
    setColumns(result.columns)
    setRowCount(result.rowCount)
    setUploadedFile({ name: result.fileName, size: result.fileSize, rows: result.rowCount })
    setWizardStep('mapping')
    toast.success('文件解析成功', { description: `检测到 ${result.columns.length} 列、${result.rowCount} 行数据` })
  }

  const handleResetUpload = () => {
    setUploadedFile(null)
    setParsedRows([])
    setWizardStep('upload')
  }

  const handleAutoMap = () => {
    const autoMappings = mappings.map((m) => {
      const match = columns.find(
        (col) => col.includes(m.videoField.slice(0, 2)) || m.videoField.includes(col.slice(0, 2))
      )
      return { ...m, selectedColumn: match || '__none__' }
    })
    setMappings(autoMappings)
  }

  const handleMappingChange = (idx: number, col: string) => {
    const next = [...mappings]
    next[idx] = { ...next[idx], selectedColumn: col }
    setMappings(next)
  }

  const handleSubmitBatch = async () => {
    if (!parsedRows.length) return
    setIsSubmitting(true)
    try {
      const fieldMapping: Record<string, string> = {}
      mappings.forEach((m) => {
        if (m.selectedColumn && m.selectedColumn !== '__none__') {
          fieldMapping[m.videoField] = m.selectedColumn
        }
      })
      const defaultConfig: Record<string, unknown> = {
        style: selectedScriptStyle,
        industry: '餐饮美食',
        duration: 30,
      }
      const request: BatchJobCreateRequest = {
        name: `批量任务_${new Date().toLocaleString('zh-CN')}`,
        source_file: uploadedFile?.name || '',
        field_mapping: fieldMapping,
        default_config: defaultConfig,
        source_data: parsedRows,
      }
      const batch = await createBatchJob(request)
      setWizardStep('submitted')
      setActiveTab('monitor')
      toast.success('批量任务创建成功', { description: `已创建 ${batch.total_jobs} 个视频任务` })
    } catch (err) {
      const msg = err instanceof Error ? err.message : '未知错误'
      toast.error('创建批量任务失败', { description: msg })
    } finally {
      setIsSubmitting(false)
    }
  }

  /* ---------- Monitoring tab polling ---------- */
  const [monitorBatches, setMonitorBatches] = useState<BatchJobItem[]>([])
  const [loadingMonitor, setLoadingMonitor] = useState(false)

  useEffect(() => {
    if (activeTab !== 'monitor') return
    let cancelled = false
    const load = async () => {
      setLoadingMonitor(true)
      try {
        const result = await listBatchJobs(1, 50)
        if (!cancelled) setMonitorBatches(result.items)
      } catch { /* ignore */ }
      if (!cancelled) setLoadingMonitor(false)
    }
    load()
    const interval = setInterval(load, 10000)
    return () => { cancelled = true; clearInterval(interval) }
  }, [activeTab])

  const handleCancelBatch = async (batchId: string) => {
    try {
      await cancelBatchJob(batchId)
      toast.success('已取消')
      const result = await listBatchJobs(1, 50)
      setMonitorBatches(result.items)
    } catch {
      toast.error('取消失败')
    }
  }

  const handleRetryBatch = async (batchId: string) => {
    try {
      await retryBatchJob(batchId)
      toast.success('已重试')
      const result = await listBatchJobs(1, 50)
      setMonitorBatches(result.items)
    } catch {
      toast.error('重试失败')
    }
  }

  const allBatchJobs: BatchJob[] = activeJobs.map((j) => ({
    id: j.id,
    name: j.name,
    status: j.status,
    progress: j.progress,
    total: j.total,
    completed: j.completed,
    failed: j.failed,
    createdAt: j.createdAt,
    estimatedEnd: j.estimatedEnd,
  }))

  return (
    <div className="p-8 max-w-[1200px] mx-auto">
      {/* Page header */}
      <motion.div
        className="mb-8"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[28px] font-bold text-neutral-900 tracking-tight">批量视频生成</h1>
            <p className="text-sm text-neutral-500 mt-1">上传Excel文件，批量生成营销视频</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs">
              <BarChart3 className="w-3.5 h-3.5 mr-1" />
              {activeJobs.filter((j) => j.status === 'processing').length} 个进行中任务
            </Badge>
          </div>
        </div>
      </motion.div>

      {/* Main tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-white border shadow-xs p-1 rounded-xl">
          <TabsTrigger value="new" className="rounded-lg px-5 data-[state=active]:bg-primary-500 data-[state=active]:text-white">
            <Upload className="w-4 h-4 mr-1.5" />
            新建批量
          </TabsTrigger>
          <TabsTrigger value="monitor" className="rounded-lg px-5 data-[state=active]:bg-primary-500 data-[state=active]:text-white">
            <Loader className="w-4 h-4 mr-1.5" />
            任务监控
          </TabsTrigger>
          <TabsTrigger value="history" className="rounded-lg px-5 data-[state=active]:bg-primary-500 data-[state=active]:text-white">
            <Table className="w-4 h-4 mr-1.5" />
            历史任务
          </TabsTrigger>
        </TabsList>

        {/* Tab: New Batch */}
        <TabsContent value="new" className="space-y-6">
          <AnimatePresence mode="wait">
            {wizardStep === 'upload' && (
              <UploadArea
                key="upload"
                onFileAccepted={handleFileAccepted}
                hasFile={!!uploadedFile}
                fileInfo={uploadedFile}
                onReset={handleResetUpload}
                onProceed={() => setWizardStep('mapping')}
              />
            )}
            {wizardStep === 'mapping' && (
              <FieldMappingSection
                key="mapping"
                mappings={mappings}
                onMappingChange={handleMappingChange}
                onAutoMap={handleAutoMap}
                onBack={() => setWizardStep('upload')}
                onNext={() => setWizardStep('config')}
                columns={columns}
                parsedRows={parsedRows}
              />
            )}
            {wizardStep === 'config' && (
              <ConfigurationPanel
                key="config"
                selectedAvatar={selectedAvatar}
                onAvatarChange={setSelectedAvatar}
                selectedVoice={selectedVoice}
                onVoiceChange={setSelectedVoice}
                selectedTemplate={selectedTemplate}
                onTemplateChange={setSelectedTemplate}
                selectedScriptStyle={selectedScriptStyle}
                onScriptStyleChange={setSelectedScriptStyle}
                speed={speed}
                onSpeedChange={setSpeed}
                background={background}
                onBackgroundChange={setBackground}
                bgm={bgm}
                onBgmChange={setBgm}
                taskCount={parsedRows.length || 5}
                onBack={() => setWizardStep('mapping')}
                onSubmit={handleSubmitBatch}
                isSubmitting={isSubmitting}
              />
            )}
            {wizardStep === 'submitted' && (
              <motion.div
                key="submitted"
                variants={scaleIn}
                initial="hidden"
                animate="visible"
                className="max-w-[600px] mx-auto text-center py-16"
              >
                <motion.div
                  className="w-20 h-20 rounded-full bg-success/15 flex items-center justify-center mx-auto mb-6"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 15 }}
                >
                  <CheckCircle className="w-10 h-10 text-success" />
                </motion.div>
                <h2 className="text-2xl font-bold text-neutral-900 mb-2">批量任务已提交</h2>
                <p className="text-sm text-neutral-500 mb-8">
                  正在生成 <span className="font-semibold">{rowCount || parsedRows.length || 5}</span> 条视频，
                  预计耗时约 {Math.ceil((rowCount || parsedRows.length || 5) * 0.5)} 分钟
                </p>
                <div className="flex items-center justify-center gap-3">
                  <Button variant="ghost" onClick={handleResetUpload}>
                    新建批量
                  </Button>
                  <Button
                    onClick={() => setActiveTab('monitor')}
                    className="bg-gradient-brand hover:brightness-110 text-white gap-1"
                  >
                    查看任务进度
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </TabsContent>

        {/* Tab: Monitor */}
        <TabsContent value="monitor" className="space-y-6">
          <div className="flex items-center justify-end gap-2 text-xs text-neutral-400">
            {loadingMonitor && <Loader className="w-3 h-3 animate-spin" />}
            {monitorBatches.length > 0 && <span>API 记录: {monitorBatches.length} 批次</span>}
          </div>
          {activeJobs.filter((j) => j.status === 'processing' || j.status === 'pending').length === 0 ? (
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              className="text-center py-20"
            >
              <div className="w-24 h-24 rounded-2xl bg-neutral-100 flex items-center justify-center mx-auto mb-4">
                <BarChart3 className="w-12 h-12 text-neutral-300" />
              </div>
              <h3 className="text-lg font-semibold text-neutral-700 mb-1">暂无进行中的任务</h3>
              <p className="text-sm text-neutral-400 mb-6">创建新的批量任务开始生成视频</p>
              <Button
                onClick={() => {
                  setActiveTab('new')
                  setWizardStep('upload')
                }}
                className="bg-gradient-brand hover:brightness-110 text-white gap-1"
              >
                <Upload className="w-4 h-4" />
                新建批量任务
              </Button>
            </motion.div>
          ) : (
            <div className="space-y-6">
              {activeJobs
                .filter((j) => j.status === 'processing' || j.status === 'pending')
                .map((job) => (
                  <BatchJobCard
                    key={job.id}
                    job={job}
                    isExpanded={expandedJobId === job.id}
                    onToggleExpand={() =>
                      setExpandedJobId(expandedJobId === job.id ? null : job.id)
                    }
                    onPause={() => {
                      setActiveJobs((prev) =>
                        prev.map((j) => (j.id === job.id ? { ...j, status: 'pending' as const } : j))
                      )
                    }}
                    onCancel={() => handleCancelBatch(String(job.id))}
                    onRetry={() => handleRetryBatch(String(job.id))}
                    onDownload={() => {}}
                  />
                ))}
            </div>
          )}
        </TabsContent>

        {/* Tab: History */}
        <TabsContent value="history">
          <BatchHistory
            jobs={allBatchJobs}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
