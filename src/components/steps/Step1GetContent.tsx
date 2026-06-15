import { useState, useCallback, useRef, useEffect, type ReactElement } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'
import {
    Link,
    Loader2,
    Sparkles,
    Check,
    Copy,
    RotateCw,
    Clock,
    Wand2,
    FileText,
    Eye,
    Tag,
    ChevronDown,
    AlertCircle,
    Download,
    Search,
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
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { downloadVideo, analyzeFromLink, getVideoAnalysis } from '@/lib/api'
import { isValidDouyinUrl } from '@/lib/extractData'
import type { VideoDownloadInfo } from '@/lib/extractData'
import type { VideoAnalysisResult } from '@/lib/api'
import { industries, scriptStyles, durationOptions, toneOptions, scriptTemplates } from '@/lib/scriptData'
import type { Step1Data } from '@/pages/ScriptStudioNew'

/* ═══════════════════════════════════════════════════════════════════
   Icon Maps
   ═══════════════════════════════════════════════════════════════════ */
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
    'package': Package,
    'graduation-cap': GraduationCap,
    sparkles: Sparkles,
    car: Car,
    plane: Plane,
    scale: Scale,
}

/* ═══════════════════════════════════════════════════════════════════
   Types
   ═══════════════════════════════════════════════════════════════════ */
type InputMode = 'link' | 'manual' | 'template'
type LinkStep = 'input' | 'downloading' | 'downloaded'
type AnalysisStep = 'idle' | 'analyzing' | 'done' | 'failed'

interface Step1GetContentProps {
    onComplete: (data: Step1Data) => void
    initialData?: Step1Data | null
}

/* ═══════════════════════════════════════════════════════════════════
   Animation Variants
   ═══════════════════════════════════════════════════════════════════ */
const easeStandard = [0.25, 0.46, 0.45, 0.94] as [number, number, number, number]
const easeSpring = [0.34, 1.56, 0.64, 1] as [number, number, number, number]

const fadeUp = {
    hidden: { opacity: 0, y: 20 },
    visible: (d: number) => ({
        opacity: 1,
        y: 0,
        transition: { duration: 0.4, delay: d, ease: easeStandard },
    }),
}

const staggerContainer = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.05 } },
}

const staggerItem = {
    hidden: { opacity: 0, y: 15 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: easeStandard } },
}

/* ═══════════════════════════════════════════════════════════════════
   Component
   ═══════════════════════════════════════════════════════════════════ */
export default function Step1GetContent({ onComplete, initialData }: Step1GetContentProps) {
    /* ── Input mode ── */
    const [inputMode, setInputMode] = useState<InputMode>(() => {
        if (initialData?.mode === 'link') return 'link'
        if (initialData?.mode === 'manual') return 'manual'
        return 'link'
    })

    /* ── Link mode state ── */
    const [url, setUrl] = useState('')
    const [linkStep, setLinkStep] = useState<LinkStep>('input')
    const [videoInfo, setVideoInfo] = useState<VideoDownloadInfo | null>(null)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const [analysisStep, setAnalysisStep] = useState<AnalysisStep>('idle')
    const [analysis, setAnalysis] = useState<VideoAnalysisResult | null>(null)
    const [analysisError, setAnalysisError] = useState<string | null>(null)
    const [copiedId, setCopiedId] = useState<string | null>(null)
    const pollCancelled = useRef(false)

    useEffect(() => () => { pollCancelled.current = true }, [])

    /* ── Manual mode state ── */
    const [selectedIndustry, setSelectedIndustry] = useState(() => initialData?.industry || '')
    const [selectedStyle, setSelectedStyle] = useState(() => initialData?.style || '')
    const [productInfo, setProductInfo] = useState(() => initialData?.productInfo || '')
    const [showAdvanced, setShowAdvanced] = useState(false)
    const [selectedDuration, setSelectedDuration] = useState(() => initialData?.duration || '30秒')
    const [versionCount, setVersionCount] = useState(() => initialData?.versionCount || 3)
    const [selectedTone, setSelectedTone] = useState(() => initialData?.tone || 'friendly')

    /* ── Template mode state ── */
    const [templateSearch, setTemplateSearch] = useState('')

    /* ── Derived ── */
    const urlValid = isValidDouyinUrl(url)
    const isDownloading = linkStep === 'downloading'
    const canProceedManual = selectedIndustry && selectedStyle && productInfo.trim().length > 5
    const styleIdToName: Record<string, string> = {
        grass: '种草型',
        acquire: '获客型',
        convert: '成交型',
        knowledge: '知识型',
        franchise: '招商型',
    }

    /* ── Extract douyin URL from share text ── */
    const extractUrl = (text: string): string => {
        const m = text.match(/(https?:\/\/[^\s]+)/g)
        if (!m) return text
        const douyinUrl = m.find((u) => isValidDouyinUrl(u))
        return douyinUrl || m[0]
    }

    /* ── Handle download ── */
    const handleDownload = useCallback(async () => {
        if (!urlValid) {
            toast.error('链接格式不正确', { description: '请粘贴抖音分享链接' })
            return
        }
        const cleanUrl = extractUrl(url)
        setLinkStep('downloading')
        setErrorMessage(null)
        setAnalysisStep('idle')
        setAnalysis(null)
        setAnalysisError(null)
        try {
            const result = await downloadVideo(cleanUrl)
            setVideoInfo(result)
            setLinkStep('downloaded')
            toast.success('视频下载完成')
        } catch (err) {
            const msg = err instanceof Error ? err.message : '下载失败'
            setErrorMessage(msg)
            setLinkStep('input')
            toast.error('视频下载失败', { description: msg })
        }
    }, [url, urlValid])

    /* ── Handle AI analysis ── */
    const handleAnalyze = useCallback(async () => {
        const cleanUrl = extractUrl(url)
        setAnalysisStep('analyzing')
        setAnalysisError(null)
        pollCancelled.current = false
        try {
            const { video_id } = await analyzeFromLink(cleanUrl)
            const poll = async () => {
                if (pollCancelled.current) return
                try {
                    const r = await getVideoAnalysis(video_id)
                    if (r.status === 'completed') {
                        setAnalysis(r)
                        setAnalysisStep('done')
                        toast.success('AI 文案解析完成')
                    } else if (r.status === 'failed') {
                        setAnalysisError(r.error_message || '解析失败')
                        setAnalysisStep('failed')
                        toast.error('AI 文案解析失败', { description: r.error_message || '' })
                    } else {
                        setTimeout(poll, 3000)
                    }
                } catch {
                    if (!pollCancelled.current) setTimeout(poll, 3000)
                }
            }
            poll()
        } catch (err) {
            const msg = err instanceof Error ? err.message : '解析发起失败'
            setAnalysisError(msg)
            setAnalysisStep('failed')
            toast.error('AI 文案解析失败', { description: msg })
        }
    }, [url])

    /* ── Handle advance to step 2 ── */
    const handleAdvanceToStep2 = useCallback(() => {
        if (inputMode === 'link' && analysis) {
            onComplete({
                mode: 'link',
                sourceText: analysis.parsed_script?.body || analysis.transcript?.text || '',
                parsedScript: analysis.parsed_script || null,
                videoInfo: videoInfo || null,
                videoId: videoInfo?.video_id || '',
            })
        } else if (inputMode === 'manual') {
            onComplete({
                mode: 'manual',
                industry: selectedIndustry,
                style: selectedStyle,
                productInfo,
                tone: selectedTone,
                duration: selectedDuration,
                versionCount,
            })
        }
    }, [
        inputMode, analysis, videoInfo,
        selectedIndustry, selectedStyle, productInfo,
        selectedTone, selectedDuration, versionCount,
        onComplete,
    ])

    /* ── Handle apply template ── */
    const handleApplyTemplate = useCallback((templateId: number) => {
        const tmpl = scriptTemplates.find((t) => t.id === templateId)
        if (!tmpl) return
        setSelectedIndustry(tmpl.defaults.industry)
        setSelectedStyle(tmpl.defaults.style)
        setProductInfo(tmpl.defaults.productInfo)
        setInputMode('manual')
        toast.success(`已应用模板：${tmpl.name}`, { description: '请根据实际情况补充完善信息' })
    }, [])

    /* ── Handle copy ── */
    const handleCopy = useCallback((text: string, id: string) => {
        navigator.clipboard.writeText(text).then(() => {
            setCopiedId(id)
            toast.success('已复制到剪贴板')
            setTimeout(() => setCopiedId(null), 2000)
        })
    }, [])

    /* ── Handle reset ── */
    const handleReset = useCallback(() => {
        setUrl('')
        setLinkStep('input')
        setVideoInfo(null)
        setErrorMessage(null)
        setAnalysisStep('idle')
        setAnalysis(null)
        setAnalysisError(null)
        pollCancelled.current = true
    }, [])

    /* ── Filtered templates ── */
    const filteredTemplates = scriptTemplates.filter(
        (t) =>
            t.name.toLowerCase().includes(templateSearch.toLowerCase()) ||
            t.category.includes(templateSearch.toLowerCase()),
    )

    /* ── Style name lookup ── */
    const getStyleName = (styleId: string): string => styleIdToName[styleId] || styleId

    /* ═══════════════════════════════════════════════════════════════
       Render
       ═══════════════════════════════════════════════════════════════ */
    return (
        <div className="bg-white rounded-2xl shadow-card border border-neutral-200/60 p-6">
            {/* ═══ Mode Switcher ═══ */}
            <div className="flex gap-1 bg-neutral-100 rounded-xl p-1 mb-8 w-fit">
                {([
                    { key: 'link' as const, label: '链接提取', icon: Link },
                    { key: 'manual' as const, label: '手动填写', icon: FileText },
                    { key: 'template' as const, label: '使用模板', icon: Sparkles },
                ]).map((tab) => (
                    <button
                        key={tab.key}
                        onClick={() => setInputMode(tab.key)}
                        className={cn(
                            'flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-all',
                            inputMode === tab.key
                                ? 'bg-white text-primary-600 shadow-sm'
                                : 'text-neutral-500 hover:text-neutral-700',
                        )}
                    >
                        <tab.icon className="w-4 h-4" />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* ═══════════════════════════════════════════════════════
               Link Mode
               ═══════════════════════════════════════════════════════ */}
            {inputMode === 'link' && (
                <div className="max-w-2xl mx-auto">
                    {/* Link sub-step indicator */}
                    <div className="flex items-center gap-3 mb-6">
                        {[
                            { num: 1, label: '粘贴链接', done: linkStep !== 'input' },
                            { num: 2, label: '下载视频', done: linkStep === 'downloaded' },
                            { num: 3, label: 'AI解析', done: analysisStep === 'done', active: analysisStep === 'analyzing' },
                        ].map((s, i) => (
                            <div key={s.num} className="flex items-center gap-2">
                                <span
                                    className={cn(
                                        'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all',
                                        s.done
                                            ? 'bg-success/10 text-success'
                                            : s.active
                                                ? 'bg-primary-500/10 text-primary-500'
                                                : 'bg-neutral-100 text-neutral-400',
                                    )}
                                >
                                    {s.done ? <Check className="w-3.5 h-3.5" /> : s.num}
                                </span>
                                <span className={cn(
                                    'text-xs',
                                    s.done ? 'text-success font-medium' : 'text-neutral-500',
                                )}>
                                    {s.label}
                                </span>
                                {i < 2 && <span className="w-8 h-px bg-neutral-200" />}
                            </div>
                        ))}
                    </div>

                    <AnimatePresence mode="wait">
                        {/* URL Input */}
                        {linkStep === 'input' && (
                            <motion.div
                                key="link-input"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                transition={{ duration: 0.25 }}
                            >
                                <div className="mb-5">
                                    <label className="block text-lg font-semibold text-neutral-900 mb-3">
                                        抖音视频链接
                                    </label>
                                    <div className="relative">
                                        <Link className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                                        <input
                                            type="text"
                                            value={url}
                                            onChange={(e) => setUrl(e.target.value)}
                                            placeholder="https://v.douyin.com/xxxxx/"
                                            className="w-full h-11 pl-9 pr-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-[10px] text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-primary-500 focus:ring-[3px] focus:ring-[rgba(124,184,245,0.15)] transition-all disabled:opacity-60"
                                        />
                                    </div>
                                    {url && !urlValid && (
                                        <p className="text-xs text-error mt-1.5">链接格式不正确，请粘贴抖音分享链接</p>
                                    )}
                                </div>

                                <motion.button
                                    onClick={handleDownload}
                                    disabled={!urlValid}
                                    whileHover={urlValid ? { scale: 1.02 } : {}}
                                    whileTap={urlValid ? { scale: 0.97 } : {}}
                                    className={cn(
                                        'w-full h-12 rounded-xl text-base font-semibold text-white transition-all duration-200',
                                        urlValid
                                            ? 'bg-gradient-brand cursor-pointer shadow-lg hover:shadow-xl'
                                            : 'bg-neutral-300 cursor-not-allowed',
                                    )}
                                >
                                    <span className="flex items-center justify-center gap-2">
                                        <Download className="w-5 h-5" />
                                        下载视频
                                    </span>
                                </motion.button>
                            </motion.div>
                        )}

                        {/* Downloading */}
                        {isDownloading && (
                            <motion.div
                                key="downloading"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="flex flex-col items-center justify-center py-16"
                            >
                                <div className="w-16 h-16 rounded-full bg-gradient-glow flex items-center justify-center mb-6 animate-pulse">
                                    <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
                                </div>
                                <p className="text-base text-neutral-700 font-medium mb-1">正在下载视频...</p>
                                <p className="text-sm text-neutral-400">预计需要 10-60 秒</p>
                            </motion.div>
                        )}

                        {/* Downloaded — Video + Analysis */}
                        {linkStep === 'downloaded' && videoInfo && (
                            <motion.div
                                key="downloaded"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.3 }}
                            >
                                {/* Video Player */}
                                <div className="rounded-xl overflow-hidden bg-black mb-4 flex items-center justify-center" style={{ maxHeight: 480 }}>
                                    <video
                                        controls
                                        poster={videoInfo.cover_url || undefined}
                                        className="w-full max-h-[480px] object-contain"
                                        src={videoInfo.video_url}
                                        playsInline
                                    >
                                        您的浏览器不支持视频播放
                                    </video>
                                </div>

                                {/* Video Metadata */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                                    <div className="border border-neutral-200 rounded-xl p-3">
                                        <div className="text-xs text-neutral-400 mb-1">标题</div>
                                        <div className="text-sm text-neutral-800 truncate" title={videoInfo.title || ''}>
                                            {videoInfo.title || '未知'}
                                        </div>
                                    </div>
                                    <div className="border border-neutral-200 rounded-xl p-3">
                                        <div className="text-xs text-neutral-400 mb-1">作者</div>
                                        <div className="text-sm text-neutral-800 truncate">
                                            {videoInfo.author || '未知'}
                                        </div>
                                    </div>
                                    <div className="border border-neutral-200 rounded-xl p-3">
                                        <div className="text-xs text-neutral-400 mb-1">
                                            <Clock className="w-3 h-3 inline mr-0.5" />
                                            时长
                                        </div>
                                        <div className="text-sm text-neutral-800">
                                            {videoInfo.duration ? `${Math.floor(videoInfo.duration / 1000)}秒` : '未知'}
                                        </div>
                                    </div>
                                    <div className="border border-neutral-200 rounded-xl p-3">
                                        <div className="text-xs text-neutral-400 mb-1">视频ID</div>
                                        <div className="text-sm text-neutral-800 truncate font-mono text-xs">
                                            {videoInfo.video_id || '未知'}
                                        </div>
                                    </div>
                                </div>

                                {/* Copy link */}
                                <div className="flex items-center gap-3 mb-5">
                                    <button
                                        onClick={() => handleCopy(videoInfo.video_url, 'video-url')}
                                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-neutral-600 hover:text-primary-500 hover:bg-primary-100 rounded-lg transition-all border border-[#e2e8f0] hover:border-primary-500"
                                    >
                                        {copiedId === 'video-url' ? (
                                            <><Check className="w-4 h-4 text-success" />已复制</>
                                        ) : (
                                            <><Copy className="w-4 h-4" />复制视频链接</>
                                        )}
                                    </button>
                                </div>

                                {/* Reset link button */}
                                <div className="mb-5">
                                    <button
                                        onClick={handleReset}
                                        className="text-sm font-medium text-neutral-500 hover:text-neutral-700 transition-colors"
                                    >
                                        重新下载新链接
                                    </button>
                                </div>

                                {/* ── AI Analysis Section ── */}
                                {analysisStep === 'idle' && (
                                    <motion.button
                                        onClick={handleAnalyze}
                                        whileHover={{ scale: 1.02 }}
                                        whileTap={{ scale: 0.97 }}
                                        className="w-full h-12 rounded-xl text-base font-semibold text-white bg-gradient-brand cursor-pointer shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2"
                                    >
                                        <Wand2 className="w-5 h-5" />
                                        开始 AI 文案解析
                                    </motion.button>
                                )}

                                {analysisStep === 'analyzing' && (
                                    <div className="border border-neutral-200 rounded-xl p-8 flex flex-col items-center justify-center gap-3">
                                        <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
                                        <p className="text-sm text-neutral-700 font-medium">正在解析口播与画面...</p>
                                        <p className="text-xs text-neutral-400">语音转写 + 画面理解 + 文案融合，约 30-90 秒</p>
                                    </div>
                                )}

                                {analysisStep === 'failed' && (
                                    <div className="border border-error/20 bg-error/5 rounded-xl p-4 flex items-start gap-2">
                                        <AlertCircle className="w-4 h-4 text-error flex-shrink-0 mt-0.5" />
                                        <p className="text-sm text-error flex-1">{analysisError || 'AI 文案解析失败'}</p>
                                        <button
                                            onClick={handleAnalyze}
                                            className="flex items-center gap-1 text-sm font-medium text-error hover:underline flex-shrink-0"
                                        >
                                            <RotateCw className="w-3.5 h-3.5" />重试
                                        </button>
                                    </div>
                                )}

                                {analysisStep === 'done' && analysis && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="space-y-4"
                                    >
                                        {/* Parsed Script */}
                                        {analysis.parsed_script && (
                                            <div className="border border-[#C4E2FB] rounded-xl p-5 bg-gradient-to-br from-[#F0F5FF] to-white">
                                                <div className="flex items-center justify-between mb-4">
                                                    <div className="flex items-center gap-2">
                                                        <Sparkles className="w-4 h-4 text-primary-500" />
                                                        <h4 className="text-base font-semibold text-neutral-900">AI 结构化文案</h4>
                                                    </div>
                                                    <button
                                                        onClick={() => {
                                                            const ps = analysis.parsed_script!
                                                            const full = [ps.title, ps.hook, ps.body, ps.cta].filter(Boolean).join('\n\n')
                                                            handleCopy(full, 'script-full')
                                                        }}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-600 hover:text-primary-500 hover:bg-white rounded-lg transition-all border border-[#e2e8f0]"
                                                    >
                                                        {copiedId === 'script-full'
                                                            ? <><Check className="w-3.5 h-3.5 text-success" />已复制</>
                                                            : <><Copy className="w-3.5 h-3.5" />复制全文</>}
                                                    </button>
                                                </div>
                                                <div className="space-y-3">
                                                    {analysis.parsed_script.title && (
                                                        <div>
                                                            <div className="text-xs text-neutral-400 mb-1">标题</div>
                                                            <div className="text-sm font-semibold text-neutral-900">{analysis.parsed_script.title}</div>
                                                        </div>
                                                    )}
                                                    {analysis.parsed_script.hook && (
                                                        <div>
                                                            <div className="text-xs text-neutral-400 mb-1">开头钩子</div>
                                                            <div className="text-sm text-neutral-800">{analysis.parsed_script.hook}</div>
                                                        </div>
                                                    )}
                                                    {analysis.parsed_script.body && (
                                                        <div>
                                                            <div className="text-xs text-neutral-400 mb-1">正文</div>
                                                            <div className="text-sm text-neutral-800 whitespace-pre-wrap leading-relaxed">
                                                                {analysis.parsed_script.body}
                                                            </div>
                                                        </div>
                                                    )}
                                                    {analysis.parsed_script.cta && (
                                                        <div>
                                                            <div className="text-xs text-neutral-400 mb-1">行动号召（CTA）</div>
                                                            <div className="text-sm text-neutral-800">{analysis.parsed_script.cta}</div>
                                                        </div>
                                                    )}
                                                    {analysis.parsed_script.selling_points && analysis.parsed_script.selling_points.length > 0 && (
                                                        <div>
                                                            <div className="text-xs text-neutral-400 mb-1.5">卖点</div>
                                                            <div className="flex flex-wrap gap-1.5">
                                                                {analysis.parsed_script.selling_points.map((sp, i) => (
                                                                    <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary-500/10 text-[#5a9fe0] text-xs font-medium">
                                                                        <Tag className="w-3 h-3" />{sp}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                    {analysis.parsed_script.visual_points && analysis.parsed_script.visual_points.length > 0 && (
                                                        <div>
                                                            <div className="text-xs text-neutral-400 mb-1.5">画面要点</div>
                                                            <ul className="space-y-1">
                                                                {analysis.parsed_script.visual_points.map((vp, i) => (
                                                                    <li key={i} className="flex items-start gap-1.5 text-sm text-neutral-700">
                                                                        <Eye className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0 mt-0.5" />{vp}
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {/* Transcript (collapsible) */}
                                        {analysis.transcript?.text && (
                                            <CollapseSection label="口播逐字稿" icon={FileText}>
                                                <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto">
                                                    {analysis.transcript.text}
                                                </p>
                                            </CollapseSection>
                                        )}

                                        {/* Advance Button */}
                                        <motion.button
                                            onClick={handleAdvanceToStep2}
                                            whileHover={{ scale: 1.02 }}
                                            whileTap={{ scale: 0.97 }}
                                            className="w-full h-12 rounded-xl text-base font-semibold text-white bg-gradient-brand cursor-pointer shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2"
                                        >
                                            下一步：AI 改写脚本
                                        </motion.button>
                                    </motion.div>
                                )}

                                {/* Error message from download */}
                                {errorMessage && (
                                    <div className="mb-5 p-3 bg-error/5 border border-error/20 rounded-lg flex items-start gap-2">
                                        <p className="text-sm text-error">{errorMessage}</p>
                                        <button
                                            onClick={handleDownload}
                                            className="ml-auto flex items-center gap-1 text-sm font-medium text-error hover:underline flex-shrink-0"
                                        >
                                            <RotateCw className="w-3.5 h-3.5" />重试
                                        </button>
                                    </div>
                                )}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════
               Manual Mode
               ═══════════════════════════════════════════════════════ */}
            {inputMode === 'manual' && (
                <div className="max-w-2xl mx-auto">
                    {/* Industry */}
                    <div className="mb-6">
                        <label className="block text-lg font-semibold text-neutral-900 mb-3">行业类型</label>
                        <motion.div
                            className="flex flex-wrap gap-2"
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
                                        'px-4 py-2 text-sm rounded-full border transition-all font-medium',
                                        selectedIndustry === industry
                                            ? 'border-primary-500 bg-primary-100 text-primary-600 font-semibold'
                                            : 'bg-neutral-50 text-neutral-600 border-neutral-200 hover:border-neutral-300 hover:bg-neutral-100',
                                    )}
                                >
                                    {industry}
                                </motion.button>
                            ))}
                        </motion.div>
                    </div>

                    {/* Style */}
                    <div className="mb-6">
                        <label className="block text-lg font-semibold text-neutral-900 mb-3">脚本风格</label>
                        <motion.div
                            className="grid grid-cols-5 gap-3"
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
                                            'flex flex-col items-center gap-2 p-4 rounded-xl border transition-all',
                                            isSelected
                                                ? 'border-primary-500 bg-primary-100'
                                                : 'border-neutral-200 bg-neutral-50 hover:border-neutral-300 hover:bg-neutral-100',
                                        )}
                                    >
                                        <div
                                            className="w-10 h-10 rounded-lg flex items-center justify-center"
                                            style={{ backgroundColor: `${style.color}15`, color: style.color }}
                                        >
                                            <IconComp className="w-5 h-5" />
                                        </div>
                                        <div className="text-sm font-semibold text-neutral-900">{style.name}</div>
                                        <div className="text-xs text-neutral-500 text-center leading-tight">{style.subtitle}</div>
                                    </motion.button>
                                )
                            })}
                        </motion.div>
                    </div>

                    {/* Product Info */}
                    <div className="mb-6">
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
                                className="w-full bg-[#f8fafc] border border-[#e2e8f0] rounded-[10px] px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 resize-vertical focus:outline-none focus:border-primary-500 focus:ring-[3px] focus:ring-[rgba(124,184,245,0.15)] transition-all"
                            />
                            <div className="absolute bottom-2 right-3 text-xs text-neutral-400">
                                {productInfo.length}/500
                            </div>
                        </div>
                    </div>

                    {/* Advanced Options */}
                    <div className="mb-6">
                        <button
                            onClick={() => setShowAdvanced(!showAdvanced)}
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-primary-500 transition-colors"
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
                                                                ? 'border-primary-500 bg-primary-100 text-primary-600'
                                                                : 'border-[#e2e8f0] text-neutral-600 hover:border-[#cbd5e1]',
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
                                                className="w-full h-2 bg-[#e2e8f0] rounded-full appearance-none cursor-pointer accent-primary-500"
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
                                                className="w-full h-11 bg-white border border-[#e2e8f0] rounded-[10px] px-3 text-sm text-neutral-700 focus:outline-none focus:border-primary-500 focus:ring-[3px] focus:ring-[rgba(124,184,245,0.15)] transition-all"
                                            >
                                                {toneOptions.map((t) => (
                                                    <option key={t.value} value={t.value}>{t.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Advance Button */}
                    <motion.button
                        onClick={handleAdvanceToStep2}
                        disabled={!canProceedManual}
                        whileHover={canProceedManual ? { scale: 1.02 } : {}}
                        whileTap={canProceedManual ? { scale: 0.97 } : {}}
                        className={cn(
                            'w-full h-12 rounded-xl text-base font-semibold text-white transition-all duration-200',
                            canProceedManual
                                ? 'bg-gradient-brand cursor-pointer shadow-lg hover:shadow-xl'
                                : 'bg-neutral-300 cursor-not-allowed',
                        )}
                    >
                        <span className="flex items-center justify-center gap-2">
                            <Sparkles className="w-5 h-5" />
                            下一步：AI 生成脚本
                            <span className="text-lg leading-none">&rarr;</span>
                        </span>
                    </motion.button>
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════
               Template Mode
               ═══════════════════════════════════════════════════════ */}
            {inputMode === 'template' && (
                <div>
                    {/* Search */}
                    <div className="flex items-center gap-4 mb-6">
                        <div className="relative flex-1 max-w-md">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                            <input
                                type="text"
                                value={templateSearch}
                                onChange={(e) => setTemplateSearch(e.target.value)}
                                placeholder="搜索模板（名称或分类）"
                                className="w-full h-10 pl-9 pr-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-lg text-sm text-neutral-700 placeholder:text-neutral-400 focus:outline-none focus:border-primary-500 focus:ring-[3px] focus:ring-[rgba(124,184,245,0.15)] transition-all"
                            />
                        </div>
                        <span className="text-sm text-neutral-400">
                            共 {filteredTemplates.length} 个模板
                        </span>
                    </div>

                    {/* Template Grid */}
                    {filteredTemplates.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 text-neutral-400">
                            <Search className="w-12 h-12 mb-3 opacity-50" />
                            <p className="text-sm">没有找到匹配的模板</p>
                        </div>
                    ) : (
                        <motion.div
                            className="grid grid-cols-4 gap-4"
                            variants={staggerContainer}
                            initial="hidden"
                            animate="visible"
                        >
                            {filteredTemplates.map((tmpl) => {
                                const IconComp = templateIconMap[tmpl.icon] || Sparkles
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
                                            <span className="text-xs font-medium text-primary-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                                使用模板 &rarr;
                                            </span>
                                        </div>
                                    </motion.div>
                                )
                            })}
                        </motion.div>
                    )}
                </div>
            )}
        </div>
    )
}

/* ═══════════════════════════════════════════════════════════════════
   CollapseSection — local helper component
   ═══════════════════════════════════════════════════════════════════ */
function CollapseSection({
    label,
    icon: Icon,
    children,
}: {
    label: string
    icon: React.ElementType
    children: React.ReactNode
}) {
    const [open, setOpen] = useState(false)

    return (
        <div className="border border-neutral-200 rounded-xl overflow-hidden">
            <button
                onClick={() => setOpen((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 hover:bg-neutral-50 transition-colors"
            >
                <span className="flex items-center gap-2 text-sm font-medium text-neutral-700">
                    <Icon className="w-4 h-4 text-neutral-400" />
                    {label}
                </span>
                <ChevronDown
                    className={cn('w-4 h-4 text-neutral-400 transition-transform', open && 'rotate-180')}
                />
            </button>
            <AnimatePresence>
                {open && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: easeStandard }}
                        className="overflow-hidden"
                    >
                        <div className="px-4 pb-4">{children}</div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
