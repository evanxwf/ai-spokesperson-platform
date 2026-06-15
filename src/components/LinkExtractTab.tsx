import { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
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
    Upload,
    Film,
    Download,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isValidDouyinUrl } from '@/lib/extractData';
import type { VideoDownloadInfo } from '@/lib/extractData';
import { downloadVideo, analyzeFromLink, getVideoAnalysis, uploadDigitalHumanImage, createDigitalHuman, getDigitalHuman, COSYVOICE_VOICES } from '@/lib/api';
import type { VideoAnalysisResult, DigitalHumanResult } from '@/lib/api';

const fadeUp = {
    hidden: { opacity: 0, y: 20 },
    visible: (d: number) => ({
        opacity: 1,
        y: 0,
        transition: { duration: 0.4, delay: d, ease: [0.25, 0.46, 0.45, 0.94] as const },
    }),
};

type Step = 'input' | 'downloading' | 'downloaded';

export default function LinkExtractTab() {
    const [url, setUrl] = useState('');
    const [step, setStep] = useState<Step>('input');
    const [videoInfo, setVideoInfo] = useState<VideoDownloadInfo | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [analysisStep, setAnalysisStep] = useState<'idle' | 'analyzing' | 'done' | 'failed'>('idle');
    const [analysis, setAnalysis] = useState<VideoAnalysisResult | null>(null);
    const [analysisError, setAnalysisError] = useState<string | null>(null);
    const [showTranscript, setShowTranscript] = useState(false);
    const [showVisual, setShowVisual] = useState(false);
    const pollCancelled = useRef(false);

    // 数字人视频相关 state
    const [dhImageUrl, setDhImageUrl] = useState('');
    const [dhScript, setDhScript] = useState('');
    const [dhVoice, setDhVoice] = useState('longxiaochun');
    const [dhStep, setDhStep] = useState<'idle' | 'uploading' | 'generating' | 'done' | 'failed'>('idle');
    const [dhResult, setDhResult] = useState<DigitalHumanResult | null>(null);
    const [dhError, setDhError] = useState<string | null>(null);
    const [analyzedVideoId, setAnalyzedVideoId] = useState('');

    useEffect(() => () => { pollCancelled.current = true; }, []);

    // 解析完成后预填口播稿
    useEffect(() => {
        if (analysisStep === 'done' && analysis?.parsed_script?.body && !dhScript) {
            setDhScript(analysis.parsed_script.body);
        }
    }, [analysisStep, analysis, dhScript]);

    const urlValid = isValidDouyinUrl(url);

    // Extract just the URL from mobile share text (e.g. "文案... https://v.douyin.com/xxx/ ...extra")
    const extractUrl = (text: string): string => {
        const m = text.match(/(https?:\/\/[^\s]+)/g);
        if (!m) return text;
        const douyinUrl = m.find((u) => isValidDouyinUrl(u));
        return douyinUrl || m[0];
    };

    const handleDownload = useCallback(async () => {
        if (!urlValid) {
            toast.error('链接格式不正确', { description: '请粘贴抖音分享链接' });
            return;
        }
        const cleanUrl = extractUrl(url);
        setStep('downloading');
        setErrorMessage(null);
        try {
            const result = await downloadVideo(cleanUrl);
            setVideoInfo(result);
            setStep('downloaded');
            toast.success('视频下载完成');
        } catch (err) {
            const msg = err instanceof Error ? err.message : '下载失败';
            setErrorMessage(msg);
            setStep('input');
            toast.error('视频下载失败', { description: msg });
        }
    }, [url, urlValid]);

    const handleAnalyze = useCallback(async () => {
        const cleanUrl = extractUrl(url);
        setAnalysisStep('analyzing');
        setAnalysisError(null);
        pollCancelled.current = false;
        try {
            const { video_id } = await analyzeFromLink(cleanUrl);
            const poll = async () => {
                if (pollCancelled.current) return;
                try {
                    const r = await getVideoAnalysis(video_id);
                    if (r.status === 'completed') {
                        setAnalysis(r);
                        setAnalysisStep('done');
                        setAnalyzedVideoId(video_id);
                        toast.success('AI 文案解析完成');
                    } else if (r.status === 'failed') {
                        setAnalysisError(r.error_message || '解析失败');
                        setAnalysisStep('failed');
                        toast.error('AI 文案解析失败', { description: r.error_message || '' });
                    } else {
                        setTimeout(poll, 3000);
                    }
                } catch {
                    if (!pollCancelled.current) setTimeout(poll, 3000);
                }
            };
            poll();
        } catch (err) {
            const msg = err instanceof Error ? err.message : '解析发起失败';
            setAnalysisError(msg);
            setAnalysisStep('failed');
            toast.error('AI 文案解析失败', { description: msg });
        }
    }, [url]);

    const handleCopy = useCallback((text: string, id: string) => {
        navigator.clipboard.writeText(text).then(() => {
            setCopiedId(id);
            toast.success('已复制到剪贴板');
            setTimeout(() => setCopiedId(null), 2000);
        });
    }, []);

    const handleGenerateDH = useCallback(async () => {
        setDhStep('generating'); setDhError(null); pollCancelled.current = false;
        try {
            const { job_id } = await createDigitalHuman({ image_url: dhImageUrl, script_text: dhScript,
                voice_id: dhVoice, source_video_id: analyzedVideoId || undefined });
            let attempts = 0;
            const maxAttempts = 90; // 90 × 4s = 6 分钟超时保护，避免后台任务卡住时无限轮询
            const poll = async () => {
                if (pollCancelled.current) return;
                if (attempts++ >= maxAttempts) { setDhError('生成超时，请重试'); setDhStep('failed'); return; }
                try {
                    const r = await getDigitalHuman(job_id);
                    if (r.status === 'completed') { setDhResult(r); setDhStep('done'); toast.success('数字人视频生成完成'); }
                    else if (r.status === 'failed') { setDhError(r.error_message || '生成失败'); setDhStep('failed'); }
                    else setTimeout(poll, 4000);
                } catch { if (!pollCancelled.current) setTimeout(poll, 4000); }
            };
            poll();
        } catch (err) { setDhError(err instanceof Error ? err.message : '生成失败'); setDhStep('failed'); }
    }, [dhImageUrl, dhScript, dhVoice, analyzedVideoId]);

    const handleReset = useCallback(() => {
        setUrl('');
        setStep('input');
        setVideoInfo(null);
        setErrorMessage(null);
        pollCancelled.current = true;
        setAnalysisStep('idle');
        setAnalysis(null);
        setAnalysisError(null);
        setShowTranscript(false);
        setShowVisual(false);
        setDhImageUrl('');
        setDhScript('');
        setDhStep('idle');
        setDhResult(null);
        setDhError(null);
        setAnalyzedVideoId('');
    }, []);

    const isDownloading = step === 'downloading';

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
                            { num: 2, label: '下载视频' },
                        ].map((s, i) => (
                            <div key={s.num} className="flex items-center gap-2">
                                <span
                                    className={cn(
                                        'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold',
                                        i === 0 && step !== 'input'
                                            ? step === 'downloading' ? 'bg-[#7CB8F5]/10 text-[#7CB8F5]' : 'bg-success/10 text-success'
                                            : i === 1 && step === 'downloaded'
                                                ? 'bg-success/10 text-success'
                                                : 'bg-neutral-100 text-neutral-400',
                                    )}
                                >
                                    {(i === 0 && step !== 'input') || (i === 1 && step === 'downloaded')
                                        ? <Check className="w-3.5 h-3.5" />
                                        : s.num}
                                </span>
                                <span className="text-xs text-neutral-500 hidden sm:inline">{s.label}</span>
                                {i < 1 && <span className="w-8 h-px bg-neutral-200" />}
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
                                disabled={isDownloading}
                                className="w-full h-11 pl-9 pr-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-[10px] text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#7CB8F5] focus:ring-[3px] focus:ring-[rgba(124,184,245,0.15)] transition-all disabled:opacity-60"
                            />
                        </div>
                        {url && !urlValid && (
                            <p className="text-xs text-error mt-1.5">链接格式不正确，请粘贴抖音分享链接</p>
                        )}
                    </div>

                    {/* Download Button */}
                    <motion.button
                        onClick={handleDownload}
                        disabled={!urlValid || isDownloading}
                        whileHover={urlValid && !isDownloading ? { scale: 1.02 } : {}}
                        whileTap={urlValid && !isDownloading ? { scale: 0.97 } : {}}
                        className={cn(
                            'w-full h-12 rounded-xl text-base font-semibold text-white transition-all duration-200 mb-5',
                            urlValid && !isDownloading
                                ? 'bg-gradient-brand cursor-pointer shadow-lg hover:shadow-xl'
                                : 'bg-neutral-300 cursor-not-allowed',
                        )}
                    >
                        {isDownloading ? (
                            <span className="flex items-center justify-center gap-2">
                                <Loader2 className="w-5 h-5 animate-spin" />
                                正在下载视频…
                            </span>
                        ) : (
                            <span className="flex items-center justify-center gap-2">
                                <Sparkles className="w-5 h-5" />
                                下载视频
                            </span>
                        )}
                    </motion.button>

                    {/* Error message */}
                    {errorMessage && (
                        <div className="mb-5 p-3 bg-error/5 border border-error/20 rounded-lg flex items-start gap-2">
                            <p className="text-sm text-error">{errorMessage}</p>
                            <button
                                onClick={handleDownload}
                                className="ml-auto flex items-center gap-1 text-sm font-medium text-error hover:underline flex-shrink-0"
                            >
                                <RotateCw className="w-3.5 h-3.5" />
                                重试
                            </button>
                        </div>
                    )}

                    {/* Reset */}
                    {step === 'downloaded' && (
                        <button
                            onClick={handleReset}
                            className="w-full mt-3 py-2.5 text-sm font-medium text-neutral-500 hover:text-neutral-700 border border-neutral-200 rounded-xl hover:bg-neutral-50 transition-all"
                        >
                            重新下载新链接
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
                                <h3 className="text-xl font-semibold text-neutral-500 mb-2">粘贴抖音链接开始下载</h3>
                                <p className="text-sm text-neutral-400">支持 v.douyin.com 分享链接</p>
                            </motion.div>
                        )}

                        {/* Loading state */}
                        {isDownloading && (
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
                                <p className="text-base text-neutral-600 font-medium mb-1">正在下载视频…</p>
                                <p className="text-sm text-neutral-400">预计需要 10-60 秒</p>
                            </motion.div>
                        )}

                        {/* Downloaded — video player */}
                        {step === 'downloaded' && videoInfo && (
                            <motion.div
                                key="downloaded"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.3 }}
                                className="p-6"
                            >
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-lg font-semibold text-neutral-900">
                                        {videoInfo.title || '视频预览'}
                                    </h3>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-success/10 text-success text-xs font-medium">
                                        <Check className="w-3.5 h-3.5" />
                                        已下载
                                    </span>
                                </div>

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
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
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

                                {/* Copy Link Button */}
                                <div className="flex items-center gap-3 mb-4">
                                    <button
                                        onClick={() => handleCopy(videoInfo.video_url, 'video-url')}
                                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-neutral-600 hover:text-[#7CB8F5] hover:bg-[#F0F5FF] rounded-lg transition-all border border-[#e2e8f0] hover:border-[#7CB8F5]"
                                    >
                                        {copiedId === 'video-url' ? (
                                            <><Check className="w-4 h-4 text-success" />已复制</>
                                        ) : (
                                            <><Copy className="w-4 h-4" />复制视频链接</>
                                        )}
                                    </button>
                                </div>

                                {/* ─── AI 文案解析 ─── */}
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
                                        <Loader2 className="w-8 h-8 text-[#7CB8F5] animate-spin" />
                                        <p className="text-sm text-neutral-700 font-medium">正在解析口播与画面…</p>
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
                                        {/* 结构化文案 */}
                                        {analysis.parsed_script && (
                                            <div className="border border-[#C4E2FB] rounded-xl p-5 bg-gradient-to-br from-[#F0F5FF] to-white">
                                                <div className="flex items-center justify-between mb-4">
                                                    <div className="flex items-center gap-2">
                                                        <Sparkles className="w-4 h-4 text-[#7CB8F5]" />
                                                        <h4 className="text-base font-semibold text-neutral-900">AI 结构化文案</h4>
                                                    </div>
                                                    <button
                                                        onClick={() => {
                                                            const ps = analysis.parsed_script!;
                                                            const full = [ps.title, ps.hook, ps.body, ps.cta].filter(Boolean).join('\n\n');
                                                            handleCopy(full, 'script-full');
                                                        }}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-600 hover:text-[#7CB8F5] hover:bg-white rounded-lg transition-all border border-[#e2e8f0]"
                                                    >
                                                        {copiedId === 'script-full' ? <><Check className="w-3.5 h-3.5 text-success" />已复制</> : <><Copy className="w-3.5 h-3.5" />复制全文</>}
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
                                                            <div className="text-sm text-neutral-800 whitespace-pre-wrap leading-relaxed">{analysis.parsed_script.body}</div>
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
                                                                    <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#7CB8F5]/10 text-[#5a9fe0] text-xs font-medium">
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

                                        {/* 口播逐字稿（折叠） */}
                                        {analysis.transcript?.text && (
                                            <div className="border border-neutral-200 rounded-xl overflow-hidden">
                                                <button
                                                    onClick={() => setShowTranscript((v) => !v)}
                                                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-neutral-50 transition-colors"
                                                >
                                                    <span className="flex items-center gap-2 text-sm font-medium text-neutral-700">
                                                        <FileText className="w-4 h-4 text-neutral-400" />口播逐字稿
                                                    </span>
                                                    <ChevronDown className={cn('w-4 h-4 text-neutral-400 transition-transform', showTranscript && 'rotate-180')} />
                                                </button>
                                                {showTranscript && (
                                                    <div className="px-4 pb-4">
                                                        <div className="flex justify-end mb-2">
                                                            <button onClick={() => handleCopy(analysis.transcript!.text, 'transcript')} className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-[#7CB8F5]">
                                                                {copiedId === 'transcript' ? <><Check className="w-3 h-3 text-success" />已复制</> : <><Copy className="w-3 h-3" />复制</>}
                                                            </button>
                                                        </div>
                                                        <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto">{analysis.transcript.text}</p>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* 画面理解摘要（折叠） */}
                                        {analysis.visual_summary?.summary && (
                                            <div className="border border-neutral-200 rounded-xl overflow-hidden">
                                                <button
                                                    onClick={() => setShowVisual((v) => !v)}
                                                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-neutral-50 transition-colors"
                                                >
                                                    <span className="flex items-center gap-2 text-sm font-medium text-neutral-700">
                                                        <Eye className="w-4 h-4 text-neutral-400" />画面理解摘要
                                                        {analysis.visual_summary.frames?.length ? <span className="text-xs text-neutral-400">（{analysis.visual_summary.frames.length} 帧）</span> : null}
                                                    </span>
                                                    <ChevronDown className={cn('w-4 h-4 text-neutral-400 transition-transform', showVisual && 'rotate-180')} />
                                                </button>
                                                {showVisual && (
                                                    <div className="px-4 pb-4">
                                                        <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto">{analysis.visual_summary.summary}</p>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* ─── 数字人视频生成 ─── */}
                                        <div className="border border-[#C4E2FB] rounded-xl p-5 bg-gradient-to-br from-[#FFF7F0] to-white">
                                            <div className="flex items-center gap-2 mb-4">
                                                <Film className="w-4 h-4 text-[#7CB8F5]" />
                                                <h4 className="text-base font-semibold text-neutral-900">🎬 用我的数字人生成视频</h4>
                                            </div>
                                            <div className="mb-3">
                                                <div className="text-xs text-neutral-400 mb-1.5">数字人图片（JPG/PNG，≤10MB）</div>
                                                {dhImageUrl ? (
                                                    <div className="flex items-center gap-3">
                                                        <img src={dhImageUrl} className="w-16 h-16 rounded-lg object-cover border border-neutral-200" />
                                                        <button onClick={() => setDhImageUrl('')} className="text-xs text-neutral-500 hover:text-error">重新上传</button>
                                                    </div>
                                                ) : (
                                                    <label className="flex items-center justify-center gap-2 h-11 border border-dashed border-neutral-300 rounded-lg cursor-pointer hover:border-[#7CB8F5] text-sm text-neutral-500">
                                                        <Upload className="w-4 h-4" />点击上传图片
                                                        <input type="file" accept="image/jpeg,image/png" className="hidden"
                                                            onChange={async (e) => {
                                                                const f = e.target.files?.[0]; if (!f) return;
                                                                setDhStep('uploading');
                                                                try { const { image_url } = await uploadDigitalHumanImage(f); setDhImageUrl(image_url); setDhStep('idle'); }
                                                                catch (err) { toast.error(err instanceof Error ? err.message : '上传失败'); setDhStep('idle'); }
                                                            }} />
                                                    </label>
                                                )}
                                            </div>
                                            <div className="mb-3">
                                                <div className="text-xs text-neutral-400 mb-1.5">口播稿（已预填解析正文，可编辑）</div>
                                                <textarea value={dhScript} onChange={(e) => setDhScript(e.target.value)} rows={4}
                                                    className="w-full p-3 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#7CB8F5] resize-none" />
                                            </div>
                                            <div className="mb-4">
                                                <div className="text-xs text-neutral-400 mb-1.5">音色</div>
                                                <select value={dhVoice} onChange={(e) => setDhVoice(e.target.value)}
                                                    className="w-full h-10 px-3 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#7CB8F5]">
                                                    {COSYVOICE_VOICES.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                                                </select>
                                            </div>
                                            {dhStep === 'generating' ? (
                                                <div className="flex flex-col items-center gap-2 py-4">
                                                    <Loader2 className="w-6 h-6 text-[#7CB8F5] animate-spin" />
                                                    <p className="text-sm text-neutral-600">数字人视频生成中…约 1-3 分钟</p>
                                                </div>
                                            ) : dhStep === 'done' && dhResult?.video_url ? (
                                                <div className="space-y-3">
                                                    <video controls src={dhResult.video_url} className="w-full rounded-lg max-h-[400px]" />
                                                    <a href={dhResult.video_url} download className="inline-flex items-center gap-1.5 text-sm text-[#7CB8F5] hover:underline">
                                                        <Download className="w-4 h-4" />下载视频
                                                    </a>
                                                </div>
                                            ) : (
                                                <button onClick={handleGenerateDH} disabled={!dhImageUrl || !dhScript || dhStep === 'uploading'}
                                                    className={cn('w-full h-11 rounded-xl text-sm font-semibold text-white transition-all flex items-center justify-center gap-2',
                                                        dhImageUrl && dhScript ? 'bg-gradient-brand hover:shadow-lg' : 'bg-neutral-300 cursor-not-allowed')}>
                                                    <Film className="w-4 h-4" />{dhStep === 'uploading' ? '图片上传中…' : '生成数字人视频'}
                                                </button>
                                            )}
                                            {dhStep === 'failed' && <p className="text-sm text-error mt-2">{dhError}</p>}
                                        </div>
                                    </motion.div>
                                )}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </motion.div>
        </div>
    );
}
