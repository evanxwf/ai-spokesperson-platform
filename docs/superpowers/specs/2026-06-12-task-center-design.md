# Task Center Page Design

**Plane**: #16 任务中心页面：统一管理视频任务、结果预览与下载
**Date**: 2026-06-12
**Status**: approved

## Overview

统一的任务中心页面，让用户跨批次、跨类型查看和管理所有视频生成任务（单条生成 + 批量任务），支持预览结果和下载视频。

## Architecture

```
Frontend (React + TypeScript)
  TaskCenter.tsx          -- 页面组件
  lib/api.ts              -- API 函数 + 类型定义
  lib/taskData.ts         -- Mock 种子数据 (开发阶段)
  App.tsx                 -- 路由注册 /task-center
  Sidebar.tsx             -- 菜单项新增

Backend (FastAPI + SQLAlchemy)
  app/api/tasks.py        -- /api/v1/tasks 路由
  app/models/task.py      -- Pydantic 请求/响应模型
  app/services/task_service.py -- 业务逻辑 (查询/重试/取消)
  app/main.py             -- 路由注册
```

## Frontend Design

### Route & Navigation

- Route: `/task-center`
- Sidebar icon: `ClipboardList` (lucide-react)
- Label: "任务中心"

### Page Layout

1. **Page header** -- "任务中心" title + subtitle
2. **Stats cards** (4 cards) -- 全部任务 / 进行中 / 已完成 / 失败, using CountUp animation
3. **Filter bar** -- Status tabs (全部/待处理/进行中/已完成/失败) + Search input + Type select (全部/单条生成/批量生成)
4. **Task table** -- Columns: 任务名称, 类型, 状态+进度, 创建时间, 耗时, 操作
5. **Pagination** -- Server-side pagination via shadcn Pagination
6. **Preview dialog** -- shadcn Dialog with `<video>` player for completed tasks
7. **Download** -- Direct download for completed videos

### Interaction

- Completed: "预览" button opens Dialog with video player; "下载" button triggers download
- Failed: Tooltip shows error message on hover; "重试" button
- Processing: Progress bar shown inline; "取消" button
- Pending: "取消" button

### State Management

- `useState` for filters, page, search
- `useEffect` to fetch task list when filters change
- Toast notifications via `sonner` for retry/cancel results

### Follows Existing Patterns

- Same animation variants (`fadeUp`, `staggerContainer`) as Dashboard/BatchJobs
- Same Card/Table/Badge/Tabs shadcn components
- Same page structure with motion.div wrappers
- Same gap/padding/margin conventions

## Backend Design

### API Endpoints

| Method | Path | Query Params | Description |
|--------|------|-------------|-------------|
| GET | /api/v1/tasks | status, type, search, page, limit, sort | List tasks |
| GET | /api/v1/tasks/{id} | - | Single task detail |
| POST | /api/v1/tasks/{id}/retry | - | Retry failed task |
| POST | /api/v1/tasks/{id}/cancel | - | Cancel pending/processing task |
| GET | /api/v1/tasks/{id}/download | - | Download final video |

### GET /api/v1/tasks Response

```json
{
  "items": [{
    "id": "uuid",
    "name": "task name",
    "type": "single",        // "single" | "batch"
    "batch_id": "uuid|null",
    "batch_name": "批量名称",
    "status": "completed",
    "progress": 100.0,
    "script_result": { ... },
    "audio_url": "...",
    "avatar_video_url": "...",
    "subtitle_url": "...",
    "final_video_url": "...",
    "cover_image_url": "...",
    "error_message": null,
    "cost_total": 0.05,
    "latency_ms": 180000,
    "created_at": "ISO8601",
    "completed_at": "ISO8601"
  }],
  "total": 128,
  "page": 1,
  "limit": 20
}
```

### Database

Queries `video_jobs` table directly. No schema changes needed -- the model already supports all required fields.

### Mock Data Strategy

- Seed the database with 20+ `VideoJob` rows on app startup (when env=development)
- Status distribution: pending 5, processing 3, completed 10, failed 2
- Mix of single (batch_id=null) and batch (batch_id=uuid) tasks
- `final_video_url` pointed to MinIO with placeholder paths
- AI calls remain NotImplementedError -- no actual video generation
- Download endpoint returns a placeholder or presigned URL

## File Changes Summary

| Action | File |
|--------|------|
| NEW | `src/pages/TaskCenter.tsx` |
| NEW | `src/lib/taskData.ts` |
| MODIFY | `src/lib/api.ts` |
| MODIFY | `src/App.tsx` |
| MODIFY | `src/components/Sidebar.tsx` |
| NEW | `backend/app/api/tasks.py` |
| NEW | `backend/app/models/task.py` |
| NEW | `backend/app/services/task_service.py` |
| MODIFY | `backend/app/main.py` |
