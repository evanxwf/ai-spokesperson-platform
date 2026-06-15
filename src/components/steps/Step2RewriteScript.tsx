import { useState, useCallback, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'
import { Loader2, Clock, Copy, Check, ThumbsUp, ThumbsDown, Bookmark, Sparkles, ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { generateScript as apiGenerateScript, rewriteScript } from '@/lib/api'
import type { ScriptItem, RewriteMode } from '@/lib/api'
import type { Step1Data, Step2Data } from '@/pages/ScriptStudioNew'

interface Step2RewriteScriptProps {
  step1Data: Step1Data
  onComplete: (data: Step2Data) => void
  onBack: () => void
}

const rewriteModeLabels: { mode: RewriteMode; label: string; desc: string }[] = [
  { mode: 'style_switch', label: '风格转换', desc: '切换为不同风格的脚本' },
  { mode: 'expand', label: '扩写', desc: '丰富细节，延长脚本' },
  { mode: 'extract_sell', label: '提炼卖点', desc: '突出核心卖点' },
  { mode: 'dedup', label: '去重', desc: '去除冗余，精简表达' },
]

const styleColors: Record<number, string> = { 0: '#10b981', 1: '#7CB8F5', 2: '#f59e0b', 3: '#9B8EC4', 4: '#F0A0B0' }

export default function Step2RewriteScript({ step1Data, onComplete, onBack }: Step2RewriteScriptProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [scripts, setScripts] = useState<ScriptItem[]>([])
  const [titles, setTitles] = useState<string[]>([])
  const [hashtags, setHashtags] = useState<string[]>([])
  const [activeVersion, setActiveVersion] = useState(0)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [selectedTitle, setSelectedTitle] = useState(0)
  const hasTriggered = useRef(false)

  const [rewriteMode, setRewriteMode] = useState<RewriteMode>('style_switch')
  const [targetStyle, setTargetStyle] = useState('种草型')
  const [rewriteVersionCount, setRewriteVersionCount] = useState(3)

  /* auto-trigger generateScript for manual mode */
  useEffect(() => {
    if (step1Data.mode === 'manual' && !hasTriggered.current) {
      hasTriggered.current = true
      handleManualGenerate()
    }
  }, [])

  const handleManualGenerate = async () => {
    if (!step1Data.industry || !step1Data.style || !step1Data.productInfo) return
    setIsLoading(true)
    try {
      const styleMap: Record<string, string> = {
        grass: '种草型', acquire: '获客型', convert: '成交型', knowledge: '知识型', franchise: '招商型',
      }
      const styleName = styleMap[step1Data.style] || step1Data.style
      const durationNum = parseInt((step1Data.duration || '30秒').replace(/[^0-9]/g, ''), 10)
      const res = await apiGenerateScript({
        industry: step1Data.industry,
        style: styleName,
        product_name: step1Data.productInfo.split('\n')[0]?.slice(0, 30) || step1Data.productInfo.slice(0, 30),
        selling_points: step1Data.productInfo,
        duration: durationNum,
        version_count: step1Data.versionCount || 3,
        tone: step1Data.tone || 'friendly',
      })
      setScripts(res.scripts)
      setTitles(res.titles)
      setHashtags(res.hashtags || [])
      setIsLoading(false)
      toast.success('脚本生成成功')
    } catch (err) {
      setIsLoading(false)
      toast.error('生成失败', { description: err instanceof Error ? err.message : '未知错误' })
    }
  }

  const handleRewrite = async () => {
    if (!step1Data.sourceText) {
      toast.warning('没有可改写的文案', { description: '请返回 Step 1 完成 AI 解析后再试' })
      return
    }
    setIsLoading(true)
    try {
      const res = await rewriteScript({
        source_text: step1Data.sourceText,
        mode: rewriteMode,
        target_style: targetStyle,
        version_count: rewriteVersionCount,
      })
      setScripts(res.scripts as ScriptItem[])
      setTitles(res.titles)
      setHashtags(res.hashtags || [])
      setIsLoading(false)
      toast.success(`改写完成，生成${res.scripts.length}个版本`)
    } catch (err) {
      console.error('rewriteScript error:', err)
      setIsLoading(false)
      toast.error('改写失败', { description: err instanceof Error ? err.message : '未知错误' })
    }
  }

  const handleCopy = useCallback((text: string, id: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id)
      toast.success('已复制到剪贴板')
      setTimeout(() => setCopiedId(null), 2000)
    })
  }, [])

  const handleAdvance = () => {
    const script = scripts[activeVersion]
    if (!script) return
    onComplete({
      scriptTitle: titles[selectedTitle] || script.title,
      scriptContent: [script.hook, script.body, script.cta].filter(Boolean).join('\n\n'),
      wordCount: script.word_count,
      duration: script.duration_estimate,
      scripts,
      titles,
      hashtags,
    })
  }

  const renderScriptContent = (script: ScriptItem) => {
    let content = [script.hook, script.body, script.cta].filter(Boolean).join('\n\n')
    ;(script.keywords_highlight || []).forEach((phrase) => {
      content = content.split(phrase).join(`{{HL:${phrase}}}`)
    })
    return content.split('{{HL:').map((part, i) => {
      if (i === 0) return <span key={i}>{part}</span>
      const [phrase, ...rest] = part.split('}}')
      return (
        <span key={i}>
          <span className="bg-primary-600/15 text-primary-600 font-semibold px-1 rounded">{phrase}</span>
          {rest.join('')}
        </span>
      )
    })
  }

  return (
    <div className="bg-white rounded-2xl shadow-card border border-neutral-200/60 p-6 lg:p-8">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={onBack} className="p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-xl font-bold text-neutral-900">AI 脚本改写与审核</h2>
          <p className="text-sm text-neutral-500">
            {step1Data.mode === 'link' ? '基于解析文案改写生成多版本' : '基于表单信息生成多版本脚本'}
          </p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left Column */}
        <div className="flex-1 min-w-0">
          {/* Link mode: source text + rewrite config */}
          {step1Data.mode === 'link' && !isLoading && scripts.length === 0 && (
            <div className="mb-6">
              <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4 mb-4">
                <div className="text-xs font-semibold text-neutral-500 mb-2">原文（来自 Step 1 解析）</div>
                <div className="text-sm text-neutral-700 whitespace-pre-wrap line-clamp-4">{step1Data.sourceText}</div>
              </div>
              <div className="space-y-4 mb-4">
                <div>
                  <div className="text-xs font-medium text-neutral-500 mb-2">改写模式</div>
                  <div className="flex gap-2 flex-wrap">
                    {rewriteModeLabels.map(({ mode, label, desc }) => (
                      <button key={mode} onClick={() => setRewriteMode(mode)}
                        className={cn(
                          'px-3 py-2 rounded-lg text-xs font-medium border transition-all',
                          rewriteMode === mode
                            ? 'border-primary-500 bg-primary-100 text-primary-600'
                            : 'border-neutral-200 text-neutral-600 hover:border-neutral-300',
                        )}
                        title={desc}>{label}</button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div>
                    <label className="text-xs font-medium text-neutral-500 block mb-1">目标风格</label>
                    <select value={targetStyle} onChange={(e) => setTargetStyle(e.target.value)}
                      className="h-9 bg-white border border-neutral-200 rounded-lg px-3 text-sm focus:outline-none focus:border-primary-500">
                      {['种草型', '获客型', '成交型', '知识型', '招商型'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-neutral-500 block mb-1">版本数</label>
                    <select value={rewriteVersionCount} onChange={(e) => setRewriteVersionCount(Number(e.target.value))}
                      className="h-9 bg-white border border-neutral-200 rounded-lg px-3 text-sm focus:outline-none focus:border-primary-500">
                      {[1, 2, 3, 4, 5].map((n) => (<option key={n} value={n}>{n}</option>))}
                    </select>
                  </div>
                </div>
              </div>
              <button onClick={handleRewrite} disabled={isLoading}
                className="w-full h-11 rounded-lg text-sm font-semibold text-white bg-gradient-brand hover:brightness-110 transition-all flex items-center justify-center gap-2">
                <Sparkles className="w-4 h-4" /> 改写生成
              </button>
            </div>
          )}

          {/* Loading */}
          {isLoading && (
            <div className="flex flex-col items-center py-16">
              <Loader2 className="w-10 h-10 text-primary-500 animate-spin mb-4" />
              <p className="text-base text-neutral-700 font-medium">
                {step1Data.mode === 'link' ? '正在改写脚本…' : 'AI 正在生成脚本…'}
              </p>
              <p className="text-sm text-neutral-400 mt-1">预计10-30秒</p>
            </div>
          )}

          {/* Results */}
          {!isLoading && scripts.length > 0 && (
            <div>
              <div className="flex gap-2 mb-5">
                {scripts.map((script, idx) => (
                  <button key={idx} onClick={() => setActiveVersion(idx)}
                    className={cn(
                      'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all border',
                      activeVersion === idx
                        ? 'border-primary-500 bg-primary-100 text-primary-600'
                        : 'border-neutral-200 text-neutral-600 hover:border-neutral-300 hover:bg-neutral-50',
                    )}>
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: styleColors[idx] || '#94a3b8' }} />
                    {script.version}
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                {scripts.map((script, idx) => idx === activeVersion && (
                  <motion.div key={idx} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                    <div className="flex items-center gap-3 mb-4">
                      <span className="px-2.5 py-1 rounded-md bg-primary-100 text-primary-600 text-xs font-semibold">{script.version}</span>
                      <span className="text-xs text-neutral-500 flex items-center gap-1"><Clock className="w-3 h-3" />{script.duration_estimate}</span>
                      <span className="text-xs text-neutral-500">{script.word_count}字</span>
                    </div>
                    <h3 className="text-lg font-semibold text-neutral-900 mb-4">{script.title}</h3>
                    <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-5 mb-5 leading-relaxed text-[15px] text-neutral-800 whitespace-pre-wrap">
                      {renderScriptContent(script)}
                    </div>
                    <div className="flex items-center gap-3">
                      <button onClick={() => handleCopy([script.hook, script.body, script.cta].join('\n\n'), `script-${idx}`)}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-neutral-600 hover:text-primary-500 hover:bg-primary-100 rounded-lg transition-all border border-neutral-200 hover:border-primary-500">
                        {copiedId === `script-${idx}` ? <><Check className="w-4 h-4 text-success" />已复制</> : <><Copy className="w-4 h-4" />复制脚本</>}
                      </button>
                      <button onClick={() => toast.success('已收藏')}
                        className="p-2 text-neutral-400 hover:text-primary-600 hover:bg-primary-100 rounded-lg transition-all">
                        <Bookmark className="w-4 h-4" />
                      </button>
                      <div className="flex items-center gap-1 ml-auto">
                        <button onClick={() => toast.success('已标记')} className="p-2 text-neutral-400 hover:text-success hover:bg-success/10 rounded-lg"><ThumbsUp className="w-4 h-4" /></button>
                        <button onClick={() => toast.info('已收到反馈')} className="p-2 text-neutral-400 hover:text-error hover:bg-error/10 rounded-lg"><ThumbsDown className="w-4 h-4" /></button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              <div className="mt-8 pt-6 border-t border-neutral-100">
                <button onClick={handleAdvance}
                  className="w-full h-11 rounded-lg text-sm font-semibold text-white bg-primary-500 hover:bg-primary-600 transition-all flex items-center justify-center gap-2">
                  选定此版本，生成视频 → Step 3
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Titles & Hashtags */}
        {!isLoading && (titles.length > 0 || hashtags.length > 0) && (
          <div className="w-full lg:w-72 flex-shrink-0 space-y-4">
            {titles.length > 0 && (
              <div className="border border-neutral-200 rounded-xl p-4">
                <h4 className="text-sm font-semibold text-neutral-900 mb-3">推荐标题</h4>
                <div className="space-y-2">
                  {titles.map((title, idx) => (
                    <button key={idx} onClick={() => setSelectedTitle(idx)}
                      className={cn(
                        'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left text-sm transition-all',
                        selectedTitle === idx
                          ? 'border-primary-500 bg-primary-100'
                          : 'border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50',
                      )}>
                      <span className={cn(
                        'w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0',
                        selectedTitle === idx ? 'border-primary-500 bg-primary-500' : 'border-neutral-300',
                      )}>
                        {selectedTitle === idx && <Check className="w-2.5 h-2.5 text-white" />}
                      </span>
                      <span className="text-neutral-800">{title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {hashtags.length > 0 && (
              <div className="border border-neutral-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold text-neutral-900">话题标签</h4>
                  <button onClick={() => handleCopy(hashtags.join(' '), 'all-hashtags')}
                    className="text-xs text-primary-500 hover:text-primary-600">
                    {copiedId === 'all-hashtags' ? '已复制' : '复制全部'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {hashtags.map((tag) => (
                    <span key={tag} className="px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-600 text-xs font-medium">{tag}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
