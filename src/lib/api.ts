const API_BASE = 'http://localhost:8000/api/v1';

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
