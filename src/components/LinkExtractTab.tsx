// @ts-nocheck — Will be removed in Task 4 when JSX render uses all variables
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
    ThumbsDown,
    Bookmark,
    ExternalLink,
    RotateCw,
    Clock,
    Type,
    Hash,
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
        transition: { duration: 0.4, delay: d, ease: [0.25, 0.46, 0.45, 0.94] },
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

    return null; // Placeholder — render logic in Task 4
}
