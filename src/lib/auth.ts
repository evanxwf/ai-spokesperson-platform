import { API_BASE } from './api';

export interface User {
    id: string;
    phone: string;
    nickname: string | null;
    points_balance: number;
    role: string;
    created_at: string;
}

interface AuthResponse {
    token: string;
    user: User;
}

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

export function getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
}

export function getUser(): User | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
        return JSON.parse(raw) as User;
    } catch {
        return null;
    }
}

export function isLoggedIn(): boolean {
    return getToken() !== null;
}

export function isAdmin(): boolean {
    const user = getUser();
    return user?.role === 'admin';
}

function saveAuth(data: AuthResponse) {
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
}

export function clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}

export async function login(phone: string, password: string): Promise<AuthResponse> {
    const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password }),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || '登录失败');
    }
    const data = await res.json() as AuthResponse;
    saveAuth(data);
    return data;
}

export async function register(
    phone: string, password: string, nickname?: string
): Promise<AuthResponse> {
    const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password, nickname }),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || '注册失败');
    }
    const data = await res.json() as AuthResponse;
    saveAuth(data);
    return data;
}

export async function adminLogin(secretToken: string): Promise<AuthResponse> {
    const res = await fetch(
        `${API_BASE}/auth/admin-login?token=${encodeURIComponent(secretToken)}`
    );
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || '管理员登录失败');
    }
    const data = await res.json() as AuthResponse;
    saveAuth(data);
    return data;
}

export async function apiGet<T>(path: string): Promise<T> {
    const token = getToken();
    const res = await fetch(`${API_BASE}${path}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
        if (res.status === 401) {
            clearAuth();
            throw new Error('登录已过期，请重新登录');
        }
        const err = await res.json();
        throw new Error(err.detail || `请求失败: ${res.status}`);
    }
    return res.json();
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
    const token = getToken();
    const res = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
    });
    if (!res.ok) {
        if (res.status === 401) {
            clearAuth();
            throw new Error('登录已过期，请重新登录');
        }
        const err = await res.json();
        throw new Error(err.detail || `请求失败: ${res.status}`);
    }
    return res.json();
}

export function logout() {
    clearAuth();
    window.location.hash = '#/login';
    window.location.reload();
}
