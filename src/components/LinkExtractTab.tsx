import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
    Link,
    Loader2,
    Sparkles,
    Check,
    Copy,
    Video,
    ThumbsUp,
    Bookmark,
    ExternalLink,
    RotateCw,
    Clock,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isValidDouyinUrl, rewriteModeOptions, rewriteStyles } from '@/lib/extractData';
import type { ExtractedContent, RewriteMode, RewriteResult } from '@/lib/extractData';
import { extractScript as apiExtractScript, rewriteScript as apiRewriteScript } from '@/lib/api';

const fadeUp = {
    hidden: { opacity: 0, y: 20 },
    visible: (d: number) => ({
        opacity: 1,
        y: 0,
        transition: { duration: 0.4, delay: d, ease: [0.25, 0.46, 0.45, 0.94] as const },
    }),
};

type Step = 'input' | 'extracting' | 'extracted' | 'rewriting' | 'rewritten';

export default function LinkExtractTab() {
    const [url, setUrl] = useState('');
    const [step, setStep] = useState<Step>('input');
    const [extracted, setExtracted] = useState<ExtractedContent | null>(null);
    const [rewriteMode, setRewriteMode] = useState<RewriteMode>('style_switch');
    const [targetStyle, setTargetStyle] = useState('种草型');
    const [versionCount, setVersionCount] = useState(3);
    const [rewriteResult, setRewriteResult] = useState<RewriteResult | null>(null);
    const [activeVersion, setActiveVersion] = useState(0);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const currentMode = rewriteModeOptions.find((m) => m.mode === rewriteMode);
    const urlValid = isValidDouyinUrl(url);

    const handleExtract = useCallback(async () => {
        if (!urlValid) {
            toast.error('链接格式不正确', { description: '请粘贴抖音分享链接' });
            return;
        }
        setStep('extracting');
        setErrorMessage(null);
        try {
            const result = await apiExtractScript(url);
            setExtracted(result);
            setStep('extracted');
            toast.success('文案提取成功');
        } catch (err) {
            const msg = err instanceof Error ? err.message : '提取失败';
            setErrorMessage(msg);
            setStep('input');
            toast.error('文案提取失败', { description: msg });
        }
    }, [url, urlValid]);

    const handleRewrite = useCallback(async () => {
        if (!extracted) return;
        setStep('rewriting');
        setErrorMessage(null);
        setActiveVersion(0);
        try {
            const result = await apiRewriteScript({
                source_text: extracted.voiceover_text || extracted.subtitle_text || extracted.video_info.description,
                mode: rewriteMode,
                target_style: currentMode?.requiresStyle ? targetStyle : undefined,
                version_count: versionCount,
            });
            setRewriteResult(result);
            setStep('rewritten');
            toast.success('改写完成', { description: `已生成${result.scripts.length}个版本` });
        } catch (err) {
            const msg = err instanceof Error ? err.message : '改写失败';
            setErrorMessage(msg);
            setStep('extracted');
            toast.error('改写失败', { description: msg });
        }
    }, [extracted, rewriteMode, targetStyle, versionCount, currentMode]);

    const handleCopy = useCallback((text: string, id: string) => {
        navigator.clipboard.writeText(text).then(() => {
            setCopiedId(id);
            toast.success('已复制到剪贴板');
            setTimeout(() => setCopiedId(null), 2000);
        });
    }, []);

    const handleReset = useCallback(() => {
        setUrl('');
        setStep('input');
        setExtracted(null);
        setRewriteResult(null);
        setErrorMessage(null);
        setRewriteMode('style_switch');
        setTargetStyle('种草型');
        setVersionCount(3);
    }, []);

    return (
        <div className="flex flex-col lg:flex-row gap-6">
            {/* ─── LEFT PANEL: Input & Controls (40%) ─── */}
            <motion.div
                className="w-full lg:w-[40%] flex-shrink-0"
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={0}
            >
                <div className="bg-white rounded-2xl p-6 shadow-card border border-neutral-200/60 sticky top-6">
                    {/* Step indicator */}
                    <div className="flex items-center gap-3 mb-6">
                        {[
                            { num: 1, label: '粘贴链接' },
                            { num: 2, label: '查看提取结果' },
                            { num: 3, label: '改写文案' },
                        ].map((s, i) => (
                            <div key={s.num} className="flex items-center gap-2">
                                <span
                                    className={cn(
                                        'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold',
                                        step !== 'input' && i === 0
                                            ? 'bg-success/10 text-success'
                                            : step === 'extracting' && i === 0
                                              ? 'bg-[#7CB8F5]/10 text-[#7CB8F5]'
                                              : (step === 'extracted' || step === 'rewriting' || step === 'rewritten') && i <= 1
                                                ? 'bg-success/10 text-success'
                                                : step === 'rewritten' && i === 2
                                                  ? 'bg-success/10 text-success'
                                                  : 'bg-neutral-100 text-neutral-400',
                                    )}
                                >
                                    {((step !== 'input' && i === 0) || (step === 'extracted' || step === 'rewriting' || step === 'rewritten') && i <= 1 || step === 'rewritten' && i === 2)
                                        ? <Check className="w-3.5 h-3.5" />
                                        : s.num}
                                </span>
                                <span className="text-xs text-neutral-500 hidden sm:inline">{s.label}</span>
                                {i < 2 && <span className="w-8 h-px bg-neutral-200" />}
                            </div>
                        ))}
                    </div>

                    {/* URL Input */}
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
                                disabled={step === 'extracting' || step === 'rewriting'}
                                className="w-full h-11 pl-9 pr-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-[10px] text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#7CB8F5] focus:ring-[3px] focus:ring-[rgba(124,184,245,0.15)] transition-all disabled:opacity-60"
                            />
                        </div>
                        {url && !urlValid && (
                            <p className="text-xs text-error mt-1.5">链接格式不正确，请粘贴抖音分享链接</p>
                        )}
                    </div>

                    {/* Extract Button */}
                    <motion.button
                        onClick={handleExtract}
                        disabled={!urlValid || step === 'extracting' || step === 'rewriting'}
                        whileHover={urlValid && step !== 'extracting' ? { scale: 1.02 } : {}}
                        whileTap={urlValid && step !== 'extracting' ? { scale: 0.97 } : {}}
                        className={cn(
                            'w-full h-12 rounded-xl text-base font-semibold text-white transition-all duration-200 mb-5',
                            urlValid && step !== 'extracting' && step !== 'rewriting'
                                ? 'bg-gradient-brand cursor-pointer shadow-lg hover:shadow-xl'
                                : 'bg-neutral-300 cursor-not-allowed',
                        )}
                    >
                        {step === 'extracting' ? (
                            <span className="flex items-center justify-center gap-2">
                                <Loader2 className="w-5 h-5 animate-spin" />
                                正在提取文案…
                            </span>
                        ) : (
                            <span className="flex items-center justify-center gap-2">
                                <Sparkles className="w-5 h-5" />
                                提取文案
                            </span>
                        )}
                    </motion.button>

                    {/* Error message */}
                    {errorMessage && step !== 'input' && (
                        <div className="mb-5 p-3 bg-error/5 border border-error/20 rounded-lg flex items-start gap-2">
                            <p className="text-sm text-error">{errorMessage}</p>
                            <button
                                onClick={step === 'extracted' || step === 'rewritten' ? handleRewrite : handleExtract}
                                className="ml-auto flex items-center gap-1 text-sm font-medium text-error hover:underline flex-shrink-0"
                            >
                                <RotateCw className="w-3.5 h-3.5" />
                                重试
                            </button>
                        </div>
                    )}

                    {/* Rewrite Controls — show after extraction */}
                    {(step === 'extracted' || step === 'rewriting' || step === 'rewritten') && (
                        <>
                            <div className="border-t border-neutral-100 pt-5 mb-5">
                                <label className="block text-lg font-semibold text-neutral-900 mb-3">
                                    改写模式
                                </label>
                                <div className="space-y-2">
                                    {rewriteModeOptions.map((opt) => (
                                        <button
                                            key={opt.mode}
                                            onClick={() => setRewriteMode(opt.mode)}
                                            disabled={step === 'rewriting'}
                                            className={cn(
                                                'w-full text-left px-4 py-3 rounded-[10px] border transition-all text-sm',
                                                rewriteMode === opt.mode
                                                    ? 'border-[#7CB8F5] bg-[#F0F5FF]/50 border-l-[3px]'
                                                    : 'border-[#e2e8f0] bg-[#f8fafc] hover:border-[#cbd5e1]',
                                                step === 'rewriting' && 'opacity-60 cursor-not-allowed',
                                            )}
                                        >
                                            <div className="font-semibold text-neutral-900">{opt.label}</div>
                                            <div className="text-xs text-neutral-500 mt-0.5">{opt.description}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Conditional: Style selector (only for modes that need it) */}
                            {currentMode?.requiresStyle && (
                                <div className="mb-4">
                                    <label className="block text-sm font-medium text-neutral-700 mb-2">
                                        目标风格
                                    </label>
                                    <select
                                        value={targetStyle}
                                        onChange={(e) => setTargetStyle(e.target.value)}
                                        disabled={step === 'rewriting'}
                                        className="w-full h-11 bg-white border border-[#e2e8f0] rounded-[10px] px-3 text-sm text-neutral-700 focus:outline-none focus:border-[#7CB8F5] focus:ring-[3px] focus:ring-[rgba(124,184,245,0.15)] transition-all"
                                    >
                                        {rewriteStyles.map((s) => (
                                            <option key={s.id} value={s.name}>{s.name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Version count */}
                            <div className="mb-5">
                                <label className="block text-sm font-medium text-neutral-700 mb-2">
                                    生成版本数：{versionCount}
                                </label>
                                <input
                                    type="range"
                                    min={1}
                                    max={5}
                                    value={versionCount}
                                    onChange={(e) => setVersionCount(Number(e.target.value))}
                                    disabled={step === 'rewriting'}
                                    className="w-full h-2 bg-[#e2e8f0] rounded-full appearance-none cursor-pointer accent-[#7CB8F5]"
                                />
                                <div className="flex justify-between text-xs text-neutral-400 mt-1">
                                    <span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
                                </div>
                            </div>

                            {/* Rewrite Button */}
                            <motion.button
                                onClick={handleRewrite}
                                disabled={step === 'rewriting'}
                                whileHover={step !== 'rewriting' ? { scale: 1.02 } : {}}
                                whileTap={step !== 'rewriting' ? { scale: 0.97 } : {}}
                                className={cn(
                                    'w-full h-12 rounded-xl text-base font-semibold text-white transition-all duration-200',
                                    step !== 'rewriting'
                                        ? 'bg-gradient-brand cursor-pointer shadow-lg hover:shadow-xl'
                                        : 'bg-neutral-300 cursor-not-allowed',
                                )}
                            >
                                {step === 'rewriting' ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        AI正在改写文案…
                                    </span>
                                ) : (
                                    <span className="flex items-center justify-center gap-2">
                                        <Sparkles className="w-5 h-5" />
                                        开始改写
                                    </span>
                                )}
                            </motion.button>
                        </>
                    )}

                    {/* Reset */}
                    {step === 'rewritten' && (
                        <button
                            onClick={handleReset}
                            className="w-full mt-3 py-2.5 text-sm font-medium text-neutral-500 hover:text-neutral-700 border border-neutral-200 rounded-xl hover:bg-neutral-50 transition-all"
                        >
                            重新提取新链接
                        </button>
                    )}
                </div>
            </motion.div>

            {/* ─── RIGHT PANEL: Results (60%) ─── */}
            <motion.div
                className="w-full lg:w-[60%] flex-shrink-0"
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={0.1}
            >
                <div className="bg-white rounded-2xl shadow-card border border-neutral-200/60 min-h-[600px]">
                    <AnimatePresence mode="wait">
                        {/* Empty state */}
                        {step === 'input' && (
                            <motion.div
                                key="empty"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="flex flex-col items-center justify-center py-24"
                            >
                                <div className="w-48 h-48 rounded-2xl bg-gradient-to-br from-[#F0F5FF] to-[#f1f5f9] flex items-center justify-center mb-6">
                                    <Link className="w-16 h-16 text-[#C4E2FB]" />
                                </div>
                                <h3 className="text-xl font-semibold text-neutral-500 mb-2">粘贴抖音链接开始提取</h3>
                                <p className="text-sm text-neutral-400">支持 v.douyin.com 分享链接</p>
                            </motion.div>
                        )}

                        {/* Loading state */}
                        {step === 'extracting' && (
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
                                <p className="text-base text-neutral-600 font-medium mb-1">正在提取文案…</p>
                                <p className="text-sm text-neutral-400">预计需要 5-10 秒</p>
                            </motion.div>
                        )}

                        {/* Extracted results */}
                        {(step === 'extracted' || step === 'rewriting') && extracted && (
                            <motion.div
                                key="extracted"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.3 }}
                                className="p-6"
                            >
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-lg font-semibold text-neutral-900">提取结果</h3>
                                    <a
                                        href={extracted.source_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-sm text-[#7CB8F5] hover:underline"
                                    >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                        查看原视频
                                    </a>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {[
                                        { label: '视频标题', value: extracted.video_info.title },
                                        { label: '话题标签', value: extracted.video_info.hashtags.join(' ') },
                                        { label: '口播文案 (ASR)', value: extracted.voiceover_text },
                                        { label: '字幕文本 (OCR)', value: extracted.subtitle_text },
                                    ].map((item) => (
                                        <div
                                            key={item.label}
                                            className="border border-[#e2e8f0] rounded-xl p-4"
                                        >
                                            <div className="text-xs text-neutral-400 mb-1.5">{item.label}</div>
                                            <div className="text-sm text-neutral-800 leading-relaxed line-clamp-4">
                                                {item.value || '暂无内容'}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </motion.div>
                        )}

                        {/* Rewritten results */}
                        {step === 'rewritten' && rewriteResult && (
                            <motion.div
                                key="rewritten"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.3 }}
                                className="p-6"
                            >
                                {/* Version tabs */}
                                <div className="flex gap-2 mb-5">
                                    {rewriteResult.scripts.slice(0, versionCount).map((script, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() => setActiveVersion(idx)}
                                            className={cn(
                                                'flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all border',
                                                activeVersion === idx
                                                    ? 'border-[#7CB8F5] bg-[#F0F5FF] text-[#9B8EC4]'
                                                    : 'border-[#e2e8f0] text-neutral-600 hover:border-[#cbd5e1] hover:bg-[#f8fafc]',
                                            )}
                                        >
                                            <span
                                                className="w-2.5 h-2.5 rounded-full"
                                                style={{
                                                    backgroundColor:
                                                        idx === 0 ? '#10b981' : idx === 1 ? '#7CB8F5' : '#f59e0b',
                                                }}
                                            />
                                            版本 {script.version}
                                        </button>
                                    ))}
                                </div>

                                {/* Active version content */}
                                <AnimatePresence mode="wait">
                                    {rewriteResult.scripts.slice(0, versionCount).map(
                                        (script, idx) =>
                                            activeVersion === idx && (
                                                <motion.div
                                                    key={idx}
                                                    initial={{ opacity: 0, y: 10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, y: -10 }}
                                                    transition={{ duration: 0.2 }}
                                                >
                                                    <div className="flex items-center gap-3 mb-4">
                                                        <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                                                            <Clock className="w-3 h-3" />
                                                            约{script.word_count}字
                                                        </span>
                                                    </div>

                                                    <h4 className="text-lg font-semibold text-neutral-900 mb-3">
                                                        {script.title}
                                                    </h4>

                                                    <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-5 mb-5 leading-relaxed text-[15px] text-neutral-800">
                                                        <p className="text-accent-purple font-medium mb-3">{script.hook}</p>
                                                        <p className="mb-3">{script.body}</p>
                                                        <p className="text-[#7CB8F5] font-medium">{script.cta}</p>
                                                    </div>

                                                    {/* Action buttons */}
                                                    <div className="flex items-center gap-3">
                                                        <button
                                                            onClick={() => handleCopy(`${script.hook}\n\n${script.body}\n\n${script.cta}`, `rewrite-${idx}`)}
                                                            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-neutral-600 hover:text-[#7CB8F5] hover:bg-[#F0F5FF] rounded-lg transition-all border border-[#e2e8f0] hover:border-[#7CB8F5]"
                                                        >
                                                            {copiedId === `rewrite-${idx}` ? (
                                                                <><Check className="w-4 h-4 text-success" />已复制</>
                                                            ) : (
                                                                <><Copy className="w-4 h-4" />复制文案</>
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
                                                            <button onClick={() => toast.success('已标记为有帮助')} className="p-2 text-neutral-400 hover:text-success hover:bg-success/10 rounded-lg transition-all">
                                                                <ThumbsUp className="w-4 h-4" />
                                                            </button>
                                                            <button onClick={() => toast.success('已收藏到脚本库')} className="p-2 text-neutral-400 hover:text-accent-purple hover:bg-accent-purple/10 rounded-lg transition-all">
                                                                <Bookmark className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            ),
                                    )}
                                </AnimatePresence>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </motion.div>
        </div>
    );
}
