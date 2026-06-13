import { useState, useCallback } from 'react';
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
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isValidDouyinUrl } from '@/lib/extractData';
import type { VideoDownloadInfo } from '@/lib/extractData';
import { downloadVideo } from '@/lib/api';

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
        setVideoInfo(null);
        setErrorMessage(null);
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
                                            {videoInfo.duration ? `${Math.floor(videoInfo.duration)}秒` : '未知'}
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

                                {/* Placeholder: AI parsing coming soon */}
                                <div className="border border-dashed border-neutral-300 rounded-xl p-5 bg-neutral-50/50 text-center">
                                    <p className="text-sm text-neutral-500">
                                        AI 文案解析即将上线，届时可对视频内容进行智能改写
                                    </p>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </motion.div>
        </div>
    );
}
