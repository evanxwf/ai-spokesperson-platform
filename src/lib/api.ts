export const API_BASE = '/api/v1';

export interface ScriptGenerateRequest {
    industry: string;
    scene?: string;
    style: string;
    product_name: string;
    selling_points: string;
    target_audience?: string;
    promotion?: string;
    price?: string;
    duration?: number;
    version_count?: number;
    tone?: string;
}

export interface ScriptItem {
    version: string;
    title: string;
    hook: string;
    body: string;
    cta: string;
    duration_estimate: string;
    word_count: number;
    keywords_highlight: string[];
}

export interface ScriptGenerateResponse {
    id: string;
    scripts: ScriptItem[];
    titles: string[];
    cover_text: string;
    hashtags: string[];
    cost: number;
    latency_ms: number;
    style: string;
    created_at: string;
}

export async function generateScript(request: ScriptGenerateRequest): Promise<ScriptGenerateResponse> {
    const res = await fetch(`${API_BASE}/scripts/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `API error: ${res.status}`);
    }
    return res.json();
}

export interface ScriptHistoryResult {
    items: ScriptGenerateResponse[];
    total: number;
}

export async function getScriptHistory(page = 1, limit = 5, search = ''): Promise<ScriptHistoryResult> {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search) params.set('search', search);
    const res = await fetch(`${API_BASE}/scripts/history?${params}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `API error: ${res.status}`);
    }
    return res.json();
}

/** Flatten a history item into a display-friendly shape for the VideoCreation script picker */
export interface HistoryDisplayItem {
    id: string;
    title: string;
    content: string;
    style: string;
    createdAt: string;
}

export function flattenHistoryItem(item: ScriptGenerateResponse): HistoryDisplayItem {
    const firstScript = item.scripts?.[0];
    return {
        id: item.id,
        title: firstScript?.title || item.titles?.[0] || '未命名脚本',
        content: firstScript?.body || '',
        style: item.style || '',
        createdAt: item.created_at || '',
    };
}

// ---- Batch types ----

export interface FileParseResult {
    columns: string[];
    preview_rows: Record<string, string>[];
    row_count: number;
    file_name: string;
}

export interface BatchJobCreateRequest {
    name: string;
    source_file: string;
    field_mapping: Record<string, string>;
    default_config: Record<string, unknown>;
    source_data: Record<string, string>[];
}

export interface BatchJobItem {
    id: string;
    name: string;
    status: string;
    user_id: string;
    source_file: string;
    source_data: Record<string, string>[];
    field_mapping: Record<string, string>;
    default_config: Record<string, unknown>;
    total_jobs: number;
    completed_jobs: number;
    failed_jobs: number;
    processing_jobs: number;
    total_cost: number;
    started_at: string | null;
    completed_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface BatchListResult {
    items: BatchJobItem[];
    total: number;
}

// ---- Batch API functions ----

export async function uploadBatchFile(file: File): Promise<FileParseResult> {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`${API_BASE}/batches/upload`, {
        method: 'POST',
        body: form,
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Upload failed: ${res.status}`);
    }
    return res.json();
}

export async function createBatchJob(request: BatchJobCreateRequest): Promise<BatchJobItem> {
    const res = await fetch(`${API_BASE}/batches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Create failed: ${res.status}`);
    }
    return res.json();
}

export async function listBatchJobs(page = 1, limit = 20, status = ''): Promise<BatchListResult> {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (status) params.set('status', status);
    const res = await fetch(`${API_BASE}/batches?${params}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `List failed: ${res.status}`);
    }
    return res.json();
}

export async function getBatchJob(batchId: string): Promise<BatchJobItem> {
    const res = await fetch(`${API_BASE}/batches/${batchId}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Get failed: ${res.status}`);
    }
    return res.json();
}

export async function cancelBatchJob(batchId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/batches/${batchId}/cancel`, { method: 'POST' });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Cancel failed: ${res.status}`);
    }
}

export async function retryBatchJob(batchId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/batches/${batchId}/retry`, { method: 'POST' });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Retry failed: ${res.status}`);
    }
}

// ---- Avatar types ----

export interface AvatarItem {
    id: string;
    name: string;
    provider: string;
    provider_avatar_id: string;
    gender: string;
    style: string;
    age_range: string;
    clothing: string;
    description: string;
    preview_image_url: string;
    preview_video_url: string;
    supported_languages: string[];
    is_active: boolean;
    usage_count: number;
    cost_per_minute: number;
    is_custom: boolean;
    trained_by: string | null;
    training_status: string | null;
}

export async function listAvatars(
    provider?: string,
    gender?: string,
    style?: string,
): Promise<AvatarItem[]> {
    const params = new URLSearchParams();
    if (provider) params.set('provider', provider);
    if (gender) params.set('gender', gender);
    if (style) params.set('style', style);
    const query = params.toString();
    const res = await fetch(`${API_BASE}/avatars${query ? '?' + query : ''}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `List avatars failed: ${res.status}`);
    }
    return res.json();
}

export async function getAvatar(avatarId: string): Promise<AvatarItem> {
    const res = await fetch(`${API_BASE}/avatars/${avatarId}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Get avatar failed: ${res.status}`);
    }
    return res.json();
}

export interface AvatarCreateRequest {
    name: string;
    gender: string;
    style: string;
    preview_image_url: string;
    description?: string;
    clothing?: string;
    age_range?: string;
    provider?: string;
    provider_avatar_id?: string;
    preview_video_url?: string;
    supported_languages?: string[];
    cost_per_minute?: number;
}

export async function createAvatar(request: AvatarCreateRequest): Promise<AvatarItem> {
    const res = await fetch(`${API_BASE}/avatars`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Create avatar failed: ${res.status}`);
    }
    return res.json();
}

export async function deleteAvatar(avatarId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/avatars/${avatarId}`, { method: 'DELETE' });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Delete avatar failed: ${res.status}`);
    }
}

// ---- Asset types ----

export type AssetCategory = 'avatar' | 'background' | 'product' | 'bgm' | 'sticker' | 'cover';
export type AssetType = 'image' | 'video' | 'audio';

export interface AssetItem {
    id: string;
    user_id: string;
    name: string;
    type: AssetType;
    category: AssetCategory;
    mime_type: string;
    size_bytes: number;
    url: string;
    thumbnail_url: string;
    width: number | null;
    height: number | null;
    duration: number | null;
    usage_count: number;
    last_used_at: string | null;
    tags: string[];
    created_at: string;
    updated_at: string;
}

export interface AssetListResult {
    items: AssetItem[];
    total: number;
}

// ---- Asset API functions ----

export async function uploadAsset(file: File, category: AssetCategory, tags: string[] = []): Promise<AssetItem> {
    const form = new FormData();
    form.append('file', file);
    form.append('category', category);
    if (tags.length > 0) form.append('tags', tags.join(','));
    const res = await fetch(`${API_BASE}/assets/upload`, {
        method: 'POST',
        body: form,
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Upload failed: ${res.status}`);
    }
    return res.json();
}

export async function listAssets(
    page = 1,
    limit = 20,
    category?: AssetCategory,
    type?: AssetType,
): Promise<AssetListResult> {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (category) params.set('category', category);
    if (type) params.set('type', type);
    const res = await fetch(`${API_BASE}/assets?${params}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `List failed: ${res.status}`);
    }
    return res.json();
}

export async function getAsset(assetId: string): Promise<AssetItem> {
    const res = await fetch(`${API_BASE}/assets/${assetId}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Get failed: ${res.status}`);
    }
    return res.json();
}

export async function deleteAsset(assetId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/assets/${assetId}`, { method: 'DELETE' });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Delete failed: ${res.status}`);
    }
}

/** Map backend AssetCategory enum to frontend Chinese display label */
export const categoryLabelMap: Record<AssetCategory, string> = {
    avatar: '头像',
    background: '背景',
    product: '商品图',
    bgm: 'BGM',
    sticker: '贴纸',
    cover: '封面',
};

/** All asset categories for filter tabs */
export const assetCategories: AssetCategory[] = ['avatar', 'background', 'product', 'bgm', 'sticker', 'cover'];

/** Format bytes to human-readable size */
export function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// ---- Task types ----

export interface TaskItem {
    id: string;
    name: string;
    type: 'single' | 'batch';
    batch_id: string | null;
    batch_name: string | null;
    status: string;
    progress: number;
    error_message: string | null;
    final_video_url: string | null;
    cover_image_url: string | null;
    audio_url: string | null;
    cost_total: number;
    latency_ms: number | null;
    created_at: string | null;
    completed_at: string | null;
}

export interface TaskListResult {
    items: TaskItem[];
    total: number;
    page: number;
    limit: number;
}

export interface TaskDetail extends TaskItem {
    script_config: Record<string, unknown>;
    script_result: Record<string, unknown> | null;
    tts_config: Record<string, unknown>;
    avatar_config: Record<string, unknown>;
    template_config: Record<string, unknown>;
    avatar_video_url: string | null;
    subtitle_url: string | null;
    retry_count: number;
    updated_at: string | null;
}

// ---- Task API functions ----

export async function listTasks(
    page = 1,
    limit = 20,
    status = '',
    type = '',
    search = '',
): Promise<TaskListResult> {
    const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sort: 'created_at_desc',
    });
    if (status) params.set('status', status);
    if (type) params.set('type', type);
    if (search) params.set('search', search);
    const res = await fetch(`${API_BASE}/tasks?${params}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `List tasks failed: ${res.status}`);
    }
    return res.json();
}

export async function getTask(taskId: string): Promise<TaskDetail> {
    const res = await fetch(`${API_BASE}/tasks/${taskId}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Get task failed: ${res.status}`);
    }
    return res.json();
}

export async function retryTask(taskId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/tasks/${taskId}/retry`, { method: 'POST' });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Retry failed: ${res.status}`);
    }
}

export async function cancelTask(taskId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/tasks/${taskId}/cancel`, { method: 'POST' });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Cancel failed: ${res.status}`);
    }
}

// ---- TTS types ----

export interface TTSVoice {
    id: string;
    name: string;
    provider: string;
    gender: string;
    style: string;
    language: string;
    preview_url: string | null;
}

export interface TTSSynthesizeRequest {
    script_id?: string;
    text?: string;
    voice_id: string;
    provider?: string;
    speed?: number;
    pitch?: number;
    emotion?: string;
    pause_config?: Record<string, unknown>;
}

export interface TTSSynthesizeResponse {
    id: string;
    audio_url: string;
    duration: number;
    waveform_data: number[];
    cost: number;
    latency_ms: number;
}

// ---- TTS API functions ----

export async function getTTSVoices(provider = 'mock', language = 'zh'): Promise<TTSVoice[]> {
    const params = new URLSearchParams({ provider, language });
    const res = await fetch(`${API_BASE}/tts/voices?${params}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `List voices failed: ${res.status}`);
    }
    return res.json();
}

export async function synthesizeTTS(request: TTSSynthesizeRequest): Promise<TTSSynthesizeResponse> {
    const res = await fetch(`${API_BASE}/tts/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Synthesize failed: ${res.status}`);
    }
    return res.json();
}

// ---- Template types ----

export interface TemplateItem {
    id: string;
    name: string;
    category: string;
    thumbnail_url: string;
    duration: number;
    aspect_ratio: string;
    tags: string[];
    is_active: boolean;
}

export interface TemplateCreateRequest {
    name: string;
    category: string;
    thumbnail_url: string;
    duration?: number;
    aspect_ratio?: string;
    tags?: string[];
}

export interface TemplateUpdateRequest {
    name?: string;
    category?: string;
    thumbnail_url?: string;
    duration?: number;
    aspect_ratio?: string;
    tags?: string[];
    is_active?: boolean;
}

// ---- Template API functions ----

export async function listTemplates(category?: string): Promise<TemplateItem[]> {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    const query = params.toString();
    const res = await fetch(`${API_BASE}/templates${query ? '?' + query : ''}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `List templates failed: ${res.status}`);
    }
    return res.json();
}

export async function getTemplate(templateId: string): Promise<TemplateItem> {
    const res = await fetch(`${API_BASE}/templates/${templateId}`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Get template failed: ${res.status}`);
    }
    return res.json();
}

export async function createTemplate(request: TemplateCreateRequest): Promise<TemplateItem> {
    const res = await fetch(`${API_BASE}/templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Create template failed: ${res.status}`);
    }
    return res.json();
}

export async function updateTemplate(templateId: string, request: TemplateUpdateRequest): Promise<TemplateItem> {
    const res = await fetch(`${API_BASE}/templates/${templateId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Update template failed: ${res.status}`);
    }
    return res.json();
}

export async function deleteTemplate(templateId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/templates/${templateId}`, { method: 'DELETE' });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Delete template failed: ${res.status}`);
    }
}

// ---- Video Create (wizard → pipeline) types ----

export interface WizardBackground {
    type: 'image' | 'video' | 'color';
    url?: string;
    color?: string;
}

export interface WizardPauseConfig {
    punctuation: boolean;
    paragraph: boolean;
}

export interface VideoCreateRequest {
    script_content: string;
    script_title: string;
    avatar_id: string;
    avatar_name: string;
    voice_id: string;
    voice_name: string;
    voice_provider: string;
    voice_speed: number;
    voice_pitch: number;
    emotion_style: string;
    pause_config: WizardPauseConfig;
    template_id: string;
    template_name: string;
    template_title: string;
    template_subtitle: string;
    template_primary_color: string;
    background: WizardBackground;
    bgm_url?: string;
    bgm_name?: string;
    sticker_ids: number[];
}

export interface VideoCreateResponse {
    id: string;
    status: string;
    message: string;
}

export interface VideoTaskStatus {
    id: string;
    status: string;
    progress: number;
    audio_url: string | null;
    avatar_video_url: string | null;
    subtitle_url: string | null;
    final_video_url: string | null;
    cover_image_url: string | null;
    error_message: string | null;
    cost_total: number;
    created_at: string | null;
    completed_at: string | null;
}

export async function createVideoTask(request: VideoCreateRequest): Promise<VideoCreateResponse> {
    const res = await fetch(`${API_BASE}/videos/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Create video task failed: ${res.status}`);
    }
    return res.json();
}

export async function getVideoTaskStatus(taskId: string): Promise<VideoTaskStatus> {
    const res = await fetch(`${API_BASE}/videos/${taskId}/status`);
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Get task status failed: ${res.status}`);
    }
    return res.json();
}

// ---- Video Compose types ----

export interface AvatarLayer {
    url: string;
    chroma_key_color?: string;
    width_ratio?: number;
}

export interface TitleLayer {
    text: string;
    font_size?: number;
    color?: string;
    stroke_width?: number;
    stroke_color?: string;
}

export interface BackgroundLayer {
    type: 'image' | 'video' | 'color';
    url?: string;
    color?: string;
}

export interface VideoComposeRequest {
    background: BackgroundLayer;
    avatar_video?: AvatarLayer;
    title?: TitleLayer;
    subtitle_ass?: string;
    product_image_url?: string;
    bgm_url?: string;
    audio_url?: string;
    duration?: number;
    output_id: string;
}

export interface VideoComposeResponse {
    id: string;
    status: string;
    video_url: string | null;
    cover_url: string | null;
    duration: number;
    progress: number;
    cost: number;
}

export async function createVideoJob(request: VideoComposeRequest): Promise<VideoComposeResponse> {
    const res = await fetch(`${API_BASE}/videos/compose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Video compose failed: ${res.status}`);
    }
    return res.json();
}

// ---- Task status helpers ----

const PROCESSING_STATUSES = [
    'queued', 'script_generating', 'tts_synthesizing',
    'avatar_rendering', 'subtitle_generating', 'video_composing', 'retrying',
];

export function normalizeTaskStatus(status: string): 'pending' | 'processing' | 'completed' | 'failed' {
    if (status === 'pending') return 'pending';
    if (status === 'completed') return 'completed';
    if (status === 'failed' || status === 'cancelled') return 'failed';
    if (PROCESSING_STATUSES.includes(status)) return 'processing';
    return 'pending';
}

export const taskStatusLabel: Record<string, string> = {
    pending: '待处理',
    queued: '排队中',
    script_generating: '生成脚本',
    tts_synthesizing: '合成语音',
    avatar_rendering: '渲染数字人',
    subtitle_generating: '生成字幕',
    video_composing: '合成视频',
    completed: '已完成',
    failed: '失败',
    cancelled: '已取消',
    retrying: '重试中',
};

// ---- Dashboard types ----

export interface DashboardStats {
    monthlyVideos: number;
    monthlyTrend: number;
    remainingQuota: number;
    totalQuota: number;
    activeTaskCount: number;
    pendingTaskCount: number;
    avatarCount: number;
    assetCount: number;
    templateCount: number;
}

export interface TrendItem {
    date: string;
    count: number;
}

// ---- Dashboard API functions ----

export async function getDashboardStats(): Promise<DashboardStats> {
    const token = localStorage.getItem('auth_token');
    const res = await fetch(`${API_BASE}/dashboard/stats`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Stats fetch failed: ${res.status}`);
    }
    return res.json();
}

export async function getActivityTrend(days: number = 7): Promise<TrendItem[]> {
    const token = localStorage.getItem('auth_token');
    const res = await fetch(`${API_BASE}/dashboard/trend?days=${days}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Trend fetch failed: ${res.status}`);
    }
    return res.json();
}

// ---- Video Download types ----

export interface VideoDownloadResponse {
    video_url: string;
    cover_url: string;
    title: string;
    duration: number;
    author: string;
    video_id: string;
}

export async function downloadVideo(url: string): Promise<VideoDownloadResponse> {
    const token = localStorage.getItem('auth_token');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120000);
    try {
        const res = await fetch(`${API_BASE}/videos/download-from-link`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ url }),
            signal: controller.signal,
        });
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || `Download failed: ${res.status}`);
        }
        return res.json();
    } finally {
        clearTimeout(timeout);
    }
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
            await new Promise((r) => setTimeout(r, 1500));
            const { mockRewriteResults } = await import('./extractData');
            return { ...mockRewriteResults, id: `rew_mock_${Date.now()}` };
        }
        throw err;
    }
}

// ── 视频 AI 文案解析 ──

export interface AnalyzeLinkResponse {
    video_id: string;
    analysis_id: string;
    status: string;
}

export interface AnalysisTranscript {
    text: string;
    segments: { begin_ms: number; end_ms: number; text: string }[];
}

export interface ParsedScript {
    title?: string;
    hook?: string;
    body?: string;
    cta?: string;
    selling_points?: string[];
    visual_points?: string[];
}

export interface VideoAnalysisResult {
    status: 'pending' | 'processing' | 'completed' | 'failed';
    transcript?: AnalysisTranscript | null;
    visual_summary?: { frames: { url: string }[]; summary: string } | null;
    parsed_script?: ParsedScript | null;
    error_message?: string | null;
}

/** 发起视频 AI 文案解析（内部会先确保视频已下载，命中缓存则秒回）。 */
export async function analyzeFromLink(url: string): Promise<AnalyzeLinkResponse> {
    const token = localStorage.getItem('auth_token');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120000);
    try {
        const res = await fetch(`${API_BASE}/videos/analyze-from-link`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ url }),
            signal: controller.signal,
        });
        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || `解析发起失败: ${res.status}`);
        }
        return res.json();
    } finally {
        clearTimeout(timeout);
    }
}

/** 获取某视频的解析结果（前端轮询调用）。 */
export async function getVideoAnalysis(videoId: string): Promise<VideoAnalysisResult> {
    const token = localStorage.getItem('auth_token');
    const res = await fetch(`${API_BASE}/videos/analysis/${videoId}`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `获取解析结果失败: ${res.status}`);
    }
    return res.json();
}

// ── 数字人视频 ──
export interface DigitalHumanResult {
    status: 'pending' | 'processing' | 'completed' | 'failed';
    video_url?: string | null;
    audio_url?: string | null;
    error_message?: string | null;
}

export async function uploadDigitalHumanImage(file: File): Promise<{ image_url: string }> {
    const token = localStorage.getItem('auth_token');
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`${API_BASE}/digital-human/upload-image`, {
        method: 'POST',
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: form,
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.detail || '图片上传失败'); }
    return res.json();
}

export async function createDigitalHuman(body: {
    image_url: string; script_text: string; voice_id: string; source_video_id?: string;
}): Promise<{ job_id: string; status: string }> {
    const token = localStorage.getItem('auth_token');
    const res = await fetch(`${API_BASE}/digital-human/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.detail || '创建失败'); }
    return res.json();
}

export async function getDigitalHuman(jobId: string): Promise<DigitalHumanResult> {
    const token = localStorage.getItem('auth_token');
    const res = await fetch(`${API_BASE}/digital-human/${jobId}`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.detail || '查询失败'); }
    return res.json();
}

export const COSYVOICE_VOICES = [
    { id: 'longxiaochun', name: '龙小淳（女）' },
    { id: 'longxiaoxia', name: '龙小夏（女）' },
    { id: 'longwan', name: '龙婉（女）' },
    { id: 'longcheng', name: '龙橙（男）' },
    { id: 'longhua', name: '龙华（男）' },
];
