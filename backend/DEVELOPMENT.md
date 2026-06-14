# Backend Development Environment

> Setup completed & verified 2026-06-10 | V0.1 后端工程初始化

## Quick Start

```bash
cd backend

# 1. Start infrastructure (PostgreSQL + Redis + MinIO)
make up

# 2. Apply database migrations
make migrate

# 3. Start API server
make dev           # → http://localhost:18889
```

## Services

| Service | Container | Port | Notes |
|---------|-----------|------|-------|
| PostgreSQL 15 | `ai-video-postgres` | 5432 | postgres/1qaz2wsx, db: ai_video |
| Redis 7 | `ai-video-redis` | 6379 | broker on /1, result backend on /2 |
| MinIO | `ai-video-minio` | 9000/9001 | Console on 9001, minioadmin/minioadmin |

## Database

**Connection string:** `postgresql+asyncpg://postgres:1qaz2wsx@localhost:5432/ai_video`

**Tables (7):** users, workspaces, scripts, video_jobs, batch_jobs, assets, alembic_version

**Migrations:** Alembic (revision `1511beb12211`)

```bash
make migrate       # alembic upgrade head
make mm msg="..."  # alembic revision --autogenerate
```

## API Endpoints

28 routes under `/api/v1`, all stubs (raise NotImplementedError):

| Router | Endpoints |
|--------|-----------|
| `/scripts` | generate, history, detail, favorite, delete, templates |
| `/tts` | synthesize, voices, preview, delete |
| `/avatars` | list, detail, preview; avatar-videos create/query |
| `/videos` | compose, detail, download |
| `/batches` | create, list, detail, cancel, retry |
| `/assets` | upload, list, detail, delete |

Health check: `GET /health` → `{"status":"ok","version":"0.1.0"}`

API docs: `http://localhost:18889/docs` (Swagger), `/redoc`

## Docker Mirror Configuration

Docker Hub mirrors configured in `~/.docker/daemon.json`:

```
docker.m.daocloud.io, dockerproxy.com, dockerhub.timeweb.cloud,
docker.1ms.run, hub.rat.dev
```

All verified working as of 2026-06-10.

## Makefile Commands

```bash
make up        # docker compose up -d
make down      # docker compose down
make dev       # uvicorn with auto-reload on port 18889
make worker    # celery worker (queues: llm, tts, avatar, compute)
make migrate   # alembic upgrade head
make mm        # alembic autogenerate migration
make test      # pytest
```

## Tech Stack

- **API:** FastAPI (Python 3.11) + Uvicorn
- **ORM:** SQLAlchemy 2.0 (async) + Alembic
- **Config:** pydantic-settings (.env)
- **Task Queue:** Celery + Redis
- **Storage:** MinIO (dev) / Aliyun OSS (prod)
- **TTS Providers:** Volcano TTS, ElevenLabs
- **Avatar Providers:** HeyGen, D-ID
- **LLM Providers:** DeepSeek, Qwen
