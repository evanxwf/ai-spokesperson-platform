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
