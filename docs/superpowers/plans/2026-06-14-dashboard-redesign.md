# Dashboard 工作台重设计 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 精简 Dashboard 为 5 个有真实数据支撑的区块，新增 2 个后端统计 API，删除所有静态 mock 内容。

**Architecture:** 后端新增 dashboard_service.py（统计查询）和 dashboard API router（2 个认证端点），前端重写 Dashboard.tsx 布局和数据获取，删除 mock 数据。

**Tech Stack:** FastAPI + SQLAlchemy async + Recharts + React 19 + TypeScript

---

### Task 1: Create backend dashboard service

**Files:**
- Create: `backend/app/services/dashboard_service.py`

- [ ] **Step 1: Write the dashboard service**

```python
"""
Dashboard statistics service.
Provides real-time stats and trend data for the authenticated user.
"""

import logging
from datetime import datetime, timedelta, timezone
from typing import List

from sqlalchemy import select, func, cast, Date
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.db_models import VideoJob as VideoJobORM
from app.models.db_models import Asset as AssetORM
from app.models.db_models import Avatar as AvatarORM
from app.models.db_models import VTemplate as TemplateORM

logger = logging.getLogger("ai-spokesperson")

_PROCESSING_STATUSES = {
    "queued", "script_generating", "tts_synthesizing",
    "avatar_rendering", "subtitle_generating", "video_composing", "retrying",
}


async def get_stats(db: AsyncSession, user_id: str) -> dict:
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    last_month_start = (month_start - timedelta(days=1)).replace(day=1)
    last_month_end = month_start - timedelta(seconds=1)

    # Monthly completed videos
    monthly_result = await db.execute(
        select(func.count()).select_from(VideoJobORM).where(
            VideoJobORM.user_id == user_id,
            VideoJobORM.status == "completed",
            VideoJobORM.completed_at >= month_start,
        )
    )
    monthly_videos = monthly_result.scalar() or 0

    # Last month completed videos (for trend)
    last_month_result = await db.execute(
        select(func.count()).select_from(VideoJobORM).where(
            VideoJobORM.user_id == user_id,
            VideoJobORM.status == "completed",
            VideoJobORM.completed_at >= last_month_start,
            VideoJobORM.completed_at <= last_month_end,
        )
    )
    last_month_videos = last_month_result.scalar() or 0

    if last_month_videos > 0:
        monthly_trend = round((monthly_videos - last_month_videos) / last_month_videos * 100)
    else:
        monthly_trend = 100 if monthly_videos > 0 else 0

    # Active tasks (processing statuses)
    active_result = await db.execute(
        select(func.count()).select_from(VideoJobORM).where(
            VideoJobORM.user_id == user_id,
            VideoJobORM.status.in_(_PROCESSING_STATUSES),
        )
    )
    active_task_count = active_result.scalar() or 0

    # Pending tasks
    pending_result = await db.execute(
        select(func.count()).select_from(VideoJobORM).where(
            VideoJobORM.user_id == user_id,
            VideoJobORM.status == "pending",
        )
    )
    pending_task_count = pending_result.scalar() or 0

    # Avatar count (shared catalog)
    avatar_result = await db.execute(
        select(func.count()).select_from(AvatarORM).where(AvatarORM.is_active == True)
    )
    avatar_count = avatar_result.scalar() or 0

    # Asset count (user-specific)
    asset_result = await db.execute(
        select(func.count()).select_from(AssetORM).where(AssetORM.user_id == user_id)
    )
    asset_count = asset_result.scalar() or 0

    # Template count (shared)
    template_result = await db.execute(
        select(func.count()).select_from(TemplateORM).where(TemplateORM.is_active == True)
    )
    template_count = template_result.scalar() or 0

    return {
        "monthlyVideos": monthly_videos,
        "monthlyTrend": monthly_trend,
        "activeTaskCount": active_task_count,
        "pendingTaskCount": pending_task_count,
        "avatarCount": avatar_count,
        "assetCount": asset_count,
        "templateCount": template_count,
    }


async def get_trend(db: AsyncSession, user_id: str, days: int = 7) -> list:
    now = datetime.now(timezone.utc)
    trend = []

    for i in range(days - 1, -1, -1):
        day = now - timedelta(days=i)
        day_start = day.replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day_start + timedelta(days=1)

        result = await db.execute(
            select(func.count()).select_from(VideoJobORM).where(
                VideoJobORM.user_id == user_id,
                VideoJobORM.status == "completed",
                VideoJobORM.completed_at >= day_start,
                VideoJobORM.completed_at < day_end,
            )
        )
        count = result.scalar() or 0
        trend.append({
            "date": day_start.strftime("%m/%d"),
            "count": count,
        })

    return trend
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/services/dashboard_service.py && git commit -m "feat: add dashboard service (stats + trend queries)"
```

---

### Task 2: Create dashboard API router

**Files:**
- Create: `backend/app/api/dashboard.py`

- [ ] **Step 1: Write the dashboard router**

```python
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.middleware.auth_middleware import get_current_user
from app.models.db_models import User
from app.services import dashboard_service

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard/stats")
async def get_stats(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await dashboard_service.get_stats(db, user.id)


@router.get("/dashboard/trend")
async def get_trend(
    days: int = Query(7, ge=1, le=30),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await dashboard_service.get_trend(db, user.id, days)
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/api/dashboard.py && git commit -m "feat: add dashboard API (stats + trend endpoints)"
```

---

### Task 3: Register dashboard router in main.py

**Files:**
- Modify: `backend/app/main.py`

- [ ] **Step 1: Add import and router registration**

In `backend/app/main.py`, change the import line from:
```python
from app.api import scripts, tts, avatars, videos, batches, assets, tasks, templates, auth as auth_api, users as users_api, admin as admin_api
```

To:
```python
from app.api import scripts, tts, avatars, videos, batches, assets, tasks, templates, auth as auth_api, users as users_api, admin as admin_api, dashboard as dashboard_api
```

Add after the last `include_router`:
```python
app.include_router(dashboard_api.router, prefix="/api/v1")
```

- [ ] **Step 2: Verify backend starts**

```bash
cd backend && python -c "from app.main import app; print('OK')"
```

Expected: prints `OK` without errors.

- [ ] **Step 3: Commit**

```bash
git add backend/app/main.py && git commit -m "feat: register dashboard API routes"
```

---

### Task 4: Update frontend api.ts — remove mocks, add real API calls

**Files:**
- Modify: `src/lib/api.ts`

- [ ] **Step 1: Replace mock dashboard functions with real API calls**

Remove lines 806-834 (the `MOCK_DASHBOARD_STATS` constant and the two mock functions), replace with:

```typescript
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
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/api.ts && git commit -m "refactor: replace mock dashboard stats/trend with real API calls"
```

---

### Task 5: Clean up dashboardData.ts — remove unused mock data

**Files:**
- Modify: `src/lib/dashboardData.ts`

- [ ] **Step 1: Rewrite dashboardData.ts**

Replace the entire file content with:

```typescript
export function getGreeting(): string {
    const hour = new Date().getHours()
    if (hour < 12) return '早上好'
    if (hour < 18) return '下午好'
    return '晚上好'
}

export function formatCurrentDate(): string {
    const now = new Date()
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
    const year = now.getFullYear()
    const month = now.getMonth() + 1
    const date = now.getDate()
    const day = weekdays[now.getDay()]
    return `${year}年${month}月${date}日 ${day}`
}
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/dashboardData.ts && git commit -m "refactor: remove mock data from dashboardData, keep only greeting/date helpers"
```

---

### Task 6: Rewrite Dashboard.tsx — new layout, real data

**Files:**
- Modify: `src/pages/Dashboard.tsx`

- [ ] **Step 1: Rewrite Dashboard.tsx**

Replace the entire file content with:

```tsx
import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import CountUp from 'react-countup'
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from 'recharts'
import {
    Video,
    CreditCard,
    Loader2,
    Users,
    Plus,
    Upload,
    Sparkles,
    LayoutTemplate,
    TrendingUp,
    Download,
    RefreshCw,
    X,
    ChevronRight,
    FileText,
    Image,
    Layers,
    CheckCircle2,
    XCircle,
    Clock,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import { getGreeting, formatCurrentDate } from '@/lib/dashboardData'
import { getUser } from '@/lib/auth'
import {
    getDashboardStats,
    getActivityTrend,
    listTasks,
    listBatchJobs,
    normalizeTaskStatus,
    taskStatusLabel,
} from '@/lib/api'
import type {
    DashboardStats,
    TrendItem,
    TaskItem,
    BatchJobItem,
} from '@/lib/api'

const fadeUp = {
    hidden: { opacity: 0, y: 30 },
    visible: (i: number) => ({
        opacity: 1,
        y: 0,
        transition: { delay: i * 0.08, duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] },
    }),
}

const staggerContainer = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.08 } },
}

function StatusBadge({ status }: { status: 'completed' | 'processing' | 'pending' | 'failed' }) {
    const config = {
        completed: { label: '已完成', className: 'bg-[#10b981]/15 text-[#10b981] hover:bg-[#10b981]/15', icon: CheckCircle2 },
        processing: { label: '进行中', className: 'bg-[#3b82f6]/15 text-[#3b82f6] hover:bg-[#3b82f6]/15', icon: Loader2 },
        pending: { label: '排队中', className: 'bg-[#f59e0b]/15 text-[#f59e0b] hover:bg-[#f59e0b]/15', icon: Clock },
        failed: { label: '失败', className: 'bg-[#ef4444]/15 text-[#ef4444] hover:bg-[#ef4444]/15', icon: XCircle },
    }
    const c = config[status]
    const Icon = c.icon
    return (
        <Badge variant="secondary" className={`${c.className} gap-1 font-medium`}>
            <Icon className={`w-3 h-3 ${status === 'processing' ? 'animate-spin' : ''}`} />
            {c.label}
        </Badge>
    )
}

function TaskStatusBadge({ status }: { status: 'completed' | 'processing' | 'pending' | 'failed' }) {
    const dotColor: Record<string, string> = {
        completed: 'bg-[#10b981]',
        processing: 'bg-[#3b82f6]',
        pending: 'bg-[#f59e0b]',
        failed: 'bg-[#ef4444]',
    }
    const label: Record<string, string> = {
        completed: '已完成',
        processing: '处理中',
        pending: '排队中',
        failed: '失败',
    }
    return (
        <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${dotColor[status]} ${status === 'processing' ? 'animate-pulse' : ''}`} />
            <span className="text-sm text-[#334155]">{label[status]}</span>
        </div>
    )
}

interface StatCardProps {
    index: number
    value: number
    label: string
    subtext: string
    trend?: number
    icon: React.ReactNode
    iconBg: string
    valueColor?: string
    progress?: { current: number; total: number }
}

function StatCard({ index, value, label, subtext, trend, icon, iconBg, valueColor = 'gradient-text', progress }: StatCardProps) {
    const [inView, setInView] = useState(false)
    const ref = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => { if (entry.isIntersecting) setInView(true) },
            { threshold: 0.15 },
        )
        if (ref.current) observer.observe(ref.current)
        return () => observer.disconnect()
    }, [])

    const isGradient = valueColor === 'gradient-text'

    return (
        <motion.div ref={ref} custom={index} variants={fadeUp} initial="hidden" animate="visible">
            <Card className="relative overflow-hidden border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] hover:shadow-[0_12px_40px_rgba(0,0,0,0.12)] hover:-translate-y-1 transition-all duration-250 rounded-xl">
                <CardContent className="p-6">
                    <div className={`absolute top-4 right-4 w-12 h-12 rounded-full flex items-center justify-center ${iconBg}`}>
                        {icon}
                    </div>
                    <div className="mt-2">
                        <p className={`text-[40px] font-extrabold leading-tight ${isGradient ? 'gradient-text' : ''}`} style={!isGradient ? { color: valueColor } : undefined}>
                            {inView ? <CountUp end={value} duration={1.5} /> : '0'}
                        </p>
                    </div>
                    <p className="text-sm text-[#64748b] mt-1">{label}</p>
                    {trend !== undefined ? (
                        <div className="flex items-center gap-1 mt-2">
                            <TrendingUp className="w-3 h-3 text-[#10b981]" />
                            <span className="text-xs font-medium text-[#10b981]">{trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%</span>
                            <span className="text-xs text-[#64748b]">{subtext}</span>
                        </div>
                    ) : (
                        <p className="text-xs text-[#64748b] mt-2">{subtext}</p>
                    )}
                    {progress && (
                        <div className="mt-3">
                            <Progress
                                value={inView ? (progress.current / progress.total) * 100 : 0}
                                className="h-1.5 bg-[#e2e8f0] [&>div]:bg-gradient-to-r [&>div]:from-[#7CB8F5] [&>div]:via-[#9B8EC4] [&>div]:to-[#F0A0B0]"
                            />
                        </div>
                    )}
                </CardContent>
            </Card>
        </motion.div>
    )
}

export default function Dashboard() {
    const navigate = useNavigate()
    const user = getUser()
    const greeting = getGreeting()
    const currentDate = formatCurrentDate()
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [stats, setStats] = useState<DashboardStats | null>(null)
    const [trend, setTrend] = useState<TrendItem[]>([])
    const [tasks, setTasks] = useState<TaskItem[]>([])
    const [batches, setBatches] = useState<BatchJobItem[]>([])

    useEffect(() => {
        let cancelled = false
        async function fetchData() {
            setLoading(true)
            setError(null)
            try {
                const [s, t, taskRes, batchRes] = await Promise.all([
                    getDashboardStats(),
                    getActivityTrend(7),
                    listTasks(1, 5),
                    listBatchJobs(1, 3),
                ])
                if (!cancelled) {
                    setStats(s)
                    setTrend(t)
                    setTasks(taskRes.items)
                    setBatches(batchRes.items)
                }
            } catch (e) {
                if (!cancelled) {
                    setError(e instanceof Error ? e.message : '加载失败')
                }
            } finally {
                if (!cancelled) setLoading(false)
            }
        }
        fetchData()
        return () => { cancelled = true }
    }, [])

    const handleTaskAction = (taskId: string, action: string) => {
        // eslint-disable-next-line no-console
        console.log(`[Dashboard] Action: ${action} task #${taskId}`)
    }

    const statCards = stats ? [
        {
            value: user?.points_balance ?? 0,
            label: '当前积分',
            subtext: `本月消耗 ${stats.monthlyVideos * 5} 积分`,
            icon: <CreditCard className="w-6 h-6 text-[#7CB8F5]" />,
            iconBg: 'bg-[#F0F5FF]',
            valueColor: 'gradient-text' as const,
        },
        {
            value: stats.monthlyVideos,
            label: '本月生成视频',
            subtext: '较上月',
            trend: stats.monthlyTrend,
            icon: <Video className="w-6 h-6 text-[#1E1E2E]" />,
            iconBg: 'bg-[#f1f5f9]',
            valueColor: '#1E1E2E' as const,
        },
        {
            value: stats.activeTaskCount,
            label: '进行中的任务',
            subtext: `${stats.pendingTaskCount}个排队中`,
            icon: <Loader2 className="w-6 h-6 text-[#06b6d4] animate-spin" />,
            iconBg: 'bg-[#06b6d4]/10',
            valueColor: '#06b6d4' as const,
        },
        {
            value: stats.avatarCount,
            label: '可用数字人',
            subtext: `共${stats.templateCount}个模板 · ${stats.assetCount}个素材`,
            icon: <Users className="w-6 h-6 text-[#f59e0b]" />,
            iconBg: 'bg-[#f59e0b]/10',
            valueColor: '#f59e0b' as const,
        },
    ] : []

    return (
        <div className="p-6 lg:p-8 max-w-[1200px] mx-auto">
            {error && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-6 p-4 bg-[#ef4444]/10 border border-[#ef4444]/20 rounded-xl flex items-center justify-between"
                >
                    <span className="text-sm text-[#ef4444]">数据加载失败：{error}</span>
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-8 border-[#ef4444] text-[#ef4444] hover:bg-[#ef4444]/10"
                        onClick={() => window.location.reload()}
                    >
                        <RefreshCw className="w-3.5 h-3.5 mr-1" />
                        重试
                    </Button>
                </motion.div>
            )}

            {/* ============================================================ */}
            {/* SECTION 1: Welcome Header                                    */}
            {/* ============================================================ */}
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] }}
                className="mb-8"
            >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div>
                        <h2 className="text-[40px] font-bold text-[#1E1E2E] leading-tight">
                            {greeting}，{user?.nickname || user?.phone || '用户'}
                        </h2>
                        <p className="text-base text-[#64748b] mt-1">
                            今天是 {currentDate} · 本月已生成 {stats?.monthlyVideos ?? '--'} 条视频
                        </p>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                        <Button
                            className="h-10 px-5 bg-gradient-brand hover:brightness-110 text-white rounded-lg transition-all hover:scale-[1.02] active:scale-[0.97]"
                            onClick={() => navigate('/script-studio')}
                        >
                            <Plus className="w-4 h-4 mr-1.5" />
                            新建项目
                        </Button>
                        <Button
                            variant="outline"
                            className="h-10 px-5 border-[#7CB8F5] text-[#7CB8F5] hover:bg-[#F0F5FF] rounded-lg"
                            onClick={() => navigate('/batch-jobs')}
                        >
                            <Upload className="w-4 h-4 mr-1.5" />
                            批量生成
                        </Button>
                        <Button
                            variant="ghost"
                            className="h-10 px-5 text-[#334155] hover:bg-[#f1f5f9] rounded-lg"
                            onClick={() => navigate('/script-studio')}
                        >
                            <Sparkles className="w-4 h-4 mr-1.5" />
                            AI写脚本
                        </Button>
                    </div>
                </div>
            </motion.div>

            {/* ============================================================ */}
            {/* SECTION 2: Stats Cards                                       */}
            {/* ============================================================ */}
            <motion.div
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8"
            >
                {statCards.map((stat, i) => (
                    <StatCard key={i} index={i} {...stat} />
                ))}
            </motion.div>

            {/* ============================================================ */}
            {/* SECTION 3: Quick Actions                                     */}
            {/* ============================================================ */}
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.35 }}
                className="mb-8"
            >
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {[
                        { label: '新建脚本', icon: FileText, to: '/script-studio', color: 'from-[#7CB8F5] to-[#A0CFF8]' },
                        { label: '批量生成', icon: Layers, to: '/batch-jobs', color: 'from-[#9B8EC4] to-[#B8AED8]' },
                        { label: '上传素材', icon: Image, to: '/assets', color: 'from-[#06b6d4] to-[#26d6f4]' },
                        { label: '查看模板', icon: LayoutTemplate, to: '/video-creation', color: 'from-[#f59e0b] to-[#fbbf4b]' },
                    ].map((action, i) => (
                        <motion.button
                            key={action.label}
                            custom={i}
                            variants={fadeUp}
                            initial="hidden"
                            animate="visible"
                            onClick={() => navigate(action.to)}
                            className="flex items-center gap-3 p-4 bg-white border border-[#e2e8f0] rounded-xl shadow-[0_1px_3px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.1)] hover:-translate-y-1 transition-all duration-250 text-left group"
                        >
                            <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${action.color} flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform`}>
                                <action.icon className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-sm font-semibold text-[#1E1E2E]">{action.label}</span>
                        </motion.button>
                    ))}
                </div>
            </motion.div>

            {/* ============================================================ */}
            {/* SECTION 4: Batch Projects + Recent Tasks (1:1)              */}
            {/* ============================================================ */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-8">
                {/* Batch Projects */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.4 }}
                >
                    <Card className="border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] rounded-xl overflow-hidden h-full">
                        <CardContent className="p-0">
                            <div className="flex items-center justify-between px-6 py-4 border-b border-[#f1f5f9]">
                                <h3 className="text-[22px] font-semibold text-[#1E1E2E]">批量项目</h3>
                                <button
                                    onClick={() => navigate('/batch-jobs')}
                                    className="text-sm text-[#7CB8F5] hover:underline flex items-center gap-1"
                                >
                                    查看全部
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                            <div className="p-5 space-y-4">
                                {batches.length > 0 ? (
                                    batches.map((batch) => {
                                        const progressPercent = batch.total_jobs > 0
                                            ? Math.round((batch.completed_jobs / batch.total_jobs) * 100)
                                            : 0
                                        const statusMap: Record<string, 'completed' | 'processing' | 'pending' | 'failed'> = {
                                            completed: 'completed',
                                            processing: 'processing',
                                            pending: 'pending',
                                            failed: 'failed',
                                            cancelled: 'failed',
                                        }
                                        const mappedStatus = statusMap[batch.status] || 'pending'
                                        return (
                                            <div
                                                key={batch.id}
                                                className="p-4 border border-[#f1f5f9] rounded-xl hover:bg-[#f8fafc] cursor-pointer transition-colors"
                                                onClick={() => navigate('/batch-jobs')}
                                            >
                                                <div className="flex items-center justify-between mb-2">
                                                    <h5 className="font-semibold text-[#1E1E2E]">{batch.name}</h5>
                                                    <StatusBadge status={mappedStatus} />
                                                </div>
                                                <p className="text-xs text-[#64748b] mb-3">
                                                    {batch.total_jobs}条视频 · {new Date(batch.created_at).toLocaleDateString('zh-CN')}
                                                </p>
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="text-xs text-[#64748b]">
                                                        {batch.completed_jobs}/{batch.total_jobs} 已完成
                                                    </span>
                                                    <span className="text-xs font-medium text-[#334155]">{progressPercent}%</span>
                                                </div>
                                                <div className="w-full h-1 bg-[#e2e8f0] rounded-full overflow-hidden">
                                                    <motion.div
                                                        className="h-full rounded-full bg-gradient-to-r from-[#7CB8F5] via-[#9B8EC4] to-[#F0A0B0]"
                                                        initial={{ width: 0 }}
                                                        animate={{ width: `${progressPercent}%` }}
                                                        transition={{ duration: 1, delay: 0.3 }}
                                                    />
                                                </div>
                                            </div>
                                        )
                                    })
                                ) : (
                                    <div className="text-center py-12 text-[#64748b]">
                                        {loading ? (
                                            <Loader2 className="w-6 h-6 mx-auto animate-spin" />
                                        ) : (
                                            <p>暂无项目</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>

                {/* Recent Tasks */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.45 }}
                >
                    <Card className="border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] rounded-xl overflow-hidden h-full">
                        <CardContent className="p-0">
                            <div className="flex items-center justify-between px-6 py-4 border-b border-[#f1f5f9]">
                                <h3 className="text-[22px] font-semibold text-[#1E1E2E]">最近任务</h3>
                                <button
                                    onClick={() => navigate('/batch-jobs')}
                                    className="text-sm text-[#7CB8F5] hover:underline flex items-center gap-1"
                                >
                                    全部任务
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                            <Table>
                                <TableHeader>
                                    <TableRow className="border-b border-[#f1f5f9] hover:bg-transparent">
                                        <TableHead className="text-xs text-[#64748b] font-medium uppercase tracking-wider">视频名称</TableHead>
                                        <TableHead className="text-xs text-[#64748b] font-medium uppercase tracking-wider">类型</TableHead>
                                        <TableHead className="text-xs text-[#64748b] font-medium uppercase tracking-wider">状态</TableHead>
                                        <TableHead className="text-xs text-[#64748b] font-medium uppercase tracking-wider">时间</TableHead>
                                        <TableHead className="text-xs text-[#64748b] font-medium uppercase tracking-wider text-right">操作</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {tasks.length > 0 ? (
                                        tasks.map((task, i) => {
                                            const normalizedStatus = normalizeTaskStatus(task.status)
                                            const timeLabel = task.completed_at
                                                ? new Date(task.completed_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
                                                : taskStatusLabel[task.status] || task.status
                                            const typeLabel = task.type === 'batch' ? (task.batch_name || '批量生成') : '单条生成'
                                            return (
                                                <motion.tr
                                                    key={task.id}
                                                    initial={{ opacity: 0, y: 10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ delay: 0.5 + i * 0.06, duration: 0.4 }}
                                                    className="border-b border-[#f1f5f9] hover:bg-[#f8fafc] transition-colors"
                                                >
                                                    <TableCell className="text-sm text-[#1E1E2E] font-medium">{task.name}</TableCell>
                                                    <TableCell className="text-sm text-[#64748b]">{typeLabel}</TableCell>
                                                    <TableCell>
                                                        <TaskStatusBadge status={normalizedStatus} />
                                                    </TableCell>
                                                    <TableCell className="text-sm text-[#64748b]">{timeLabel}</TableCell>
                                                    <TableCell className="text-right">
                                                        {normalizedStatus === 'completed' && (
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-7 text-[#7CB8F5] hover:bg-[#F0F5FF]"
                                                                onClick={() => handleTaskAction(task.id, 'download')}
                                                            >
                                                                <Download className="w-3.5 h-3.5 mr-1" />
                                                                下载
                                                            </Button>
                                                        )}
                                                        {normalizedStatus === 'processing' && (
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-7 text-[#3b82f6] hover:bg-[#3b82f6]/10"
                                                                onClick={() => handleTaskAction(task.id, 'view')}
                                                            >
                                                                查看
                                                            </Button>
                                                        )}
                                                        {normalizedStatus === 'pending' && (
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-7 text-[#ef4444] hover:bg-[#ef4444]/10"
                                                                onClick={() => handleTaskAction(task.id, 'cancel')}
                                                            >
                                                                <X className="w-3.5 h-3.5 mr-1" />
                                                                取消
                                                            </Button>
                                                        )}
                                                        {normalizedStatus === 'failed' && (
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-7 border-[#ef4444] text-[#ef4444] hover:bg-[#ef4444]/10"
                                                                onClick={() => handleTaskAction(task.id, 'retry')}
                                                            >
                                                                <RefreshCw className="w-3.5 h-3.5 mr-1" />
                                                                重试
                                                            </Button>
                                                        )}
                                                    </TableCell>
                                                </motion.tr>
                                            )
                                        })
                                    ) : (
                                        <tr>
                                            <TableCell colSpan={5} className="text-center py-8 text-[#64748b]">
                                                {loading ? (
                                                    <Loader2 className="w-5 h-5 mx-auto animate-spin" />
                                                ) : (
                                                    '暂无任务'
                                                )}
                                            </TableCell>
                                        </tr>
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </motion.div>
            </div>

            {/* ============================================================ */}
            {/* SECTION 5: Activity Chart (7-day bar chart)                  */}
            {/* ============================================================ */}
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.5 }}
            >
                <Card className="border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] rounded-xl overflow-hidden">
                    <CardContent className="p-6">
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <h3 className="text-[22px] font-semibold text-[#1E1E2E]">生成趋势</h3>
                                <p className="text-sm text-[#64748b] mt-0.5">过去7天视频生成量</p>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-[#64748b]">
                                <span className="w-3 h-3 rounded-sm bg-gradient-to-r from-[#7CB8F5] to-[#9B8EC4] inline-block" />
                                视频生成数
                            </div>
                        </div>
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={trend} barCategoryGap="20%">
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                    <XAxis
                                        dataKey="date"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: '#64748b', fontSize: 12 }}
                                    />
                                    <YAxis
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fill: '#64748b', fontSize: 12 }}
                                        allowDecimals={false}
                                    />
                                    <Tooltip
                                        cursor={{ fill: 'rgba(124,184,245,0.05)' }}
                                        contentStyle={{
                                            borderRadius: 10,
                                            border: '1px solid #e2e8f0',
                                            boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                                            fontSize: 13,
                                        }}
                                        formatter={(value: number) => [`${value} 条`, '视频数']}
                                    />
                                    <Bar
                                        dataKey="count"
                                        fill="url(#barGradient)"
                                        radius={[6, 6, 0, 0]}
                                        maxBarSize={48}
                                    />
                                    <defs>
                                        <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#7CB8F5" />
                                            <stop offset="100%" stopColor="#9B8EC4" />
                                        </linearGradient>
                                    </defs>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        </div>
    )
}
```

- [ ] **Step 2: Type check**

```bash
cd "D:\Desktop\ai-spokesperson-code\ai-spokesperson-platform" && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/pages/Dashboard.tsx && git commit -m "refactor: rewrite Dashboard with real data, new layout, remove mock content"
```

---

### Task 7: Final verification

- [ ] **Step 1: Start backend and test new API endpoints**

```bash
cd backend && python -m uvicorn app.main:app --reload --port 18889
```

Test stats endpoint:
```bash
TOKEN=$(curl -s -X POST http://localhost:18889/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"13800138000","password":"test123"}' | python -c "import sys,json; print(json.load(sys.stdin)['token'])")

curl http://localhost:18889/api/v1/dashboard/stats \
  -H "Authorization: Bearer $TOKEN" | python -m json.tool
```

Expected: returns JSON with monthlyVideos, monthlyTrend, activeTaskCount, etc.

Test trend endpoint:
```bash
curl "http://localhost:18889/api/v1/dashboard/trend?days=7" \
  -H "Authorization: Bearer $TOKEN" | python -m json.tool
```

Expected: returns array of 7 items with date and count.

- [ ] **Step 2: Start frontend and verify**

```bash
npm run dev
```

Open `http://localhost:18888/#/login`, register/login, navigate to Dashboard.
Verify: welcome header shows user nickname, stats cards show real numbers, batch projects and tasks load from API.

- [ ] **Step 3: Commit verification**

```bash
git status && git add -A && git commit -m "chore: final verification for dashboard redesign"
```
