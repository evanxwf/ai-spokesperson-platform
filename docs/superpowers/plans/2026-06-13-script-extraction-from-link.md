# 文案提取与改写 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "链接提取" tab to ScriptStudio where users paste a Douyin link to extract voiceover text, subtitles, title, and hashtags via third-party API, then rewrite the text through 4 LLM-powered modes.

**Architecture:** Frontend: new `LinkExtractTab` component with 3-step wizard (URL input → extracted results → rewrite controls) integrated into ScriptStudio via tab switching. Backend: `jzl_provider` wraps 极致了数据 API, `extract_service` orchestrates extraction, `rewrite_service` reuses existing `ScriptPromptBuilder` for LLM rewriting. Two new API endpoints: `POST /scripts/extract` and `POST /scripts/rewrite`.

**Tech Stack:** React 19 + TypeScript + Tailwind CSS + Framer Motion (frontend), FastAPI + Python + Pydantic (backend), 极致了数据 API + DeepSeek LLM (external)

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/lib/extractData.ts` | Create | Types + mock data for extraction & rewrite |
| `src/lib/api.ts` | Modify (append) | `extractScript()`, `rewriteScript()` API functions |
| `src/components/LinkExtractTab.tsx` | Create | Full 3-step UI: input, results display, rewrite |
| `src/pages/ScriptStudio.tsx` | Modify (minimal) | Add tab bar, conditionally render LinkExtractTab |
| `backend/app/providers/content/__init__.py` | Create | Provider package init |
| `backend/app/providers/content/jzl.py` | Create | 极致了数据 API wrapper |
| `backend/app/services/extract_service.py` | Create | Extraction orchestration |
| `backend/app/services/rewrite_service.py` | Create | LLM rewrite orchestration |
| `backend/app/api/scripts.py` | Modify (append) | Two new endpoints |

---

### Task 1: Type definitions and mock data

**Files:**
- Create: `src/lib/extractData.ts`

- [ ] **Step 1: Create the file with types, mock data, and rewrite mode definitions**

```typescript
// Types for link extraction feature

export interface ExtractedContent {
    id: string;
    source_url: string;
    source_platform: string;
    video_info: {
        title: string;
        description: string;
        hashtags: string[];
        duration: number;
        cover_url: string;
    };
    voiceover_text: string;
    subtitle_text: string;
    extracted_at: string;
}

export type RewriteMode = 'style_switch' | 'dedup' | 'expand' | 'extract_sell';

export interface RewriteModeOption {
    mode: RewriteMode;
    label: string;
    description: string;
    requiresStyle: boolean;
}

export const rewriteModeOptions: RewriteModeOption[] = [
    { mode: 'style_switch', label: '换风格重写', description: '保留核心信息，切换语调结构', requiresStyle: true },
    { mode: 'dedup', label: '去重改写', description: '保留原意，变换表达方式', requiresStyle: false },
    { mode: 'expand', label: '自由扩写', description: '提取核心主题，自由创作新脚本', requiresStyle: false },
    { mode: 'extract_sell', label: '提取卖点', description: '结构化提取卖点后生成脚本', requiresStyle: true },
];

export interface RewriteRequest {
    source_text: string;
    mode: RewriteMode;
    target_style?: string;
    industry?: string;
    version_count?: number;
}

export interface RewriteResult {
    id: string;
    scripts: RewriteScript[];
    titles: string[];
    cover_text: string;
    hashtags: string[];
    cost: number;
    latency_ms: number;
}

export interface RewriteScript {
    version: string;
    title: string;
    hook: string;
    body: string;
    cta: string;
    word_count: number;
    keywords_highlight: string[];
}

// Mock extracted content for development / demo
export const mockExtractedContent: ExtractedContent = {
    id: 'ext_mock_001',
    source_url: 'https://v.douyin.com/example123/',
    source_platform: 'douyin',
    video_info: {
        title: '夏季连衣裙测评 | 这件真的绝了',
        description: '姐妹们，今天来测评这款夏季新款连衣裙，遮肉显瘦，百搭不挑人',
        hashtags: ['#连衣裙', '#夏季穿搭', '#显瘦穿搭', '#百搭裙子', '#OOTD'],
        duration: 32.5,
        cover_url: 'https://example.com/cover.jpg',
    },
    voiceover_text: '姐妹们，今天给大家安利一款夏季必备连衣裙。这件真的是我今年买到的最满意的一件，上身效果绝了。它是那种很轻盈的雪纺面料，夏天穿完全不会闷热，而且版型特别显瘦，小肚腩完全看不出来。颜色也很百搭，配白鞋、凉鞋、甚至拖鞋都好看。关键是价格也不贵，才一百多块钱。喜欢的姐妹直接点下方链接购买。',
    subtitle_text: '夏季连衣裙测评 | 遮肉显瘦 | 百搭不挑人 | 限时特惠',
    extracted_at: '2026-06-13T10:30:00Z',
};

// Mock rewrite results
export const mockRewriteResults: RewriteResult = {
    id: 'rew_mock_001',
    scripts: [
        {
            version: 'A',
            title: '这条连衣裙太适合夏天了',
            hook: '姐妹们，这条裙子必须让你们知道',
            body: '最近发现了一条巨好看的连衣裙，真的忍不住要分享给你们。雪纺面料轻薄透气，夏天穿超级舒服。版型设计特别适合亚洲女生，该遮的地方都遮住了，显瘦效果拉满。最重要是价格实惠，一百多就能拿下这种品质的裙子。不管是上班通勤还是周末约会都能穿，实用性超高。点击下方链接，现在还有限时优惠哦。',
            cta: '点击下方链接立即购买',
            word_count: 128,
            keywords_highlight: ['雪纺面料', '显瘦效果', '限时优惠'],
        },
        {
            version: 'B',
            title: '夏季必入手的显瘦连衣裙',
            hook: '被问了800遍的连衣裙链接来了',
            body: '这件连衣裙已经被身边姐妹问了无数次链接了。面料是高级雪纺，穿在身上特别飘逸有质感。设计上很用心，腰线位置刚好，视觉上拉长比例。遮手臂、遮小腹，完全不挑身材。日常逛街、约会拍照都很上镜，搭配一双小白鞋就能出门。现在正好赶上活动优惠，比我买的时候还便宜，赶紧冲吧。',
            cta: '抓紧优惠时间，点击下单',
            word_count: 135,
            keywords_highlight: ['高级雪纺', '拉长比例', '不挑身材'],
        },
        {
            version: 'C',
            title: '一百多买到专柜品质连衣裙',
            hook: '这条裙子让我被夸了一整天',
            body: '穿上这条裙子的第一天就收到了好多同事的夸赞。它的面料真的不输大牌，垂坠感和透气性都非常好。小圆领设计优雅大方，长度刚好到小腿最细的位置，显高又显瘦。浅色系三色可选，都很有夏天的清新感。现在活动期间只要一百多，去年我在商场看到类似款要卖三四百。性价比绝了，姐妹们闭眼入。',
            cta: '点击链接查看详情',
            word_count: 142,
            keywords_highlight: ['不输大牌', '显高显瘦', '三色可选'],
        },
    ],
    titles: [
        '这条连衣裙太适合夏天了🔥',
        '一百多买到专柜品质连衣裙',
        '夏季必入手的显瘦神裙',
    ],
    cover_text: '夏季连衣裙\n显瘦遮肉',
    hashtags: ['#连衣裙推荐', '#夏季穿搭', '#显瘦裙子', '#百元好物', '#夏日OOTD'],
    cost: 0.012,
    latency_ms: 3200,
};

// Link validation
const DOUYIN_LINK_PATTERNS = [
    /v\.douyin\.com\/[A-Za-z0-9_-]+\/?/,
    /douyin\.com\/video\/\d+/,
    /douyin\.com\/user\/[A-Za-z0-9_-]+/,
];

export function isValidDouyinUrl(url: string): boolean {
    return DOUYIN_LINK_PATTERNS.some((p) => p.test(url));
}

// Style options for rewrite (reuse from scriptData)
export const rewriteStyles = [
    { id: 'grass', name: '种草型', label: '种草型' },
    { id: 'acquire', name: '获客型', label: '获客型' },
    { id: 'convert', name: '成交型', label: '成交型' },
    { id: 'knowledge', name: '知识型', label: '知识型' },
    { id: 'franchise', name: '招商型', label: '招商型' },
];
```

- [ ] **Step 2: Verify build passes**

Run: `npm run build`
Expected: TypeScript compiles without errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/extractData.ts
git commit -m "feat: add types and mock data for link extraction and rewrite"
```

---

### Task 2: API client functions

**Files:**
- Modify: `src/lib/api.ts` — append to end of file

- [ ] **Step 1: Add extract and rewrite API types and functions**

Append to `src/lib/api.ts`:

```typescript
// ---- Extract types ----

export interface ExtractRequest {
    url: string;
}

export interface ExtractResponse {
    id: string;
    source_url: string;
    source_platform: string;
    video_info: {
        title: string;
        description: string;
        hashtags: string[];
        duration: number;
        cover_url: string;
    };
    voiceover_text: string;
    subtitle_text: string;
    extracted_at: string;
}

export async function extractScript(url: string): Promise<ExtractResponse> {
    const res = await fetch(`${API_BASE}/scripts/extract`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Extract failed: ${res.status}`);
    }
    return res.json();
}

// ---- Rewrite types ----

export type RewriteMode = 'style_switch' | 'dedup' | 'expand' | 'extract_sell';

export interface RewriteRequest {
    source_text: string;
    mode: RewriteMode;
    target_style?: string;
    industry?: string;
    version_count?: number;
}

export interface RewriteScriptItem {
    version: string;
    title: string;
    hook: string;
    body: string;
    cta: string;
    word_count: number;
    keywords_highlight: string[];
}

export interface RewriteResponse {
    id: string;
    scripts: RewriteScriptItem[];
    titles: string[];
    cover_text: string;
    hashtags: string[];
    cost: number;
    latency_ms: number;
}

export async function rewriteScript(request: RewriteRequest): Promise<RewriteResponse> {
    const res = await fetch(`${API_BASE}/scripts/rewrite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Rewrite failed: ${res.status}`);
    }
    return res.json();
}
```

- [ ] **Step 2: Verify build passes**

Run: `npm run build`
Expected: TypeScript compiles without errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/api.ts
git commit -m "feat: add extractScript and rewriteScript API client functions"
```

---

### Task 3: LinkExtractTab component (Part 1 — state & helper)

**Files:**
- Create: `src/components/LinkExtractTab.tsx`

- [ ] **Step 1: Create the component shell with state and imports**

```typescript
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
import { isValidDouyinUrl, mockExtractedContent, mockRewriteResults, rewriteModeOptions, rewriteStyles } from '@/lib/extractData';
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

    return null; // Placeholder — render logic in Step 2
}
```

- [ ] **Step 2: Verify build compiles (component exists but renders null)**

Run: `npm run build`
Expected: TypeScript compiles successfully (component returns null, no errors).

- [ ] **Step 3: Commit**

```bash
git add src/components/LinkExtractTab.tsx
git commit -m "feat: scaffold LinkExtractTab component shell with state and handlers"
```

---

### Task 4: LinkExtractTab render logic

**Files:**
- Modify: `src/components/LinkExtractTab.tsx` — replace return null with full render

- [ ] **Step 1: Replace the `return null` with full JSX render**

Replace `return null; // Placeholder — render logic in Step 2` at the end of `LinkExtractTab.tsx` with:

```typescript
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
                                            <option key={s.id} value={s.name}>{s.label}</option>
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
```

- [ ] **Step 2: Verify build passes**

Run: `npm run build`
Expected: TypeScript compiles without errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/LinkExtractTab.tsx
git commit -m "feat: implement LinkExtractTab full render with 3-step extraction flow"
```

---

### Task 5: Integrate into ScriptStudio

**Files:**
- Modify: `src/pages/ScriptStudio.tsx` — add tab bar and conditional rendering

- [ ] **Step 1: Add import for LinkExtractTab**

At the top of `ScriptStudio.tsx`, add import after other imports (after line 46):
```typescript
import LinkExtractTab from '@/components/LinkExtractTab'
```

- [ ] **Step 2: Add tab state and tab bar UI**

Add state after the existing state declarations (after line 112, before `/* ── scroll to top on mount ── */`):
```typescript
  const [activeTab, setActiveTab] = useState<'generate' | 'extract'>('generate')
```

Replace the page title section (lines 282-301 — the h1/p area) with a tabbed header. Replace:
```typescript
        <div>
          <h1 className="text-[40px] font-bold text-neutral-900 leading-tight tracking-tight">
            AI脚本工作室
          </h1>
          <p className="text-base text-neutral-500 mt-1">
            输入商品或门店信息，AI自动生成多版本口播脚本
          </p>
        </div>
```

With:
```typescript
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
```

- [ ] **Step 3: Conditionally render the active tab content**

Replace the entire two-panel layout div (lines 304-869, from `<div className="flex flex-col lg:flex-row gap-6">` to its closing `</div>` before `{/* ═══════════ TEMPLATE LIBRARY ═══════════ */}`) with:

```typescript
      {activeTab === 'generate' ? (
        /* ─── AI 脚本生成 (existing) ─── */
        <div className="flex flex-col lg:flex-row gap-6">
          {/* existing input panel */}
          <motion.div
            className="w-full lg:w-[40%] flex-shrink-0"
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            custom={0.1}
          >
```

Then, keep the entire existing INPUT PANEL (lines 306-542) and PREVIEW PANEL (lines 544-869) exactly as-is, just wrapped in the conditional. Close with:
```typescript
        </div>
      ) : (
        /* ─── 链接提取 (new) ─── */
        <LinkExtractTab />
      )}
```

- [ ] **Step 4: Hide template library when on extract tab**

Wrap the template library section (lines 872-940) with a conditional to only show on the generate tab:
```typescript
      {activeTab === 'generate' && (
        /* existing template library JSX */
      )}
```

- [ ] **Step 5: Verify build passes**

Run: `npm run build`
Expected: TypeScript compiles without errors.

- [ ] **Step 6: Commit**

```bash
git add src/pages/ScriptStudio.tsx
git commit -m "feat: add tab switching between AI generation and link extraction in ScriptStudio"
```

---

### Task 6: Backend — JZL content provider

**Files:**
- Create: `backend/app/providers/content/__init__.py`
- Create: `backend/app/providers/content/jzl.py`

- [ ] **Step 1: Create package init**

`backend/app/providers/content/__init__.py`:
```python
from .jzl import JZLProvider
```

- [ ] **Step 2: Create JZL provider**

`backend/app/providers/content/jzl.py`:
```python
import httpx
from typing import Optional
from pydantic import BaseModel
from app.config import settings


class ExtractedContent(BaseModel):
    id: str
    source_url: str
    source_platform: str = "douyin"
    video_info: dict
    voiceover_text: str = ""
    subtitle_text: str = ""
    extracted_at: str


class JZLProvider:
    """极致了数据 API 封装"""

    def __init__(self):
        self.base_url = getattr(settings, "JZL_API_BASE_URL", "https://api.jzl.com")
        self.api_key = getattr(settings, "JZL_API_KEY", "")

    async def extract(self, url: str) -> ExtractedContent:
        """调用极致了 API 提取短视频文案"""
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                f"{self.base_url}/v1/video/extract",
                json={"url": url},
                headers={"Authorization": f"Bearer {self.api_key}"},
            )

            if resp.status_code == 404:
                raise ValueError("视频不存在或已删除")
            if resp.status_code != 200:
                raise RuntimeError(f"极致了 API 返回错误: {resp.status_code}")

            raw = resp.json()
            return self._parse_response(raw, url)

    def _parse_response(self, raw: dict, source_url: str) -> ExtractedContent:
        """字段映射 + 缺失容错"""
        data = raw.get("data", raw)
        video = data.get("video_info", {})

        return ExtractedContent(
            id=data.get("video_id", ""),
            source_url=source_url,
            source_platform="douyin",
            video_info={
                "title": video.get("title", ""),
                "description": video.get("description", ""),
                "hashtags": self._normalize_tags(video.get("hashtags", [])),
                "duration": video.get("duration", 0),
                "cover_url": video.get("cover_url", ""),
            },
            voiceover_text=data.get("voiceover_text", ""),
            subtitle_text=data.get("subtitle_text", ""),
            extracted_at=data.get("extracted_at", ""),
        )

    @staticmethod
    def _normalize_tags(tags: list) -> list:
        """统一话题标签格式：确保每个标签有 # 前缀"""
        result = []
        for tag in tags:
            tag = tag.strip()
            if tag and not tag.startswith("#"):
                tag = f"#{tag}"
            result.append(tag)
        return result
```

- [ ] **Step 3: Commit**

```bash
git add backend/app/providers/content/__init__.py backend/app/providers/content/jzl.py
git commit -m "feat: add JZL content provider for 极致了数据 API integration"
```

---

### Task 7: Backend — Extract and Rewrite services

**Files:**
- Create: `backend/app/services/extract_service.py`
- Create: `backend/app/services/rewrite_service.py`

- [ ] **Step 1: Create extract service**

`backend/app/services/extract_service.py`:
```python
from app.providers.content.jzl import JZLProvider, ExtractedContent

jzl = JZLProvider()


async def extract_from_link(url: str) -> ExtractedContent:
    """从抖音链接提取文案"""
    return await jzl.extract(url)
```

- [ ] **Step 2: Create rewrite service**

`backend/app/services/rewrite_service.py`:
```python
import time
import json
from app.services.script_service import ScriptService
from app.providers.llm.base import LLMProvider


class RewriteService:
    """文案改写服务 — 复用现有 ScriptService 架构"""

    MODE_PROMPTS = {
        "style_switch": (
            "你是一位短视频文案优化专家。请将以下原始口播文案改写为目标风格的版本。\n\n"
            "【原始文案】\n{source_text}\n\n"
            "【目标风格】{target_style}\n"
            "【要求】\n"
            "1. 保留原始文案的核心信息和卖点\n"
            "2. 套用目标风格的语调、结构和句式\n"
            "3. 语言口语化、接地气，适合口播\n"
            "4. 必须包含 Hook 开头和 CTA 结尾\n"
            "5. 控制 80-200 字，朗读时长 30-60 秒\n"
        ),
        "dedup": (
            "你是一位短视频文案优化专家。请对以下原始文案进行去重改写。\n\n"
            "【原始文案】\n{source_text}\n\n"
            "【要求】\n"
            "1. 保留核心信息和卖点不变\n"
            "2. 换用不同的表达方式、句式和关键词\n"
            "3. 调整叙事顺序，但不改变信息完整性\n"
            "4. 语言口语化、接地气，适合口播\n"
            "5. 控制 80-200 字，朗读时长 30-60 秒\n"
        ),
        "expand": (
            "你是一位短视频文案策划专家。请基于以下原始文案的核心主题自由扩写全新脚本。\n\n"
            "【原始文案（参考）】\n{source_text}\n\n"
            "【要求】\n"
            "1. 提取核心主题和卖点，自由发挥创作\n"
            "2. 可以扩展场景、增加细节、丰富表达\n"
            "3. 语言口语化、接地气，适合口播\n"
            "4. 必须包含 Hook 开头和 CTA 结尾\n"
            "5. 控制 80-200 字，朗读时长 30-60 秒\n"
        ),
        "extract_sell": (
            "你是一位短视频文案策划专家。请先提取原始文案的核心卖点，再生成全新脚本。\n\n"
            "【原始文案】\n{source_text}\n\n"
            "【目标风格】{target_style}\n"
            "【要求】\n"
            "1. 首先提取并列出 3-5 个核心卖点\n"
            "2. 基于卖点，按目标风格创作全新口播脚本\n"
            "3. 语言口语化、接地气，适合口播\n"
            "4. 必须包含 Hook 开头和 CTA 结尾\n"
            "5. 控制 80-200 字，朗读时长 30-60 秒\n"
        ),
    }

    def __init__(self):
        self.script_service = ScriptService()

    async def rewrite(
        self,
        source_text: str,
        mode: str,
        target_style: str | None = None,
        industry: str | None = None,
        version_count: int = 3,
    ) -> dict:
        """执行文案改写"""
        if mode not in self.MODE_PROMPTS:
            raise ValueError(f"不支持的改写模式: {mode}")

        prompt_template = self.MODE_PROMPTS[mode]
        prompt = prompt_template.format(
            source_text=source_text,
            target_style=target_style or "",
        )

        start_time = time.time()
        response = await self.script_service.client.chat.completions.create(
            model="deepseek-chat",
            messages=[
                {"role": "system", "content": "你是一位资深短视频文案策划专家。输出必须严格遵循 JSON 格式。"},
                {"role": "user", "content": prompt + f"\n\n【输出格式】严格 JSON，包含 {version_count} 个版本：\n"
                         + self.script_service.prompt_builder._output_format(version_count)},
            ],
            temperature=0.8,
            max_tokens=2048,
            response_format={"type": "json_object"},
        )
        latency_ms = int((time.time() - start_time) * 1000)

        result = json.loads(response.choices[0].message.content)
        cost = {
            "input_tokens": response.usage.prompt_tokens,
            "output_tokens": response.usage.completion_tokens,
            "cost_cny": response.usage.prompt_tokens * 0.000001 + response.usage.completion_tokens * 0.000002,
        }

        return {
            **result,
            "cost": cost["cost_cny"],
            "latency_ms": latency_ms,
        }


rewrite_service = RewriteService()
```

- [ ] **Step 3: Commit**

```bash
git add backend/app/services/extract_service.py backend/app/services/rewrite_service.py
git commit -m "feat: add extract and rewrite backend services"
```

---

### Task 8: Backend — API endpoints

**Files:**
- Modify: `backend/app/api/scripts.py` — append new endpoints

- [ ] **Step 1: Add extract and rewrite routes**

Append to `backend/app/api/scripts.py`:

```python
from pydantic import BaseModel
from app.services.extract_service import extract_from_link
from app.services.rewrite_service import rewrite_service


class ExtractRequest(BaseModel):
    url: str


class RewriteRequest(BaseModel):
    source_text: str
    mode: str  # style_switch | dedup | expand | extract_sell
    target_style: str | None = None
    industry: str | None = None
    version_count: int = 3


@router.post("/scripts/extract")
async def extract_script(req: ExtractRequest):
    """从抖音链接提取文案"""
    import re
    if not re.search(r"(v\.douyin\.com|douyin\.com/video/)", req.url):
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="链接格式不正确，请粘贴抖音分享链接")

    try:
        result = await extract_from_link(req.url)
        return result
    except ValueError as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=502, detail=f"第三方服务暂时不可用: {str(e)}")


@router.post("/scripts/rewrite")
async def rewrite_script(req: RewriteRequest):
    """改写提取的文案"""
    try:
        result = await rewrite_service.rewrite(
            source_text=req.source_text,
            mode=req.mode,
            target_style=req.target_style,
            industry=req.industry,
            version_count=req.version_count,
        )
        import uuid
        result["id"] = f"rew_{uuid.uuid4().hex[:8]}"
        return result
    except ValueError as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        from fastapi import HTTPException
        raise HTTPException(status_code=500, detail=f"改写失败: {str(e)}")
```

- [ ] **Step 2: Verify backend import chain**

Run: `cd backend && python -c "from app.services.extract_service import extract_from_link; from app.services.rewrite_service import rewrite_service; print('OK')"`
Expected: "OK"

- [ ] **Step 3: Commit**

```bash
git add backend/app/api/scripts.py
git commit -m "feat: add /scripts/extract and /scripts/rewrite API endpoints"
```

---

### Task 9: Wire frontend mock fallback

**Files:**
- Modify: `src/lib/api.ts` — add mock fallback in extractScript and rewriteScript

- [ ] **Step 1: Add try-catch with mock fallback**

Update `extractScript` function (added in Task 2) to fall back to mock data on network failure:

```typescript
import { mockExtractedContent, mockRewriteResults } from './extractData';

export async function extractScript(url: string): Promise<ExtractResponse> {
    try {
        const res = await fetch(`${API_BASE}/scripts/extract`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url }),
        });
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || `Extract failed: ${res.status}`);
        }
        return res.json();
    } catch (err) {
        // Fallback to mock data when backend is unavailable
        if (err instanceof TypeError && err.message === 'Failed to fetch') {
            await new Promise((r) => setTimeout(r, 2000)); // simulate network delay
            return { ...mockExtractedContent };
        }
        throw err;
    }
}

export async function rewriteScript(request: RewriteRequest): Promise<RewriteResponse> {
    try {
        const res = await fetch(`${API_BASE}/scripts/rewrite`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(request),
        });
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || `Rewrite failed: ${res.status}`);
        }
        return res.json();
    } catch (err) {
        // Fallback to mock data when backend is unavailable
        if (err instanceof TypeError && err.message === 'Failed to fetch') {
            await new Promise((r) => setTimeout(r, 1500)); // simulate network delay
            return { ...mockRewriteResults, id: `rew_mock_${Date.now()}` };
        }
        throw err;
    }
}
```

- [ ] **Step 2: Verify build passes**

Run: `npm run build`
Expected: TypeScript compiles without errors.

- [ ] **Step 3: Start dev server and test**

Run: `npm run dev`
Then navigate to `http://localhost:3000/#/script-studio`, click "链接提取" tab, paste `https://v.douyin.com/test123/`, click "提取文案"
Expected: After 2 second delay, mock extracted content appears. Click "开始改写" → mock rewrite results appear.

- [ ] **Step 4: Commit**

```bash
git add src/lib/api.ts
git commit -m "feat: add mock fallback for extract and rewrite API calls"
```

---

### Task 10: End-to-end verification

- [ ] **Step 1: Run full build**

```bash
npm run build
```
Expected: Zero TypeScript errors, successful Vite production build.

- [ ] **Step 2: Run lint**

```bash
npm run lint
```
Expected: No new lint errors (only pre-existing warnings if any).

- [ ] **Step 3: Manual smoke test checklist**

Navigate to `http://localhost:3000/#/script-studio`:
- [ ] "AI 脚本生成" tab shows existing UI (unchanged)
- [ ] Click "链接提取" tab → shows link input form
- [ ] Paste invalid URL → shows validation error
- [ ] Paste `https://v.douyin.com/test123/` → click "提取文案" → loading state → extracted results
- [ ] 4 rewrite mode buttons visible, select different modes
- [ ] Style dropdown appears/disappears based on mode selection
- [ ] Click "开始改写" → loading → version tabs A/B/C appear
- [ ] Click through versions → content changes
- [ ] Click "复制文案" → toast confirmation
- [ ] Click "制作视频" → toast about navigation
- [ ] Click "重新提取新链接" → form resets
- [ ] Switch back to "AI 脚本生成" tab → original form intact

- [ ] **Step 4: Commit any final fixes**

```bash
git add -A
git commit -m "chore: final verification fixes for link extraction feature"
```
