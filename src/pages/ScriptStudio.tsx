import { useState, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'
import {
  Sparkles,
  Copy,
  Video,
  ThumbsUp,
  ThumbsDown,
  Search,
  History,
  HelpCircle,
  ChevronDown,
  Clock,
  Type,
  Hash,
  Wand2,
  Sprout,
  Target,
  Banknote,
  BookOpen,
  Handshake,
  Utensils,
  Home,
  Package,
  GraduationCap,
  Car,
  Plane,
  Scale,
  Check,
  Loader2,
  Lightbulb,
  Bookmark,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  industries,
  scriptStyles,
  durationOptions,
  toneOptions,
  mockCoverTexts,
  mockHashtagGroups,
  scriptTemplates,
} from '@/lib/scriptData'
import type { GeneratedScript, GeneratedTitle } from '@/lib/scriptData'
import { generateScript as apiGenerateScript } from '@/lib/api'
import type { ScriptGenerateResponse } from '@/lib/api'
import LinkExtractTab from '@/components/LinkExtractTab'

/* ─── icon map ─── */
const styleIconMap: Record<string, React.ElementType> = {
  sprout: Sprout,
  target: Target,
  banknote: Banknote,
  'book-open': BookOpen,
  handshake: Handshake,
}

const templateIconMap: Record<string, React.ElementType> = {
  utensils: Utensils,
  home: Home,
  package: Package,
  'graduation-cap': GraduationCap,
  sparkles: Sparkles,
  car: Car,
  plane: Plane,
  scale: Scale,
}

/* ─── easing ─── */
const easeStandard = [0.25, 0.46, 0.45, 0.94] as [number, number, number, number]
const easeSpring = [0.34, 1.56, 0.64, 1] as [number, number, number, number]

/* ─── fade-up variant ─── */
const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (d: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: d, ease: easeStandard },
  }),
}

/* ─── stagger container ─── */
const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05 } },
}

const staggerItem = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: easeStandard } },
}

/* ═══════════════════════════════════════════════════════════════════
   Script Studio Page
   ═══════════════════════════════════════════════════════════════════ */
export default function ScriptStudio() {
  /* ─ form state ─ */
  const [selectedIndustry, setSelectedIndustry] = useState('')
  const [selectedStyle, setSelectedStyle] = useState('')
  const [productInfo, setProductInfo] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [selectedDuration, setSelectedDuration] = useState('30秒')
  const [versionCount, setVersionCount] = useState(3)
  const [selectedTone, setSelectedTone] = useState('friendly')
  const [keywords, setKeywords] = useState('')

  /* ─ generation state ─ */
  const [isGenerating, setIsGenerating] = useState(false)
  const [hasGenerated, setHasGenerated] = useState(false)
  const [scripts, setScripts] = useState<GeneratedScript[]>([])
  const [titles, setTitles] = useState<GeneratedTitle[]>([])

  /* ─ preview tabs ─ */
  const [activePreviewTab, setActivePreviewTab] = useState<'script' | 'titles' | 'hashtags'>('script')
  const [activeVersion, setActiveVersion] = useState(0)

  /* ─ template search ─ */
  const [templateSearch, setTemplateSearch] = useState('')

  /* ─ copy feedback ─ */
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<'generate' | 'extract'>('generate')

  /* ─ validation ─ */
  const canGenerate = selectedIndustry && selectedStyle && productInfo.trim().length > 5

  /* ── style id → chinese name ── */
  const styleIdToName: Record<string, string> = {
    grass: '种草型',
    acquire: '获客型',
    convert: '成交型',
    knowledge: '知识型',
    franchise: '招商型',
  }

  /* ── map api response → frontend types ── */
  const mapApiResponse = (res: ScriptGenerateResponse, styleName: string) => {
    const mappedScripts: GeneratedScript[] = res.scripts.map((s, i) => ({
      id: `${res.id}-${i}`,
      version: `版本 ${s.version}`,
      style: styleName,
      title: s.title,
      content: `${s.hook}\n\n${s.body}\n\n${s.cta}`,
      highlightedPhrases: s.keywords_highlight,
      duration: s.duration_estimate,
      wordCount: s.word_count,
    }))
    const mappedTitles: GeneratedTitle[] = res.titles.map((t, i) => ({
      id: i + 1,
      text: t,
      selected: i === 0,
    }))
    return { scripts: mappedScripts, titles: mappedTitles }
  }

  /* ── handle generate ── */
  const handleGenerate = useCallback(async () => {
    if (!canGenerate) {
      toast.error('请填写完整信息', { description: '行业、脚本风格和商品信息为必填项' })
      return
    }
    setIsGenerating(true)
    setHasGenerated(false)
    setActivePreviewTab('script')
    setActiveVersion(0)

    try {
      const styleName = styleIdToName[selectedStyle] || selectedStyle
      const durationNum = parseInt(selectedDuration.replace(/[^0-9]/g, ''), 10)
      const res = await apiGenerateScript({
        industry: selectedIndustry,
        style: styleName,
        product_name: productInfo.split('\n')[0]?.slice(0, 30) || productInfo.slice(0, 30),
        selling_points: productInfo,
        duration: durationNum,
        version_count: versionCount,
        tone: selectedTone,
      })
      const { scripts: mappedScripts, titles: mappedTitles } = mapApiResponse(res, styleName)
      setScripts(mappedScripts)
      setTitles(mappedTitles)
      setIsGenerating(false)
      setHasGenerated(true)
      toast.success('脚本生成成功', { description: `已生成${res.scripts.length}个版本的口播脚本，耗时${(res.latency_ms / 1000).toFixed(1)}秒` })
    } catch (err) {
      setIsGenerating(false)
      const msg = err instanceof Error ? err.message : '未知错误'
      toast.error('脚本生成失败', { description: msg })
    }
  }, [canGenerate, selectedIndustry, selectedStyle, selectedTone, selectedDuration, productInfo, versionCount])

  /* ── copy to clipboard ── */
  const handleCopy = useCallback((text: string, id: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id)
      toast.success('已复制到剪贴板')
      setTimeout(() => setCopiedId(null), 2000)
    })
  }, [])

  /* ── copy all hashtags ── */
  const handleCopyAllHashtags = useCallback(() => {
    const allTags = mockHashtagGroups.flatMap((g) => g.tags).join(' ')
    navigator.clipboard.writeText(allTags).then(() => {
      toast.success('已复制全部标签')
    })
  }, [])

  /* ── apply template ── */
  const handleApplyTemplate = useCallback(
    (templateId: number) => {
      const tmpl = scriptTemplates.find((t) => t.id === templateId)
      if (!tmpl) return
      setSelectedIndustry(tmpl.defaults.industry)
      setSelectedStyle(tmpl.defaults.style)
      setProductInfo(tmpl.defaults.productInfo)
      toast.success(`已应用模板：${tmpl.name}`, { description: '请根据实际情况补充完善信息' })
    },
    []
  )

  /* ── filtered templates ── */
  const filteredTemplates = scriptTemplates.filter(
    (t) =>
      t.name.toLowerCase().includes(templateSearch.toLowerCase()) ||
      t.category.includes(templateSearch)
  )

  /* ── highlight keywords in script ── */
  const renderScriptContent = (script: GeneratedScript) => {
    let content = script.content
    script.highlightedPhrases.forEach((phrase) => {
      content = content.split(phrase).join(`{{HL:${phrase}}}`)
    })
    return content.split('{{HL:').map((part, i) => {
      if (i === 0) {
        return part.split('\n').map((line, li) => (
          <span key={`${i}-${li}`}>
            {li > 0 && <br />}
            {line}
            {li < part.split('\n').length - 1 && <br />}
          </span>
        ))
      }
      const [phrase, ...rest] = part.split('}}')
      return (
        <span key={i}>
          <span className="bg-accent-purple/15 text-accent-purple font-semibold px-1 rounded">
            {phrase}
          </span>
          {rest.join('').split('\n').map((line, li) => (
            <span key={`rest-${li}`}>
              {li > 0 && <br />}
              {line}
              {li < rest.join('').split('\n').length - 1 && <br />}
            </span>
          ))}
        </span>
      )
    })
  }

  /* ── select title ── */
  const handleSelectTitle = (id: number) => {
    setTitles((prev) => prev.map((t) => ({ ...t, selected: t.id === id })))
  }

  /* ── scroll to top on mount ── */
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="min-h-full bg-neutral-50 p-6 lg:p-8">
      {/* ═══════════ PAGE HEADER ═══════════ */}
      <motion.div
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6"
        initial="hidden"
        animate="visible"
        variants={fadeUp}
        custom={0}
      >
        <div>
          <h1 className="text-[40px] font-bold text-neutral-900 leading-tight tracking-tight">
            AI脚本工作室
          </h1>
          <div className="flex gap-1 mt-3 bg-neutral-100 rounded-xl p-1 w-fit">
            <button
              onClick={() => setActiveTab('generate')}
              className={cn(
                'px-4 py-2 text-sm font-medium rounded-lg transition-all',
                activeTab === 'generate'
                  ? 'bg-white text-[#9B8EC4] shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-700',
              )}
            >
              AI 脚本生成
            </button>
            <button
              onClick={() => setActiveTab('extract')}
              className={cn(
                'px-4 py-2 text-sm font-medium rounded-lg transition-all',
                activeTab === 'extract'
                  ? 'bg-white text-[#9B8EC4] shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-700',
              )}
            >
              链接提取
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors">
            <History className="w-4 h-4" />
            脚本历史
          </button>
          <button className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors">
            <HelpCircle className="w-4 h-4" />
            使用教程
          </button>
        </div>
      </motion.div>

      {/* ═══════════ TWO-PANEL LAYOUT ═══════════ */}
      {activeTab === 'generate' ? (
        <div className="flex flex-col lg:flex-row gap-6">
        {/* ─── INPUT PANEL (Left, 40%) ─── */}
        <motion.div
          className="w-full lg:w-[40%] flex-shrink-0"
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          custom={0.1}
        >
          <div className="bg-white rounded-2xl p-6 shadow-card border border-neutral-200/60 sticky top-6">
            {/* Industry Selector */}
            <div className="mb-5">
              <label className="block text-lg font-semibold text-neutral-900 mb-3">
                行业类型
              </label>
              <motion.div
                className="grid grid-cols-3 gap-2"
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
              >
                {industries.map((industry) => (
                  <motion.button
                    key={industry}
                    variants={staggerItem}
                    onClick={() => setSelectedIndustry(industry)}
                    className={cn(
                      'px-3 py-2 text-sm rounded-full border transition-all duration-200 font-medium',
                      selectedIndustry === industry
                        ? 'bg-[#F0F5FF] text-[#9B8EC4] border-[#7CB8F5] font-semibold'
                        : 'bg-[#f1f5f9] text-[#334155] border-[#e2e8f0] hover:border-[#cbd5e1]'
                    )}
                  >
                    {industry}
                  </motion.button>
                ))}
              </motion.div>
            </div>

            {/* Script Style Selector */}
            <div className="mb-5">
              <label className="block text-lg font-semibold text-neutral-900 mb-3">
                脚本风格
              </label>
              <motion.div
                className="space-y-2"
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
              >
                {scriptStyles.map((style) => {
                  const IconComp = styleIconMap[style.icon] || Target
                  const isSelected = selectedStyle === style.id
                  return (
                    <motion.button
                      key={style.id}
                      variants={staggerItem}
                      onClick={() => setSelectedStyle(style.id)}
                      className={cn(
                        'w-full flex items-center gap-3 px-4 py-3 rounded-[10px] border text-left transition-all duration-200',
                        isSelected
                          ? 'border-[#7CB8F5] bg-[#F0F5FF]/50 border-l-[3px]'
                          : 'border-[#e2e8f0] bg-[#f8fafc] hover:border-[#cbd5e1]'
                      )}
                      style={
                        isSelected ? { borderLeftColor: style.color, borderLeftWidth: 3 } : {}
                      }
                    >
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: `${style.color}15`, color: style.color }}
                      >
                        <IconComp className="w-4.5 h-4.5" />
                      </div>
                      <div>
                        <div
                          className="text-sm font-semibold"
                          style={{ color: isSelected ? style.color : '#1E1E2E' }}
                        >
                          {style.name}
                        </div>
                        <div className="text-xs text-neutral-500 mt-0.5">{style.subtitle}</div>
                      </div>
                    </motion.button>
                  )
                })}
              </motion.div>
            </div>

            {/* Product Info Textarea */}
            <div className="mb-5">
              <label className="block text-lg font-semibold text-neutral-900 mb-3">
                商品/门店信息
              </label>
              <div className="relative">
                <textarea
                  value={productInfo}
                  onChange={(e) => setProductInfo(e.target.value)}
                  rows={6}
                  maxLength={500}
                  placeholder="请描述你的商品或门店，例如：&#10;&#10;店名：老王火锅&#10;特色：秘制牛油锅底，招牌毛肚&#10;活动：双人套餐原价198，现仅需128&#10;地址：朝阳区三里屯XX号"
                  className="w-full bg-[#f8fafc] border border-[#e2e8f0] rounded-[10px] px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 resize-vertical focus:outline-none focus:border-[#7CB8F5] focus:ring-[3px] focus:ring-[rgba(124,184,245,0.15)] transition-all"
                />
                <div className="absolute bottom-2 right-3 text-xs text-neutral-400">
                  {productInfo.length}/500
                </div>
              </div>
            </div>

            {/* Advanced Options */}
            <div className="mb-5">
              <button
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-[#7CB8F5] transition-colors"
              >
                <ChevronDown
                  className={cn('w-4 h-4 transition-transform duration-300', showAdvanced && 'rotate-180')}
                />
                高级选项
              </button>
              <AnimatePresence>
                {showAdvanced && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: easeStandard }}
                    className="overflow-hidden"
                  >
                    <div className="pt-4 space-y-4">
                      {/* Duration */}
                      <div>
                        <label className="block text-sm font-medium text-neutral-700 mb-2">
                          视频时长
                        </label>
                        <div className="flex gap-2">
                          {durationOptions.map((d) => (
                            <button
                              key={d}
                              onClick={() => setSelectedDuration(d)}
                              className={cn(
                                'flex-1 py-2 text-sm rounded-lg border font-medium transition-all',
                                selectedDuration === d
                                  ? 'border-[#7CB8F5] bg-[#F0F5FF] text-[#9B8EC4]'
                                  : 'border-[#e2e8f0] text-neutral-600 hover:border-[#cbd5e1]'
                              )}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Version Count */}
                      <div>
                        <label className="block text-sm font-medium text-neutral-700 mb-2">
                          生成版本数：{versionCount}
                        </label>
                        <input
                          type="range"
                          min={1}
                          max={5}
                          value={versionCount}
                          onChange={(e) => setVersionCount(Number(e.target.value))}
                          className="w-full h-2 bg-[#e2e8f0] rounded-full appearance-none cursor-pointer accent-[#7CB8F5]"
                        />
                        <div className="flex justify-between text-xs text-neutral-400 mt-1">
                          <span>1</span>
                          <span>2</span>
                          <span>3</span>
                          <span>4</span>
                          <span>5</span>
                        </div>
                      </div>

                      {/* Tone */}
                      <div>
                        <label className="block text-sm font-medium text-neutral-700 mb-2">
                          语气风格
                        </label>
                        <select
                          value={selectedTone}
                          onChange={(e) => setSelectedTone(e.target.value)}
                          className="w-full h-11 bg-white border border-[#e2e8f0] rounded-[10px] px-3 text-sm text-neutral-700 focus:outline-none focus:border-[#7CB8F5] focus:ring-[3px] focus:ring-[rgba(124,184,245,0.15)] transition-all"
                        >
                          {toneOptions.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Keywords */}
                      <div>
                        <label className="block text-sm font-medium text-neutral-700 mb-2">
                          关键词（可选）
                        </label>
                        <input
                          type="text"
                          value={keywords}
                          onChange={(e) => setKeywords(e.target.value)}
                          placeholder="输入希望包含的关键词，用逗号分隔"
                          className="w-full h-11 bg-white border border-[#e2e8f0] rounded-[10px] px-4 text-sm text-neutral-700 placeholder:text-neutral-400 focus:outline-none focus:border-[#7CB8F5] focus:ring-[3px] focus:ring-[rgba(124,184,245,0.15)] transition-all"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Generate Button */}
            <motion.button
              onClick={handleGenerate}
              disabled={!canGenerate || isGenerating}
              whileHover={canGenerate && !isGenerating ? { scale: 1.02 } : {}}
              whileTap={canGenerate && !isGenerating ? { scale: 0.97 } : {}}
              className={cn(
                'relative w-full h-12 rounded-xl text-base font-semibold text-white overflow-hidden transition-all duration-200',
                canGenerate && !isGenerating
                  ? 'bg-gradient-brand cursor-pointer shadow-lg hover:shadow-xl btn-ai-magic'
                  : 'bg-neutral-300 cursor-not-allowed'
              )}
            >
              {isGenerating ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  AI正在生成脚本…
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <Sparkles className="w-5 h-5" />
                  AI生成脚本
                </span>
              )}
            </motion.button>
          </div>
        </motion.div>

        {/* ─── PREVIEW PANEL (Right, 60%) ─── */}
        <motion.div
          className="w-full lg:w-[60%] flex-shrink-0"
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          custom={0.2}
        >
          <div className="bg-white rounded-2xl shadow-card border border-neutral-200/60 min-h-[600px]">
            {/* Preview Tabs */}
            <div className="flex border-b border-[#e2e8f0]">
              {[
                { key: 'script' as const, label: '口播脚本', icon: Wand2 },
                { key: 'titles' as const, label: '标题文案', icon: Type },
                { key: 'hashtags' as const, label: '话题标签', icon: Hash },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => hasGenerated && setActivePreviewTab(tab.key)}
                  className={cn(
                    'flex items-center gap-2 px-6 py-4 text-sm font-medium transition-all border-b-2',
                    activePreviewTab === tab.key
                      ? 'text-[#7CB8F5] border-[#7CB8F5] font-semibold'
                      : 'text-neutral-500 border-transparent hover:text-neutral-700',
                    !hasGenerated && 'opacity-50 cursor-default'
                  )}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Preview Content */}
            <div className="p-6">
              <AnimatePresence mode="wait">
                {/* Empty State */}
                {!hasGenerated && !isGenerating && (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col items-center justify-center py-24"
                  >
                    <div className="w-48 h-48 rounded-2xl bg-gradient-to-br from-[#F0F5FF] to-[#f1f5f9] flex items-center justify-center mb-6">
                      <Lightbulb className="w-16 h-16 text-[#C4E2FB]" />
                    </div>
                    <h3 className="text-xl font-semibold text-neutral-500 mb-2">还没有生成脚本</h3>
                    <p className="text-sm text-neutral-400">在左侧填写信息，点击AI生成按钮</p>
                  </motion.div>
                )}

                {/* Loading State */}
                {isGenerating && (
                  <motion.div
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col items-center justify-center py-24"
                  >
                    <div className="w-16 h-16 rounded-full bg-gradient-glow flex items-center justify-center mb-6 animate-pulse">
                      <Loader2 className="w-8 h-8 text-[#7CB8F5] animate-spin" />
                    </div>
                    <p className="text-base text-neutral-600 font-medium mb-1">
                      AI正在生成脚本，请稍候…
                    </p>
                    <p className="text-sm text-neutral-400">预计需要10-20秒</p>
                  </motion.div>
                )}

                {/* Script Results */}
                {hasGenerated && activePreviewTab === 'script' && (
                  <motion.div
                    key="script"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    {/* Version Tabs */}
                    <div className="flex gap-2 mb-5">
                      {scripts.slice(0, versionCount).map((script, idx) => (
                        <button
                          key={script.id}
                          onClick={() => setActiveVersion(idx)}
                          className={cn(
                            'flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all border',
                            activeVersion === idx
                              ? 'border-[#7CB8F5] bg-[#F0F5FF] text-[#9B8EC4]'
                              : 'border-[#e2e8f0] text-neutral-600 hover:border-[#cbd5e1] hover:bg-[#f8fafc]'
                          )}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{
                              backgroundColor:
                                idx === 0 ? '#10b981' : idx === 1 ? '#7CB8F5' : '#f59e0b',
                            }}
                          />
                          {script.version}
                        </button>
                      ))}
                    </div>

                    {/* Script Content */}
                    <AnimatePresence mode="wait">
                      {scripts.slice(0, versionCount).map(
                        (script, idx) =>
                          activeVersion === idx && (
                            <motion.div
                              key={script.id}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -10 }}
                              transition={{ duration: 0.2 }}
                            >
                              {/* Top bar */}
                              <div className="flex items-center gap-3 mb-4">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F0F5FF] text-[#9B8EC4] text-xs font-semibold">
                                  {script.style}
                                </span>
                                <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                                  <Clock className="w-3 h-3" />
                                  朗读时长{script.duration}
                                </span>
                                <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                                  <Type className="w-3 h-3" />
                                  {script.wordCount}字
                                </span>
                              </div>

                              {/* Title */}
                              <h3 className="text-lg font-semibold text-neutral-900 mb-3">
                                {script.title}
                              </h3>

                              {/* Script body */}
                              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-5 mb-5 leading-relaxed text-[15px] text-neutral-800">
                                {renderScriptContent(script)}
                              </div>

                              {/* Actions */}
                              <div className="flex items-center gap-3">
                                <button
                                  onClick={() => handleCopy(script.content, `script-${script.id}`)}
                                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-neutral-600 hover:text-[#7CB8F5] hover:bg-[#F0F5FF] rounded-lg transition-all border border-[#e2e8f0] hover:border-[#7CB8F5]"
                                >
                                  {copiedId === `script-${script.id}` ? (
                                    <>
                                      <Check className="w-4 h-4 text-success" />
                                      已复制
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-4 h-4" />
                                      复制脚本
                                    </>
                                  )}
                                </button>
                                <button
                                  onClick={() => toast.info('即将跳转到视频制作页面')}
                                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-brand rounded-lg hover:brightness-110 transition-all"
                                >
                                  <Video className="w-4 h-4" />
                                  制作视频
                                </button>
                                <div className="flex items-center gap-1 ml-auto">
                                  <button
                                    onClick={() => toast.success('已标记为有帮助')}
                                    className="p-2 text-neutral-400 hover:text-success hover:bg-success/10 rounded-lg transition-all"
                                  >
                                    <ThumbsUp className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => toast.info('已收到反馈，我们会继续优化')}
                                    className="p-2 text-neutral-400 hover:text-error hover:bg-error/10 rounded-lg transition-all"
                                  >
                                    <ThumbsDown className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      toast.success('已收藏到脚本库')
                                    }}
                                    className="p-2 text-neutral-400 hover:text-accent-purple hover:bg-accent-purple/10 rounded-lg transition-all"
                                  >
                                    <Bookmark className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </motion.div>
                          )
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}

                {/* Titles Tab */}
                {hasGenerated && activePreviewTab === 'titles' && (
                  <motion.div
                    key="titles"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    {/* Video Titles */}
                    <div className="mb-6">
                      <h4 className="text-base font-semibold text-neutral-900 mb-3">视频标题</h4>
                      <div className="space-y-2">
                        {titles.map((title) => (
                          <motion.button
                            key={title.id}
                            onClick={() => handleSelectTitle(title.id)}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: title.id * 0.08 }}
                            className={cn(
                              'w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all',
                              title.selected
                                ? 'border-[#7CB8F5] bg-[#F0F5FF]'
                                : 'border-[#e2e8f0] hover:border-[#cbd5e1] hover:bg-[#f8fafc]'
                            )}
                          >
                            <span
                              className={cn(
                                'w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all',
                                title.selected
                                  ? 'border-[#7CB8F5] bg-[#7CB8F5]'
                                  : 'border-[#cbd5e1]'
                              )}
                            >
                              {title.selected && <Check className="w-3 h-3 text-white" />}
                            </span>
                            <span className="text-sm font-medium text-neutral-800">
                              {title.text}
                            </span>
                          </motion.button>
                        ))}
                      </div>
                    </div>

                    {/* Cover Texts */}
                    <div className="mb-6">
                      <h4 className="text-base font-semibold text-neutral-900 mb-3">封面文案</h4>
                      <div className="flex gap-4 flex-wrap">
                        {mockCoverTexts.map((cover, idx) => (
                          <motion.div
                            key={cover.id}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: idx * 0.1, ease: easeSpring }}
                            className="w-[160px] h-[284px] rounded-xl bg-gradient-to-b from-[#3D3A5C] to-[#5B5590] flex items-center justify-center p-4 relative overflow-hidden shadow-card-dark flex-shrink-0"
                          >
                            <div className="absolute inset-0 bg-gradient-glow opacity-50" />
                            <p className="relative text-white text-lg font-bold text-center leading-snug whitespace-pre-line">
                              {cover.text}
                            </p>
                          </motion.div>
                        ))}
                      </div>
                    </div>

                    {/* Explanation */}
                    <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4">
                      <div className="flex items-start gap-2">
                        <Lightbulb className="w-4 h-4 text-[#f59e0b] flex-shrink-0 mt-0.5" />
                        <p className="text-sm text-neutral-500">
                          标题和封面文案基于你的商品信息AI生成，建议根据实际视频内容做微调。使用表情符号可以提高点击率和互动率。
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Hashtags Tab */}
                {hasGenerated && activePreviewTab === 'hashtags' && (
                  <motion.div
                    key="hashtags"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    {mockHashtagGroups.map((group, gIdx) => (
                      <motion.div
                        key={group.category}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: gIdx * 0.1 }}
                        className="mb-5"
                      >
                        <h4 className="text-sm font-semibold text-neutral-600 mb-2.5">
                          {group.category}
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {group.tags.map((tag, tIdx) => (
                            <motion.span
                              key={tag}
                              initial={{ opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: gIdx * 0.1 + tIdx * 0.03 }}
                              className="inline-flex items-center px-3 py-1.5 rounded-full bg-[#f1f5f9] text-[#334155] text-sm font-medium hover:bg-[#F0F5FF] hover:text-[#9B8EC4] hover:border-[#7CB8F5] border border-transparent transition-all cursor-pointer"
                            >
                              <Hash className="w-3 h-3 mr-0.5 text-neutral-400" />
                              {tag.replace('#', '')}
                            </motion.span>
                          ))}
                        </div>
                      </motion.div>
                    ))}
                    <button
                      onClick={handleCopyAllHashtags}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-neutral-600 hover:text-[#7CB8F5] hover:bg-[#F0F5FF] rounded-lg transition-all border border-[#e2e8f0] hover:border-[#7CB8F5]"
                    >
                      <Copy className="w-4 h-4" />
                      复制全部
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </div>
      ) : (
        <LinkExtractTab />
      )}

      {activeTab === 'generate' && (
        <motion.div
          className="mt-8"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          variants={fadeUp}
          custom={0}
        >
          <div className="bg-white rounded-2xl p-6 shadow-card border border-neutral-200/60">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
              <h2 className="text-[28px] font-bold text-neutral-900">脚本模板库</h2>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                  <input
                    type="text"
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    placeholder="搜索模板"
                    className="h-10 pl-9 pr-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-sm text-neutral-700 placeholder:text-neutral-400 focus:outline-none focus:border-[#7CB8F5] focus:ring-[3px] focus:ring-[rgba(124,184,245,0.15)] transition-all w-56"
                  />
                </div>
                <button className="text-sm font-medium text-[#7CB8F5] hover:text-[#9B8EC4] transition-colors">
                  查看全部 →
                </button>
              </div>
            </div>

            {/* Template Grid */}
            <motion.div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
              variants={staggerContainer}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
            >
              {filteredTemplates.map((tmpl) => {
                const IconComp = templateIconMap[tmpl.icon] || Wand2
                return (
                  <motion.div
                    key={tmpl.id}
                    variants={staggerItem}
                    whileHover={{ y: -4, transition: { duration: 0.25 } }}
                    className="group bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-5 hover:shadow-card-hover hover:border-[#cbd5e1] transition-all cursor-pointer"
                    onClick={() => handleApplyTemplate(tmpl.id)}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="w-10 h-10 rounded-lg bg-gradient-brand flex items-center justify-center">
                        <IconComp className="w-5 h-5 text-white" />
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-[#f1f5f9] text-[#64748b] text-xs font-medium">
                        {tmpl.category}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-neutral-900 mb-1">{tmpl.name}</h4>
                    <p className="text-xs text-neutral-500 mb-3 line-clamp-2">{tmpl.description}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-neutral-400">{tmpl.usageCount}次使用</span>
                      <span className="text-xs font-medium text-[#7CB8F5] opacity-0 group-hover:opacity-100 transition-opacity">
                        使用模板 →
                      </span>
                    </div>
                  </motion.div>
                )
              })}
            </motion.div>
          </div>
        </motion.div>
      )}
    </div>
  )
}
