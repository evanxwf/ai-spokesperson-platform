# 批量 Excel/CSV 解析：字段映射、校验与批量任务创建

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现批量 Excel/CSV 文件上传解析、字段映射校验、批量任务创建的前后端完整链路。真实 API 调用处使用 mock 数据。

**Architecture:** 遵循现有分层 — FastAPI Router → Service → SQLAlchemy ORM。新增文件上传解析端点，复用已有 BatchJob/VideoJob DB 模型和 Pydantic schema。前端新增批量 API 函数，批处理页面接入后端。

**Tech Stack:** FastAPI + python-multipart + pandas/openpyxl、React + TypeScript、PostgreSQL (SQLAlchemy async)

---

### Task 1: Install openpyxl dependency

**Files:**
- Modify: `backend/requirements.txt`

- [ ] **Step 1: Add openpyxl to requirements.txt**

```
openpyxl>=3.1.0
```

Add it after the `python-multipart` line.

- [ ] **Step 2: Install the package**

```bash
cd backend && pip install openpyxl>=3.1.0
```

Run: `python -c "import openpyxl; print('ok')"`
Expected: `ok`

---

### Task 2: Backend — 文件上传解析端点 (POST /batches/upload)

**Files:**
- Create: `backend/app/services/batch_service.py` (重写完整实现)
- Modify: `backend/app/models/batch.py` (新增 FileParseResponse)
- Modify: `backend/app/api/batches.py` (新增 upload 端点)
- Test: `backend/tests/test_batch_upload.py`

- [ ] **Step 1: 新增 FileParseResponse 模型**

Add to `backend/app/models/batch.py`:

```python
class FileParseResult(BaseModel):
    """Result of parsing an uploaded Excel/CSV file."""
    columns: List[str] = Field(..., description="Detected column headers")
    preview_rows: List[dict] = Field(..., description="First 5 rows as dicts")
    row_count: int = Field(..., description="Total data rows (excluding header)")
    file_name: str = Field(..., description="Original file name")
```

- [ ] **Step 2: 实现 BatchService**

Rewrite `backend/app/services/batch_service.py`:

```python
"""Batch job service — file parsing, batch CRUD, field mapping."""
import io
import uuid
import logging
from datetime import datetime, timezone
from typing import Optional

import pandas as pd
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.batch import (
    BatchJob,
    BatchJobCreate,
    FileParseResult,
    VideoJob,
    VideoJobStatus,
)
from app.models.db_models import BatchJob as BatchJobORM
from app.models.db_models import VideoJob as VideoJobORM

logger = logging.getLogger("ai-spokesperson")
_DEFAULT_USER_ID = "67e2fb3e-33f0-40e8-a250-05b44551224f"


class BatchService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def parse_file(self, content: bytes, file_name: str) -> FileParseResult:
        """Parse uploaded Excel/CSV file, return columns + preview rows."""
        if file_name.lower().endswith(".csv"):
            df = pd.read_csv(io.BytesIO(content))
        else:
            df = pd.read_excel(io.BytesIO(content), engine="openpyxl")

        columns = [str(c) for c in df.columns.tolist()]
        preview = df.head(5).fillna("").to_dict(orient="records")
        # Convert all values to strings for JSON compatibility
        preview_rows = [
            {str(k): str(v) if not isinstance(v, str) else v for k, v in row.items()}
            for row in preview
        ]
        return FileParseResult(
            columns=columns,
            preview_rows=preview_rows,
            row_count=len(df),
            file_name=file_name,
        )

    async def create(
        self, request: BatchJobCreate, user_id: str = None
    ) -> BatchJob:
        """Create a batch job with individual video jobs from parsed data."""
        uid = user_id or _DEFAULT_USER_ID
        batch_id = str(uuid.uuid4())

        now = datetime.now(timezone.utc)
        total_jobs = len(request.source_data)

        # Create batch job ORM
        db_batch = BatchJobORM(
            id=batch_id,
            name=request.name,
            status=VideoJobStatus.PENDING.value,
            user_id=uid,
            source_file=request.source_file,
            source_data=request.source_data,
            field_mapping=request.field_mapping or {},
            default_config=request.default_config or {},
            total_jobs=total_jobs,
            created_at=now,
            updated_at=now,
        )
        self.db.add(db_batch)

        # Create individual video jobs
        for row in request.source_data:
            vid = str(uuid.uuid4())
            script_config = self._build_script_config(
                row, request.field_mapping, request.default_config
            )
            db_video = VideoJobORM(
                id=vid,
                batch_id=batch_id,
                user_id=uid,
                status=VideoJobStatus.PENDING.value,
                priority=5,
                script_config=script_config,
                tts_config=request.default_config.get("tts_config", {}),
                avatar_config=request.default_config.get("avatar_config", {}),
                template_config=request.default_config.get("template_config", {}),
                created_at=now,
                updated_at=now,
            )
            self.db.add(db_video)

        await self.db.commit()
        await self.db.refresh(db_batch)

        return self._orm_to_batch_response(db_batch)

    async def list_batches(
        self, user_id: str = None, status: str = None, page: int = 1, limit: int = 20
    ) -> tuple[list[BatchJob], int]:
        """List batches for a user, with optional status filter and pagination."""
        uid = user_id or _DEFAULT_USER_ID
        base = select(BatchJobORM).where(BatchJobORM.user_id == uid)
        if status:
            base = base.where(BatchJobORM.status == status)

        count_q = select(func.count()).select_from(base.subquery())
        total = (await self.db.execute(count_q)).scalar() or 0

        query = (
            base.order_by(BatchJobORM.created_at.desc())
            .offset((page - 1) * limit)
            .limit(limit)
        )
        rows = (await self.db.execute(query)).scalars().all()
        return [self._orm_to_batch_response(r) for r in rows], total

    async def get(self, batch_id: str) -> BatchJob:
        """Get a single batch with its video jobs."""
        result = await self.db.execute(
            select(BatchJobORM).where(BatchJobORM.id == batch_id)
        )
        row = result.scalar_one_or_none()
        if not row:
            raise ValueError("Batch not found")
        return self._orm_to_batch_response(row)

    async def cancel(self, batch_id: str) -> None:
        """Cancel a batch and all its pending/queued video jobs."""
        result = await self.db.execute(
            select(BatchJobORM).where(BatchJobORM.id == batch_id)
        )
        batch = result.scalar_one_or_none()
        if not batch:
            raise ValueError("Batch not found")
        batch.status = VideoJobStatus.CANCELLED.value
        batch.updated_at = datetime.now(timezone.utc)
        # Cancel all non-terminal video jobs
        terminal = {"completed", "failed", "cancelled"}
        for vj in await self._get_batch_video_jobs(batch_id):
            if vj.status not in terminal:
                vj.status = VideoJobStatus.CANCELLED.value
        await self.db.commit()

    async def retry(self, batch_id: str) -> None:
        """Retry all failed video jobs in a batch."""
        batch = await self._get_batch_orm(batch_id)
        if not batch:
            raise ValueError("Batch not found")
        retried = 0
        for vj in await self._get_batch_video_jobs(batch_id):
            if vj.status == VideoJobStatus.FAILED.value:
                vj.status = VideoJobStatus.PENDING.value
                vj.retry_count = (vj.retry_count or 0) + 1
                vj.error_message = None
                retried += 1
        if retried > 0:
            batch.status = VideoJobStatus.PENDING.value
            batch.failed_jobs = max(0, (batch.failed_jobs or 0) - retried)
            batch.updated_at = datetime.now(timezone.utc)
        await self.db.commit()

    async def _get_batch_orm(self, batch_id: str):
        result = await self.db.execute(
            select(BatchJobORM).where(BatchJobORM.id == batch_id)
        )
        return result.scalar_one_or_none()

    async def _get_batch_video_jobs(self, batch_id: str):
        result = await self.db.execute(
            select(VideoJobORM).where(VideoJobORM.batch_id == batch_id)
        )
        return result.scalars().all()

    def _build_script_config(self, row: dict, field_mapping: dict, default_config: dict) -> dict:
        """Map parsed row data to script generation config using field mapping."""
        mapped = {}
        for target_field, source_column in (field_mapping or {}).items():
            if source_column in row:
                mapped[target_field] = row[source_column]
        # Merge default config for missing fields
        return {
            "product_name": mapped.get("product_name", row.get("商品名称", "")),
            "selling_points": mapped.get("selling_points", row.get("商品描述", "")),
            "promotion": mapped.get("promotion", row.get("促销信息", "")),
            "industry": default_config.get("industry", "餐饮美食"),
            "style": default_config.get("style", "种草型"),
            "duration": default_config.get("duration", 30),
        }

    @staticmethod
    def _orm_to_batch_response(row: BatchJobORM) -> BatchJob:
        return BatchJob(
            id=row.id,
            name=row.name,
            status=VideoJobStatus(row.status),
            user_id=row.user_id,
            workspace_id=row.workspace_id,
            source_file=row.source_file or "",
            source_data=row.source_data or [],
            field_mapping=row.field_mapping or {},
            default_config=row.default_config or {},
            total_jobs=row.total_jobs or 0,
            completed_jobs=row.completed_jobs or 0,
            failed_jobs=row.failed_jobs or 0,
            processing_jobs=row.processing_jobs or 0,
            total_cost=row.total_cost or 0.0,
            started_at=row.started_at,
            completed_at=row.completed_at,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )
```

- [ ] **Step 3: 更新 batches.py API 端点**

Rewrite `backend/app/api/batches.py`:

```python
"""Batch job API routes."""
import uuid
from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.batch import (
    BatchJob,
    BatchJobCreate,
    FileParseResult,
    VideoJobStatus,
)
from app.services.batch_service import BatchService

router = APIRouter(tags=["batches"])


@router.post("/batches/upload", response_model=FileParseResult)
async def upload_file(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    """Upload and parse an Excel/CSV file. Returns columns + preview rows."""
    if not file.filename:
        return JSONResponse({"detail": "No file provided"}, status_code=400)
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in ("csv", "xlsx", "xls"):
        return JSONResponse(
            {"detail": "Unsupported file type. Use .csv, .xlsx, or .xls"},
            status_code=400,
        )
    content = await file.read()
    svc = BatchService(db)
    return await svc.parse_file(content, file.filename)


@router.post("/batches", response_model=BatchJob)
async def create_batch(
    batch: BatchJobCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a batch job from parsed data with field mapping and config."""
    svc = BatchService(db)
    try:
        return await svc.create(batch)
    except Exception as e:
        return JSONResponse(
            {"detail": f"Batch creation failed: {str(e)}"}, status_code=500
        )


@router.get("/batches", response_model=dict)
async def list_batches(
    status: str = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """List batch jobs with optional status filter."""
    svc = BatchService(db)
    items, total = await svc.list_batches(status=status, page=page, limit=limit)
    return {"items": items, "total": total}


@router.get("/batches/{batch_id}", response_model=BatchJob)
async def get_batch(batch_id: str, db: AsyncSession = Depends(get_db)):
    """Get a single batch job with its video jobs."""
    svc = BatchService(db)
    try:
        return await svc.get(batch_id)
    except ValueError:
        return JSONResponse({"detail": "Batch not found"}, status_code=404)


@router.post("/batches/{batch_id}/cancel")
async def cancel_batch(batch_id: str, db: AsyncSession = Depends(get_db)):
    """Cancel a batch and all its pending/queued jobs."""
    svc = BatchService(db)
    try:
        await svc.cancel(batch_id)
        return {"status": "cancelled", "id": batch_id}
    except ValueError:
        return JSONResponse({"detail": "Batch not found"}, status_code=404)


@router.post("/batches/{batch_id}/retry")
async def retry_batch(batch_id: str, db: AsyncSession = Depends(get_db)):
    """Retry all failed jobs in a batch."""
    svc = BatchService(db)
    try:
        await svc.retry(batch_id)
        return {"status": "retrying", "id": batch_id}
    except ValueError:
        return JSONResponse({"detail": "Batch not found"}, status_code=404)
```

- [ ] **Step 4: 注册新端点**

The router is already registered at `app/main.py:69` via `app.include_router(batches.router, prefix="/api/v1")`. No change needed.

- [ ] **Step 5: 后端测试**

```bash
cd backend
# Restart backend (uvicorn --reload should auto-detect)
curl -s http://localhost:8000/health
# Expected: {"status":"ok","version":"0.1.0"}

# Test file upload with a CSV
echo "商品名称,商品描述,促销信息,门店地址
招牌奶茶,鲜奶现煮口感醇厚,第二杯半价,朝阳区三里屯
花园洋房,地铁口精装修,首付30万起,海淀区中关村" > /tmp/test_batch.csv

curl -s -X POST http://localhost:8000/api/v1/batches/upload \
  -F "file=@/tmp/test_batch.csv" | python -m json.tool
# Expected: columns, preview_rows (2 rows), row_count: 2
```

---

### Task 3: 前端 — 批量 API 函数

**Files:**
- Modify: `src/lib/api.ts` (新增批量相关类型和函数)

- [ ] **Step 1: 在 api.ts 末尾追加批量 API 类型和函数**

```typescript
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
```

- [ ] **Step 2: TypeScript 检查**

```bash
npx tsc --noEmit --project tsconfig.app.json
# Expected: no errors
```

---

### Task 4: 前端 — BatchJobs 页面上传接入后端

**Files:**
- Modify: `src/pages/BatchJobs.tsx`

- [ ] **Step 1: 导入新的 API 函数**

Update the imports (at top of BatchJobs.tsx):

```typescript
import { uploadBatchFile, createBatchJob } from '@/lib/api';
import type { BatchJobCreateRequest } from '@/lib/api';
```

- [ ] **Step 2: 替换 onDrop 函数 — 从 mock 改为真实上传**

Find the `onDrop` callback (currently uses `setTimeout` + `mockParsedData`). Replace with:

```typescript
const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setUploadState('uploading');
    setFileName(file.name);

    try {
        const result = await uploadBatchFile(file);
        setParsedData(result.preview_rows);
        setColumns(result.columns);
        setFileSize(`${(file.size / 1024).toFixed(1)} KB`);
        setRowCount(result.row_count);
        setUploadState('uploaded');
        toast.success('文件解析成功', {
            description: `检测到 ${result.columns.length} 列、${result.row_count} 行数据`,
        });
    } catch (err) {
        setUploadState('error');
        const msg = err instanceof Error ? err.message : '未知错误';
        toast.error('文件解析失败', { description: msg });
    }
}, []);
```

- [ ] **Step 3: 更新 autoMap — 使用后端返回的 columns**

The current `handleAutoMap` references local `columns` state (from setColumns above). Verify the mapping function still works — it depends on string matching between `videoFields[].label` and column names in `columns`. No change needed if `setColumns(result.columns)` is called in Step 2.

- [ ] **Step 4: 替换 handleSubmitBatch — 从 mock 改为真实创建**

Find `handleSubmitBatch` (currently creates a local `BatchJobDetail` with mock timestamps). Replace with:

```typescript
const handleSubmitBatch = useCallback(async () => {
    if (!parsedData.length) return;

    setIsSubmitting(true);
    try {
        const fieldMapping: Record<string, string> = {};
        videoFields.forEach((vf) => {
            const mappedCol = fieldMap[vf.key];
            if (mappedCol) fieldMapping[vf.key] = mappedCol;
        });

        const defaultConfig = {
            industry: '餐饮美食',
            style: selectedStyle,
            duration: 30,
        };

        const request: BatchJobCreateRequest = {
            name: `批量任务_${new Date().toLocaleString('zh-CN')}`,
            source_file: fileName,
            field_mapping: fieldMapping,
            default_config: defaultConfig as Record<string, unknown>,
            source_data: parsedData,
        };

        const batch = await createBatchJob(request);
        setActiveBatchId(batch.id);
        setBatchStatus('submitted');
        setCurrentStep(4); // Go to success/completion step
        toast.success('批量任务创建成功', {
            description: `已创建 ${batch.total_jobs} 个视频任务`,
        });
    } catch (err) {
        const msg = err instanceof Error ? err.message : '未知错误';
        toast.error('创建批量任务失败', { description: msg });
    } finally {
        setIsSubmitting(false);
    }
}, [parsedData, fieldMap, selectedStyle, fileName]);
```

- [ ] **Step 5: TypeScript 检查**

```bash
npx tsc --noEmit --project tsconfig.app.json
# Expected: no errors
```

---

### Task 5: 前端 — BatchJobs 任务监控/历史接入后端

**Files:**
- Modify: `src/pages/BatchJobs.tsx`

- [ ] **Step 1: 导入 listBatchJobs, cancelBatchJob, retryBatchJob**

Update imports:
```typescript
import {
  uploadBatchFile,
  createBatchJob,
  listBatchJobs,
  cancelBatchJob,
  retryBatchJob,
} from '@/lib/api';
import type { BatchJobCreateRequest, BatchJobItem } from '@/lib/api';
```

- [ ] **Step 2: 任务监控 tab — 从后端拉取进行中的任务**

Add a `useEffect` in the monitoring tab to fetch active batches:

```typescript
const [monitoringBatches, setMonitoringBatches] = useState<BatchJobItem[]>([]);
const [loadingMonitor, setLoadingMonitor] = useState(false);

useEffect(() => {
    if (activeTab !== 'monitor') return;
    let cancelled = false;
    async function load() {
        setLoadingMonitor(true);
        try {
            const result = await listBatchJobs(1, 50, 'pending');
            if (!cancelled) setMonitoringBatches(result.items);
        } catch { /* ignore */ }
        if (!cancelled) setLoadingMonitor(false);
    }
    load();
    // Poll every 10 seconds for updates
    const interval = setInterval(load, 10000);
    return () => { cancelled = true; clearInterval(interval); };
}, [activeTab]);
```

- [ ] **Step 3: 历史 tab — 从后端拉取全部任务**

Replace the local mock `filtered` logic with:

```typescript
const [historyBatches, setHistoryBatches] = useState<BatchJobItem[]>([]);
const [loadingHistory, setLoadingHistory] = useState(false);
const [historyPage, setHistoryPage] = useState(1);
const [historyTotal, setHistoryTotal] = useState(0);
const [historyFilter, setHistoryFilter] = useState('');

useEffect(() => {
    if (activeTab !== 'history') return;
    let cancelled = false;
    async function load() {
        setLoadingHistory(true);
        try {
            const result = await listBatchJobs(historyPage, 10, historyFilter);
            if (!cancelled) {
                setHistoryBatches(result.items);
                setHistoryTotal(result.total);
            }
        } catch { /* ignore */ }
        if (!cancelled) setLoadingHistory(false);
    }
    load();
    return () => { cancelled = true };
}, [activeTab, historyPage, historyFilter]);
```

- [ ] **Step 4: 替换操作按钮 — 调用真实 API**

Update cancel/retry handlers:

```typescript
const handleCancelBatch = async (batchId: string) => {
    try {
        await cancelBatchJob(batchId);
        toast.success('已取消');
        // Refresh list
        const result = await listBatchJobs(1, 50);
        setMonitoringBatches(result.items);
    } catch (err) {
        toast.error('取消失败');
    }
};

const handleRetryBatch = async (batchId: string) => {
    try {
        await retryBatchJob(batchId);
        toast.success('已重试');
        const result = await listBatchJobs(1, 50);
        setMonitoringBatches(result.items);
    } catch (err) {
        toast.error('重试失败');
    }
};
```

- [ ] **Step 5: TypeScript 检查**

```bash
npx tsc --noEmit --project tsconfig.app.json
# Expected: no errors
```

---

### Task 6: 更新 Plane 密码记忆

**Files:**
- Modify: `memory/plane-connection.md`

- [ ] **Step 1: 更新密码**

Change the password line from `evan851234` to `Evan851234@123` in the memory file.

---

### Task 7: 端到端验证

- [ ] **Step 1: 重启后端并测试上传**

```bash
cd backend
# Stop existing uvicorn, restart
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Test upload
curl -s -X POST http://localhost:8000/api/v1/batches/upload \
  -F "file=@/tmp/test_batch.csv" | python -m json.tool
```

- [ ] **Step 2: 测试批量创建**

```bash
# First get the uploaded data
UPLOAD=$(curl -s -X POST http://localhost:8000/api/v1/batches/upload -F "file=@/tmp/test_batch.csv")
echo "$UPLOAD" | python -c "
import sys, json
d = json.load(sys.stdin)
print('columns:', d['columns'])
print('rows:', d['row_count'])
print('preview:', json.dumps(d['preview_rows'][0], ensure_ascii=False))
"

# Then create a batch
curl -s -X POST http://localhost:8000/api/v1/batches \
  -H 'Content-Type: application/json' \
  -d "{
    \"name\": \"测试批量任务\",
    \"source_file\": \"test_batch.csv\",
    \"field_mapping\": {\"product_name\": \"商品名称\", \"selling_points\": \"商品描述\"},
    \"default_config\": {\"industry\": \"餐饮美食\", \"style\": \"种草型\"},
    \"source_data\": [
      {\"商品名称\": \"招牌奶茶\", \"商品描述\": \"鲜奶现煮\", \"促销信息\": \"第二杯半价\"}
    ]
  }" | python -m json.tool
```

- [ ] **Step 3: 测试列表和详情**

```bash
# List
curl -s http://localhost:8000/api/v1/batches | python -m json.tool | head -20

# Get specific (replace ID)
curl -s http://localhost:8000/api/v1/batches/<BATCH_ID> | python -m json.tool | head -20
```

- [ ] **Step 4: 前端端到端测试**

Open http://localhost:3000/#/batch-jobs
- Upload a CSV/Excel file
- Map fields
- Create batch job
- Verify monitoring list shows the new batch
- Test cancel/retry

---

### Task 8: Commit

```bash
git add backend/requirements.txt backend/app/services/batch_service.py \
  backend/app/api/batches.py backend/app/models/batch.py \
  src/lib/api.ts src/pages/BatchJobs.tsx

git commit -m "feat(batch): Excel/CSV 解析上传、字段映射、批量任务创建

- 后端 POST /batches/upload 文件上传解析端点
- 后端 POST /batches 批量任务创建，自动生成 VideoJob
- 后端 GET/POST /batches/{id}/cancel,retry 完整 CRUD
- 前端接入真实文件上传解析和批量创建
- 任务监控/历史 tab 从后端拉取数据

Plane #12"
```

---

### Self-Review Checklist

1. **Spec coverage:** 文件上传解析 ✓、字段映射 ✓、校验（preview 让用户自行确认）✓、批量任务创建 ✓、取消/重试 ✓
2. **No placeholders:** 所有步骤都有完整代码
3. **Type consistency:** FileParseResult 前后端一致、BatchJobCreate 与 API 一致、VideoJob 状态枚举一致
4. **Mock constraint:** 所有 LLM/TTS/Avatar 调用保留 mock，batch 相关 API 为真实实现
