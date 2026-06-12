# Task Center Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a unified task center page that lists all video jobs (single + batch) with filtering, search, pagination, preview, and download.

**Architecture:** New backend API (`/api/v1/tasks`) queries VideoJob ORM directly following the same pattern as `batches.py` + `batch_service.py`. New frontend page (`TaskCenter.tsx`) follows Dashboard's animation/component patterns. Mock seed data ensures the page is demoable without real AI pipelines.

**Tech Stack:** FastAPI + SQLAlchemy async (backend), React 19 + TypeScript + shadcn/ui + Framer Motion + Tailwind (frontend)

---

### Task 1: Backend — Pydantic models for task API

**Files:**
- Create: `backend/app/models/task.py`

- [ ] **Step 1: Write the models file**

```python
"""
Task list API models — unified view across all VideoJobs.
"""
from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class TaskStatusFilter(str, Enum):
    ALL = "all"
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class TaskTypeFilter(str, Enum):
    ALL = "all"
    SINGLE = "single"
    BATCH = "batch"


class TaskItem(BaseModel):
    id: str
    name: str
    type: str  # "single" | "batch"
    batch_id: Optional[str] = None
    batch_name: Optional[str] = None
    status: str
    progress: float = 0.0
    error_message: Optional[str] = None
    final_video_url: Optional[str] = None
    cover_image_url: Optional[str] = None
    audio_url: Optional[str] = None
    cost_total: float = 0.0
    latency_ms: Optional[int] = None
    created_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


class TaskListResult(BaseModel):
    items: list[TaskItem]
    total: int
    page: int
    limit: int


class TaskDetail(TaskItem):
    script_config: dict = Field(default_factory=dict)
    script_result: Optional[dict] = None
    tts_config: dict = Field(default_factory=dict)
    avatar_config: dict = Field(default_factory=dict)
    template_config: dict = Field(default_factory=dict)
    avatar_video_url: Optional[str] = None
    subtitle_url: Optional[str] = None
    retry_count: int = 0
    updated_at: Optional[datetime] = None
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/models/task.py
git commit -m "feat(task): add Pydantic models for task list API"
```

---

### Task 2: Backend — TaskService business logic

**Files:**
- Create: `backend/app/services/task_service.py`

- [ ] **Step 1: Write the service file**

```python
"""Task service — unified VideoJob queries across batches."""
import logging
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.db_models import VideoJob as VideoJobORM
from app.models.db_models import BatchJob as BatchJobORM
from app.models.task import TaskItem, TaskListResult, TaskDetail

logger = logging.getLogger("ai-spokesperson")
_DEFAULT_USER_ID = "67e2fb3e-33f0-40e8-a250-05b44551224f"

# Status groups for filtering
_PROCESSING_STATUSES = {
    "queued", "script_generating", "tts_synthesizing",
    "avatar_rendering", "subtitle_generating", "video_composing", "retrying",
}
_FAILED_STATUSES = {"failed", "cancelled"}


class TaskService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_tasks(
        self,
        user_id: Optional[str] = None,
        status: Optional[str] = None,
        type: Optional[str] = None,
        search: Optional[str] = None,
        page: int = 1,
        limit: int = 20,
        sort: str = "created_at_desc",
    ) -> TaskListResult:
        uid = user_id or _DEFAULT_USER_ID

        base = select(
            VideoJobORM,
            BatchJobORM.name.label("batch_name"),
        ).outerjoin(
            BatchJobORM, VideoJobORM.batch_id == BatchJobORM.id
        ).where(VideoJobORM.user_id == uid)

        # Status filter
        if status and status != "all":
            if status == "processing":
                base = base.where(VideoJobORM.status.in_(_PROCESSING_STATUSES))
            elif status == "failed":
                base = base.where(VideoJobORM.status.in_(_FAILED_STATUSES))
            else:
                base = base.where(VideoJobORM.status == status)

        # Type filter
        if type == "single":
            base = base.where(VideoJobORM.batch_id.is_(None))
        elif type == "batch":
            base = base.where(VideoJobORM.batch_id.isnot(None))

        # Search filter: match against product_name in script_config
        if search:
            base = base.where(
                VideoJobORM.script_config["product_name"].astext.cast(str).ilike(f"%{search}%")
            )

        # Count total
        count_subq = base.subquery()
        count_q = select(func.count()).select_from(count_subq)
        total = (await self.db.execute(count_q)).scalar() or 0

        # Sort
        if sort == "created_at_asc":
            base = base.order_by(VideoJobORM.created_at.asc())
        else:
            base = base.order_by(VideoJobORM.created_at.desc())

        base = base.offset((page - 1) * limit).limit(limit)
        result = await self.db.execute(base)
        rows = result.all()

        items = [self._row_to_task_item(row, row.batch_name) for row in rows]
        return TaskListResult(items=items, total=total, page=page, limit=limit)

    async def get_task(self, task_id: str) -> TaskDetail:
        result = await self.db.execute(
            select(VideoJobORM, BatchJobORM.name.label("batch_name"))
            .outerjoin(BatchJobORM, VideoJobORM.batch_id == BatchJobORM.id)
            .where(VideoJobORM.id == task_id)
        )
        row = result.one_or_none()
        if not row:
            raise ValueError("Task not found")

        vj = row[0]
        batch_name = row.batch_name
        return TaskDetail(
            id=vj.id,
            name=self._derive_name(vj),
            type="batch" if vj.batch_id else "single",
            batch_id=vj.batch_id,
            batch_name=batch_name,
            status=vj.status,
            progress=vj.progress or 0.0,
            error_message=vj.error_message,
            final_video_url=vj.final_video_url,
            cover_image_url=vj.cover_image_url,
            audio_url=vj.audio_url,
            avatar_video_url=vj.avatar_video_url,
            subtitle_url=vj.subtitle_url,
            cost_total=vj.cost_total or 0.0,
            latency_ms=vj.latency_ms,
            script_config=vj.script_config or {},
            script_result=vj.script_result,
            tts_config=vj.tts_config or {},
            avatar_config=vj.avatar_config or {},
            template_config=vj.template_config or {},
            retry_count=vj.retry_count or 0,
            created_at=vj.created_at,
            updated_at=vj.updated_at,
            completed_at=vj.completed_at,
        )

    async def retry_task(self, task_id: str) -> None:
        result = await self.db.execute(
            select(VideoJobORM).where(VideoJobORM.id == task_id)
        )
        vj = result.scalar_one_or_none()
        if not vj:
            raise ValueError("Task not found")
        if vj.status not in _FAILED_STATUSES:
            raise ValueError("Only failed tasks can be retried")
        vj.status = "pending"
        vj.retry_count = (vj.retry_count or 0) + 1
        vj.error_message = None
        vj.updated_at = datetime.now(timezone.utc)
        await self.db.commit()

    async def cancel_task(self, task_id: str) -> None:
        result = await self.db.execute(
            select(VideoJobORM).where(VideoJobORM.id == task_id)
        )
        vj = result.scalar_one_or_none()
        if not vj:
            raise ValueError("Task not found")
        if vj.status in ("completed", "failed", "cancelled"):
            raise ValueError("Task is already in a terminal state")
        vj.status = "cancelled"
        vj.updated_at = datetime.now(timezone.utc)
        await self.db.commit()

    async def seed_demo_data(self, user_id: Optional[str] = None) -> int:
        """Insert demo VideoJob rows if the table is empty. Returns count of inserted rows."""
        uid = user_id or _DEFAULT_USER_ID
        existing = await self.db.execute(
            select(func.count()).select_from(VideoJobORM)
        )
        if (existing.scalar() or 0) > 0:
            return 0

        import uuid as _uuid
        now = datetime.now(timezone.utc)

        demo_jobs = [
            {"name": "火锅双人套餐推广", "status": "completed", "progress": 100, "type": "single", "delay": 0},
            {"name": "618家电专场-空调", "status": "completed", "progress": 100, "type": "batch", "delay": 1},
            {"name": "新品奶茶上市", "status": "completed", "progress": 100, "type": "single", "delay": 2},
            {"name": "美容仪使用教程", "status": "processing", "progress": 75, "type": "single", "delay": 3},
            {"name": "618家电专场-冰箱", "status": "processing", "progress": 45, "type": "batch", "delay": 4},
            {"name": "房产中介获客视频", "status": "processing", "progress": 20, "type": "single", "delay": 5},
            {"name": "618家电专场-洗衣机", "status": "pending", "progress": 0, "type": "batch", "delay": 6},
            {"name": "生鲜配送周卡", "status": "pending", "progress": 0, "type": "single", "delay": 7},
            {"name": "英语培训体验课", "status": "pending", "progress": 0, "type": "single", "delay": 8},
            {"name": "二手车评估服务", "status": "pending", "progress": 0, "type": "single", "delay": 9},
            {"name": "618家电专场-烤箱", "status": "failed", "progress": 30, "type": "batch", "delay": 10, "error": "TTS service timeout after 30s"},
            {"name": "瑜伽私教课推广", "status": "failed", "progress": 60, "type": "single", "delay": 11, "error": "Avatar rendering failed: invalid pose data"},
            {"name": "进口红酒品鉴", "status": "completed", "progress": 100, "type": "single", "delay": 12},
            {"name": "儿童编程夏令营", "status": "completed", "progress": 100, "type": "single", "delay": 13},
            {"name": "保险产品对比", "status": "completed", "progress": 100, "type": "batch", "delay": 14},
            {"name": "婚礼策划套餐", "status": "completed", "progress": 100, "type": "single", "delay": 15},
            {"name": "企业财税服务", "status": "completed", "progress": 100, "type": "batch", "delay": 16},
            {"name": "室内设计咨询", "status": "pending", "progress": 0, "type": "single", "delay": 17},
            {"name": "汽车保养套餐", "status": "completed", "progress": 100, "type": "single", "delay": 18},
            {"name": "家电清洗服务", "status": "processing", "progress": 55, "type": "single", "delay": 19},
        ]

        count = 0
        for item in demo_jobs:
            vid = str(_uuid.uuid4())
            batch_id = str(_uuid.uuid4()) if item["type"] == "batch" else None
            batch_name = "618家电专场" if item["type"] == "batch" and "618" in item["name"] else f"批量#{count}"

            vj = VideoJobORM(
                id=vid,
                user_id=uid,
                batch_id=batch_id,
                status=item["status"],
                progress=item["progress"],
                priority=5,
                script_config={"product_name": item["name"], "industry": "通用", "style": "种草型", "duration": 30},
                tts_config={"voice_id": "default", "speed": 1.0},
                avatar_config={"avatar_id": "default", "pose": "default"},
                template_config={"background": "default", "layout": "vertical"},
                script_result={"title": item["name"], "hook": "", "body": "", "cta": ""},
                error_message=item.get("error"),
                final_video_url="/mock/video.mp4" if item["status"] == "completed" else None,
                cover_image_url="/mock/cover.jpg",
                cost_total=round(0.01 + (item["delay"] * 0.005), 2),
                latency_ms=120000 + (item["delay"] * 30000),
                created_at=datetime.fromtimestamp(
                    now.timestamp() - (20 - item["delay"]) * 3600, tz=timezone.utc
                ),
                completed_at=datetime.fromtimestamp(
                    now.timestamp() - (20 - item["delay"]) * 3600 + 180000, tz=timezone.utc
                ) if item["status"] == "completed" else None,
            )
            self.db.add(vj)
            count += 1

            # Create parent BatchJob for batch-type tasks
            if batch_id:
                batch = BatchJobORM(
                    id=batch_id,
                    name=batch_name,
                    status="completed" if item["status"] == "completed" else item["status"],
                    user_id=uid,
                    source_file="/mock/source.xlsx",
                    source_data=[],
                    field_mapping={},
                    default_config={},
                    total_jobs=5,
                    completed_jobs=5 if item["status"] == "completed" else 0,
                    failed_jobs=1 if item["status"] == "failed" else 0,
                    created_at=datetime.fromtimestamp(
                        now.timestamp() - (20 - item["delay"]) * 3600, tz=timezone.utc
                    ),
                    updated_at=now,
                )
                self.db.add(batch)

        await self.db.commit()
        logger.info("Seeded %d demo video jobs", count)
        return count

    @staticmethod
    def _derive_name(vj: VideoJobORM) -> str:
        sc = vj.script_config or {}
        return sc.get("product_name") or "未命名任务"

    @staticmethod
    def _row_to_task_item(row, batch_name: Optional[str]) -> TaskItem:
        vj = row[0] if hasattr(row, '__getitem__') else row
        return TaskItem(
            id=vj.id,
            name=TaskService._derive_name(vj),
            type="batch" if vj.batch_id else "single",
            batch_id=vj.batch_id,
            batch_name=batch_name,
            status=vj.status,
            progress=vj.progress or 0.0,
            error_message=vj.error_message,
            final_video_url=vj.final_video_url,
            cover_image_url=vj.cover_image_url,
            audio_url=vj.audio_url,
            cost_total=vj.cost_total or 0.0,
            latency_ms=vj.latency_ms,
            created_at=vj.created_at,
            completed_at=vj.completed_at,
        )
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/services/task_service.py
git commit -m "feat(task): add TaskService for unified task list queries"
```

---

### Task 3: Backend — API router

**Files:**
- Create: `backend/app/api/tasks.py`
- Modify: `backend/app/main.py`

- [ ] **Step 1: Write the router file**

```python
"""Task center API routes — unified VideoJob listing."""
import logging

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse

from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.task import TaskListResult, TaskDetail
from app.services.task_service import TaskService

logger = logging.getLogger("ai-spokesperson")

router = APIRouter(tags=["tasks"])


@router.get("/tasks", response_model=TaskListResult)
async def list_tasks(
    status: str = Query(None, description="Status filter: all/pending/processing/completed/failed"),
    type: str = Query(None, description="Type filter: all/single/batch"),
    search: str = Query(None, description="Search by product name"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    sort: str = Query("created_at_desc"),
    db: AsyncSession = Depends(get_db),
):
    """List all video tasks across batches with filtering and pagination."""
    svc = TaskService(db)
    return await svc.list_tasks(
        status=status, type=type, search=search,
        page=page, limit=limit, sort=sort,
    )


@router.get("/tasks/{task_id}", response_model=TaskDetail)
async def get_task(task_id: str, db: AsyncSession = Depends(get_db)):
    """Get a single task with full detail."""
    svc = TaskService(db)
    try:
        return await svc.get_task(task_id)
    except ValueError:
        return JSONResponse({"detail": "Task not found"}, status_code=404)


@router.post("/tasks/{task_id}/retry")
async def retry_task(task_id: str, db: AsyncSession = Depends(get_db)):
    """Retry a failed task."""
    svc = TaskService(db)
    try:
        await svc.retry_task(task_id)
        return {"status": "retrying", "id": task_id}
    except ValueError as e:
        return JSONResponse({"detail": str(e)}, status_code=400)


@router.post("/tasks/{task_id}/cancel")
async def cancel_task(task_id: str, db: AsyncSession = Depends(get_db)):
    """Cancel a pending or processing task."""
    svc = TaskService(db)
    try:
        await svc.cancel_task(task_id)
        return {"status": "cancelled", "id": task_id}
    except ValueError as e:
        return JSONResponse({"detail": str(e)}, status_code=400)


@router.get("/tasks/{task_id}/download")
async def download_task(task_id: str, db: AsyncSession = Depends(get_db)):
    """Get download URL for a completed task's video."""
    svc = TaskService(db)
    try:
        task = await svc.get_task(task_id)
        if not task.final_video_url:
            return JSONResponse({"detail": "Video not ready for download"}, status_code=404)
        return {"download_url": task.final_video_url, "filename": f"{task.name}.mp4"}
    except ValueError:
        return JSONResponse({"detail": "Task not found"}, status_code=404)
```

- [ ] **Step 2: Register router in main.py**

Add to `backend/app/main.py`:

Import line (after existing api imports):
```python
from app.api import scripts, tts, avatars, videos, batches, assets, tasks
```

Router registration (after existing include_router lines):
```python
app.include_router(tasks.router, prefix="/api/v1")
```

Also add seed data call in lifespan startup (after database connection OK log):
```python
    from app.database import async_session
    from app.services.task_service import TaskService
    async with async_session() as db:
        svc = TaskService(db)
        n = await svc.seed_demo_data()
        if n:
            logger.info("Seeded %d demo tasks for development", n)
```

- [ ] **Step 3: Commit**

```bash
git add backend/app/api/tasks.py backend/app/main.py
git commit -m "feat(task): add /api/v1/tasks endpoints with seed data"
```

---

### Task 4: Frontend — API types and functions

**Files:**
- Modify: `src/lib/api.ts`

- [ ] **Step 1: Append task types and API functions to api.ts**

Append the following to `src/lib/api.ts`:

```typescript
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
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/api.ts
git commit -m "feat(task): add task API types, functions, and status helpers"
```

---

### Task 5: Frontend — TaskCenter page

**Files:**
- Create: `src/pages/TaskCenter.tsx`

- [ ] **Step 1: Write the TaskCenter page component**

```typescript
import { useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import CountUp from 'react-countup'
import {
    ClipboardList,
    Search,
    Download,
    RefreshCw,
    X,
    Play,
    Loader2,
    CheckCircle2,
    XCircle,
    Clock,
    Eye,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Input } from '@/components/ui/input'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip'
import {
    Pagination,
    PaginationContent,
    PaginationItem,
} from '@/components/ui/pagination'
import { toast } from 'sonner'
import {
    listTasks,
    retryTask,
    cancelTask,
    normalizeTaskStatus,
    taskStatusLabel,
} from '@/lib/api'
import type { TaskItem, TaskListResult } from '@/lib/api'

/* ------------------------------------------------------------------ */
/*  Animation variants                                                */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/*  Status helpers                                                     */
/* ------------------------------------------------------------------ */

const statusFilterTabs = [
    { key: '', label: '全部' },
    { key: 'pending', label: '待处理' },
    { key: 'processing', label: '进行中' },
    { key: 'completed', label: '已完成' },
    { key: 'failed', label: '失败' },
] as const

const typeFilters = [
    { key: '', label: '全部类型' },
    { key: 'single', label: '单条生成' },
    { key: 'batch', label: '批量生成' },
] as const

function StatusBadge({ status }: { status: string }) {
    const normalized = normalizeTaskStatus(status)
    const label = taskStatusLabel[status] || status
    const variants: Record<string, string> = {
        pending: 'bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-50',
        processing: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-50',
        completed: 'bg-green-50 text-green-700 border-green-200 hover:bg-green-50',
        failed: 'bg-red-50 text-red-700 border-red-200 hover:bg-red-50',
    }
    const icons: Record<string, React.ReactNode> = {
        pending: <Clock className="w-3 h-3 mr-1" />,
        processing: <Loader2 className="w-3 h-3 mr-1 animate-spin" />,
        completed: <CheckCircle2 className="w-3 h-3 mr-1" />,
        failed: <XCircle className="w-3 h-3 mr-1" />,
    }
    return (
        <Badge variant="outline" className={`gap-1 text-xs ${variants[normalized] || ''}`}>
            {icons[normalized]}
            {label}
        </Badge>
    )
}

function formatRelativeTime(dateStr: string | null): string {
    if (!dateStr) return '-'
    const now = Date.now()
    const dt = new Date(dateStr).getTime()
    const diff = now - dt
    if (diff < 60000) return '刚刚'
    const minutes = Math.floor(diff / 60000)
    if (minutes < 60) return `${minutes}分钟前`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}小时前`
    const days = Math.floor(hours / 24)
    if (days < 30) return `${days}天前`
    return new Date(dateStr).toLocaleDateString('zh-CN')
}

function formatDuration(ms: number | null): string {
    if (!ms) return '-'
    const seconds = Math.floor(ms / 1000)
    if (seconds < 60) return `${seconds}s`
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes}m${secs}s`
}

/* ------------------------------------------------------------------ */
/*  Preview Dialog                                                     */
/* ------------------------------------------------------------------ */

function PreviewDialog({
    open,
    onClose,
    task,
}: {
    open: boolean
    onClose: () => void
    task: TaskItem | null
}) {
    if (!task) return null
    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-3xl">
                <DialogHeader>
                    <DialogTitle className="text-lg font-semibold">{task.name}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="aspect-video bg-black rounded-lg flex items-center justify-center overflow-hidden">
                        {task.final_video_url ? (
                            <video
                                src={task.final_video_url}
                                controls
                                className="w-full h-full"
                                poster={task.cover_image_url || undefined}
                            >
                                您的浏览器不支持视频播放
                            </video>
                        ) : (
                            <div className="text-neutral-400 text-sm flex flex-col items-center gap-2">
                                <Play className="w-10 h-10" />
                                <span>视频暂未生成</span>
                            </div>
                        )}
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                            <span className="text-neutral-500">状态</span>
                            <p><StatusBadge status={task.status} /></p>
                        </div>
                        <div>
                            <span className="text-neutral-500">类型</span>
                            <p className="text-neutral-900">{task.type === 'batch' ? '批量生成' : '单条生成'}</p>
                        </div>
                        <div>
                            <span className="text-neutral-500">创建时间</span>
                            <p className="text-neutral-900">{task.created_at ? new Date(task.created_at).toLocaleString('zh-CN') : '-'}</p>
                        </div>
                        <div>
                            <span className="text-neutral-500">耗时</span>
                            <p className="text-neutral-900">{formatDuration(task.latency_ms)}</p>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}

/* ------------------------------------------------------------------ */
/*  Main Page                                                          */
/* ------------------------------------------------------------------ */

export default function TaskCenter() {
    const [data, setData] = useState<TaskListResult | null>(null)
    const [loading, setLoading] = useState(true)
    const [page, setPage] = useState(1)
    const [statusFilter, setStatusFilter] = useState('')
    const [typeFilter, setTypeFilter] = useState('')
    const [search, setSearch] = useState('')
    const [searchInput, setSearchInput] = useState('')
    const [previewTask, setPreviewTask] = useState<TaskItem | null>(null)
    const [previewOpen, setPreviewOpen] = useState(false)

    const fetchTasks = useCallback(async () => {
        setLoading(true)
        try {
            const result = await listTasks(page, 20, statusFilter, typeFilter, search)
            setData(result)
        } catch (err: any) {
            toast.error(err.message || '加载任务列表失败')
        } finally {
            setLoading(false)
        }
    }, [page, statusFilter, typeFilter, search])

    useEffect(() => {
        fetchTasks()
    }, [fetchTasks])

    // Auto-refresh every 10s when there are processing tasks
    useEffect(() => {
        const hasProcessing = data?.items.some(
            (t) => normalizeTaskStatus(t.status) === 'processing'
        )
        if (!hasProcessing) return
        const timer = setInterval(fetchTasks, 10000)
        return () => clearInterval(timer)
    }, [data, fetchTasks])

    const handleRetry = async (taskId: string) => {
        try {
            await retryTask(taskId)
            toast.success('已重新提交任务')
            fetchTasks()
        } catch (err: any) {
            toast.error(err.message || '重试失败')
        }
    }

    const handleCancel = async (taskId: string) => {
        try {
            await cancelTask(taskId)
            toast.success('已取消任务')
            fetchTasks()
        } catch (err: any) {
            toast.error(err.message || '取消失败')
        }
    }

    const handleSearch = () => {
        setPage(1)
        setSearch(searchInput)
    }

    const handleSearchKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') handleSearch()
    }

    // Compute stats
    const stats = {
        all: data?.total || 0,
        processing: data?.items.filter((t) => normalizeTaskStatus(t.status) === 'processing').length || 0,
        completed: data?.items.filter((t) => normalizeTaskStatus(t.status) === 'completed').length || 0,
        failed: data?.items.filter((t) => normalizeTaskStatus(t.status) === 'failed').length || 0,
    }

    // If count from total doesn't match filtered results, approximate stats from total
    // For simple display, use filtered items counts

    const totalPages = Math.max(1, Math.ceil((data?.total || 0) / 20))

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Page header */}
            <motion.div
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                custom={0}
                className="flex items-center gap-3"
            >
                <div className="p-2 bg-purple-50 rounded-lg">
                    <ClipboardList className="w-6 h-6 text-accent-purple" />
                </div>
                <div>
                    <h1 className="text-2xl font-semibold text-neutral-900">任务中心</h1>
                    <p className="text-sm text-neutral-500 mt-0.5">
                        统一管理和查看所有视频生成任务的进度、结果
                    </p>
                </div>
            </motion.div>

            {/* Stats cards */}
            <motion.div
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            >
                {[
                    { label: '全部任务', value: stats.all, color: 'text-neutral-900', bg: 'bg-white' },
                    { label: '进行中', value: stats.processing, color: 'text-blue-600', bg: 'bg-blue-50' },
                    { label: '已完成', value: stats.completed, color: 'text-green-600', bg: 'bg-green-50' },
                    { label: '失败', value: stats.failed, color: 'text-red-600', bg: 'bg-red-50' },
                ].map((item, i) => (
                    <motion.div key={item.label} variants={fadeUp} custom={i + 1}>
                        <Card className="border-0 shadow-sm">
                            <CardContent className="p-5">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm text-neutral-500">{item.label}</p>
                                        <p className={`text-3xl font-bold mt-1 ${item.color}`}>
                                            <CountUp end={item.value} duration={1} separator="," />
                                        </p>
                                    </div>
                                    <div className={`w-10 h-10 rounded-full ${item.bg} flex items-center justify-center`}>
                                        {item.label === '全部任务' && <ClipboardList className={`w-5 h-5 ${item.color}`} />}
                                        {item.label === '进行中' && <Loader2 className={`w-5 h-5 ${item.color} animate-spin`} />}
                                        {item.label === '已完成' && <CheckCircle2 className={`w-5 h-5 ${item.color}`} />}
                                        {item.label === '失败' && <XCircle className={`w-5 h-5 ${item.color}`} />}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>
                ))}
            </motion.div>

            {/* Filters */}
            <motion.div
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                custom={2}
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
                {/* Status tabs */}
                <div className="flex gap-1 bg-neutral-100 rounded-lg p-1">
                    {statusFilterTabs.map((tab) => (
                        <button
                            key={tab.key}
                            onClick={() => {
                                setStatusFilter(tab.key)
                                setPage(1)
                            }}
                            className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                                statusFilter === tab.key
                                    ? 'bg-white text-neutral-900 shadow-sm font-medium'
                                    : 'text-neutral-500 hover:text-neutral-700'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Search + type filter */}
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                        <Input
                            placeholder="搜索任务名称..."
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            onKeyDown={handleSearchKeyDown}
                            className="pl-9 pr-8 h-9 text-sm"
                        />
                        {searchInput && (
                            <button
                                onClick={() => { setSearchInput(''); setSearch(''); setPage(1) }}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                    <Select
                        value={typeFilter}
                        onValueChange={(v) => { setTypeFilter(v); setPage(1) }}
                    >
                        <SelectTrigger className="w-28 h-9 text-sm">
                            <SelectValue placeholder="类型" />
                        </SelectTrigger>
                        <SelectContent>
                            {typeFilters.map((f) => (
                                <SelectItem key={f.key} value={f.key}>
                                    {f.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={fetchTasks}
                        disabled={loading}
                        className="h-9"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </Button>
                </div>
            </motion.div>

            {/* Task table */}
            <motion.div
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                custom={3}
            >
                <Card className="border-0 shadow-sm">
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-neutral-50 hover:bg-neutral-50">
                                    <TableHead className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                                        任务名称
                                    </TableHead>
                                    <TableHead className="text-xs font-semibold text-neutral-500 uppercase tracking-wider w-24">
                                        类型
                                    </TableHead>
                                    <TableHead className="text-xs font-semibold text-neutral-500 uppercase tracking-wider w-40">
                                        状态
                                    </TableHead>
                                    <TableHead className="text-xs font-semibold text-neutral-500 uppercase tracking-wider w-32">
                                        创建时间
                                    </TableHead>
                                    <TableHead className="text-xs font-semibold text-neutral-500 uppercase tracking-wider w-20">
                                        耗时
                                    </TableHead>
                                    <TableHead className="text-xs font-semibold text-neutral-500 uppercase tracking-wider w-32">
                                        操作
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading && !data ? (
                                    Array.from({ length: 5 }).map((_, i) => (
                                        <TableRow key={i}>
                                            {Array.from({ length: 6 }).map((_, j) => (
                                                <TableCell key={j}>
                                                    <div className="h-4 bg-neutral-100 rounded animate-pulse" />
                                                </TableCell>
                                            ))}
                                        </TableRow>
                                    ))
                                ) : data?.items.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="text-center py-12">
                                            <div className="flex flex-col items-center gap-2 text-neutral-400">
                                                <ClipboardList className="w-10 h-10" />
                                                <p className="text-sm">暂无任务数据</p>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    data?.items.map((task) => {
                                        const normalized = normalizeTaskStatus(task.status)
                                        return (
                                            <TableRow key={task.id} className="group">
                                                <TableCell>
                                                    <div className="flex flex-col">
                                                        <span className="font-medium text-neutral-900 text-sm">
                                                            {task.name}
                                                        </span>
                                                        {task.batch_name && (
                                                            <span className="text-xs text-neutral-400">
                                                                {task.batch_name}
                                                            </span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary" className="text-xs font-normal">
                                                        {task.type === 'batch' ? '批量' : '单条'}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex flex-col gap-1 min-w-0">
                                                        <StatusBadge status={task.status} />
                                                        {normalized === 'processing' && (
                                                            <Progress
                                                                value={task.progress}
                                                                className="h-1.5 w-full max-w-32"
                                                            />
                                                        )}
                                                        {normalized === 'failed' && task.error_message && (
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <span className="text-xs text-red-500 truncate cursor-help">
                                                                        {task.error_message}
                                                                    </span>
                                                                </TooltipTrigger>
                                                                <TooltipContent>
                                                                    <p className="max-w-xs text-xs">{task.error_message}</p>
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-sm text-neutral-500">
                                                    {formatRelativeTime(task.created_at)}
                                                </TableCell>
                                                <TableCell className="text-sm text-neutral-500">
                                                    {formatDuration(task.latency_ms)}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-1">
                                                        {(normalized === 'completed' || normalized === 'processing') && (
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8"
                                                                        onClick={() => {
                                                                            setPreviewTask(task)
                                                                            setPreviewOpen(true)
                                                                        }}
                                                                    >
                                                                        <Eye className="w-4 h-4" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>预览</TooltipContent>
                                                            </Tooltip>
                                                        )}
                                                        {normalized === 'completed' && (
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8"
                                                                        onClick={() =>
                                                                            toast.info('下载功能：视频文件暂为mock数据')
                                                                        }
                                                                    >
                                                                        <Download className="w-4 h-4" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>下载</TooltipContent>
                                                            </Tooltip>
                                                        )}
                                                        {normalized === 'failed' && (
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8 text-amber-600"
                                                                        onClick={() => handleRetry(task.id)}
                                                                    >
                                                                        <RefreshCw className="w-4 h-4" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>重试</TooltipContent>
                                                            </Tooltip>
                                                        )}
                                                        {(normalized === 'pending' || normalized === 'processing') && (
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8 text-red-500"
                                                                        onClick={() => handleCancel(task.id)}
                                                                    >
                                                                        <X className="w-4 h-4" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>取消</TooltipContent>
                                                            </Tooltip>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        )
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-between px-6 py-4 border-t border-neutral-100">
                            <p className="text-sm text-neutral-500">
                                共 {data?.total || 0} 条任务
                            </p>
                            <Pagination>
                                <PaginationContent>
                                    <PaginationItem>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setPage(Math.max(1, page - 1))}
                                            disabled={page <= 1}
                                        >
                                            <ChevronLeft className="w-4 h-4 mr-1" />
                                            上一页
                                        </Button>
                                    </PaginationItem>
                                    <span className="px-4 text-sm text-neutral-500">
                                        {page} / {totalPages}
                                    </span>
                                    <PaginationItem>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setPage(Math.min(totalPages, page + 1))}
                                            disabled={page >= totalPages}
                                        >
                                            下一页
                                            <ChevronRight className="w-4 h-4 ml-1" />
                                        </Button>
                                    </PaginationItem>
                                </PaginationContent>
                            </Pagination>
                        </div>
                    )}
                </Card>
            </motion.div>

            {/* Preview dialog */}
            <PreviewDialog
                open={previewOpen}
                onClose={() => setPreviewOpen(false)}
                task={previewTask}
            />
        </div>
    )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/TaskCenter.tsx
git commit -m "feat(task): add TaskCenter page with stats, filters, table, and preview"
```

---

### Task 6: Frontend — Route and sidebar integration

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/Sidebar.tsx`

- [ ] **Step 1: Add route in App.tsx**

Add import after existing page imports:
```typescript
import TaskCenter from './pages/TaskCenter'
```

Add route inside Layout group (before closing `</Route>`):
```typescript
<Route path="/task-center" element={<TaskCenter />} />
```

Full routes block becomes:
```typescript
<Route element={<Layout />}>
  <Route path="/dashboard" element={<Dashboard />} />
  <Route path="/script-studio" element={<ScriptStudio />} />
  <Route path="/video-creation" element={<VideoCreation />} />
  <Route path="/batch-jobs" element={<BatchJobs />} />
  <Route path="/assets" element={<AssetLibrary />} />
  <Route path="/task-center" element={<TaskCenter />} />
</Route>
```

- [ ] **Step 2: Add sidebar item**

In `src/components/Sidebar.tsx`, add `ClipboardList` to the lucide-react imports:
```typescript
import {
  LayoutDashboard,
  FileText,
  Video,
  Layers,
  Image,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Crown,
} from 'lucide-react'
```

Add item to `sidebarItems` array (after assets entry):
```typescript
{ to: '/task-center', icon: ClipboardList, label: '任务中心' },
```

Full sidebarItems:
```typescript
const sidebarItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: '工作台' },
  { to: '/script-studio', icon: FileText, label: 'AI脚本' },
  { to: '/video-creation', icon: Video, label: '视频制作' },
  { to: '/batch-jobs', icon: Layers, label: '批量生成' },
  { to: '/assets', icon: Image, label: '素材库' },
  { to: '/task-center', icon: ClipboardList, label: '任务中心' },
]
```

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx src/components/Sidebar.tsx
git commit -m "feat(task): add /task-center route and sidebar navigation"
```

---

### Task 7: Verify end-to-end

**Files:** None (verification only)

- [ ] **Step 1: Verify backend API**

Run: `curl -s http://localhost:8000/api/v1/tasks?limit=3 | python -c "import sys,json; d=json.load(sys.stdin); print(f'Total: {d[\"total\"]}, Items: {len(d[\"items\"])}')"`
Expected: `Total: 20, Items: 3`

- [ ] **Step 2: Verify frontend builds**

Run: `cd D:/Desktop/ai-spokesperson-code/ai-spokesperson-platform && npx tsc --noEmit --project tsconfig.app.json 2>&1 | head -30`
Expected: No type errors related to TaskCenter

- [ ] **Step 3: Open frontend and navigate to task center**

Open `http://localhost:3001/#/task-center` in browser, verify:
- Page loads with stats cards showing counts
- Task table displays with correct status badges
- Filter tabs work (全部/待处理/进行中/已完成/失败)
- Type filter works (全部类型/单条生成/批量生成)
- Search works
- Preview dialog opens for completed tasks
- Retry/Cancel buttons work with toast feedback
- Pagination navigation works
- Auto-refresh runs when processing tasks exist
```
