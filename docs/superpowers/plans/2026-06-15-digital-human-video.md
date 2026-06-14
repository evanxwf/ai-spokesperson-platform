# 数字人视频生成 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 上传数字人图片 + 口播稿 → CosyVoice 合成音频 → D-ID 驱动 → 生成说话视频，接在「视频 AI 文案解析」结果后。

**Architecture:** 异步管线（asyncio 后台 runner，复用 video-analysis 模式）：CosyVoice(DashScope) 合成音频→OSS → D-ID talks(图片+音频)→轮询→视频→转存 OSS。Provider 沿用现有 tts/avatar 抽象（填充桩 + mock），本地无 key 走 mock。

**Tech Stack:** FastAPI · SQLAlchemy(async) · DashScope CosyVoice(`dashscope.audio.tts_v2`) · D-ID talks API(httpx) · OSSStorage(已实现) · pytest。

**前置**：`dashscope`/`oss2`/`httpx` 已装；无新依赖。D-ID 海外服务，需网络可达 `api.d-id.com` + 数据出境（已确认）。

---

## File Structure
```
backend/app/models/db_models.py          修改: 新增 DigitalHumanVideo 表
backend/app/config.py                    修改: D-ID/CosyVoice/护栏常量
backend/app/providers/tts/dashscope.py   新增: CosyVoiceTTS
backend/app/providers/tts/__init__.py    修改: TTSFactory 加 cosyvoice 分支
backend/app/providers/avatar/did.py      填充: DIDProvider 桩
backend/app/providers/avatar/mock.py     新增: MockAvatarProvider
backend/app/providers/avatar/__init__.py 修改: get_avatar_provider() 工厂
backend/app/services/digital_human_service.py  新增: 编排
backend/app/services/digital_human_runner.py   新增: asyncio 后台
backend/app/api/digital_human.py         新增: 3 端点
backend/app/main.py                      修改: 注册 digital_human 路由
backend/tests/test_digital_human.py      新增: 测试
src/lib/api.ts                           修改: 3 个 API 封装
src/components/LinkExtractTab.tsx        修改: 解析结果后加数字人区块
```

---

## Task 1: DigitalHumanVideo 数据模型

**Files:** Modify `backend/app/models/db_models.py`（DownloadCache/VideoAnalysis 之后）；Test `backend/tests/test_digital_human.py`

- [ ] **Step 1: 失败测试**
```python
# backend/tests/test_digital_human.py
from app.models.db_models import DigitalHumanVideo

def test_digital_human_video_columns():
    cols = {c.name for c in DigitalHumanVideo.__table__.columns}
    assert {"id","user_id","source_video_id","image_url","script_text","voice_id",
            "status","audio_url","video_url","did_talk_id","error_message","cost",
            "created_at","updated_at"} <= cols
    assert DigitalHumanVideo.__tablename__ == "digital_human_video"
```
- [ ] **Step 2: 跑测试确认失败** `cd backend && .venv/bin/python -m pytest tests/test_digital_human.py::test_digital_human_video_columns -v` → FAIL ImportError
- [ ] **Step 3: 实现模型**（插入 db_models.py，VideoAnalysis 类之后）
```python
class DigitalHumanVideo(Base):
    __tablename__ = "digital_human_video"
    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    source_video_id = Column(String(19))
    image_url = Column(Text, nullable=False)
    script_text = Column(Text, nullable=False)
    voice_id = Column(String(40), nullable=False)
    status = Column(String(12), nullable=False, default="pending")
    audio_url = Column(Text)
    video_url = Column(Text)
    did_talk_id = Column(String(64))
    error_message = Column(String(500))
    cost = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)
    __table_args__ = (
        CheckConstraint("status IN ('pending','processing','completed','failed')", name="ck_dhv_status"),
        Index("ix_dhv_user_created", "user_id", text("created_at DESC")),
    )
```
- [ ] **Step 4: 跑测试确认通过** → PASS
- [ ] **Step 5: Commit** `git add backend/app/models/db_models.py backend/tests/test_digital_human.py && git commit -m "feat: 新增 digital_human_video 表"`

---

## Task 2: 配置常量

**Files:** Modify `backend/app/config.py`（DID/QWEN 附近）

- [ ] **Step 1: 加常量**
```python
    # --- 数字人视频 ---
    DID_BASE_URL: str = "https://api.d-id.com"
    TTS_MODEL: str = "cosyvoice-v1"
    DEFAULT_TTS_VOICE: str = "longxiaochun"
    DIGITAL_HUMAN_MAX_SCRIPT_LEN: int = 1000
    DIGITAL_HUMAN_IMAGE_MAX_MB: int = 10
    DID_MAX_WAIT_S: int = 300
```
- [ ] **Step 2: 验证** `cd backend && .venv/bin/python -c "from app.config import settings; print(settings.DID_BASE_URL, settings.TTS_MODEL, settings.DEFAULT_TTS_VOICE)"` → 输出三值
- [ ] **Step 3: Commit** `git add backend/app/config.py && git commit -m "feat: 数字人视频配置常量"`

---

## Task 3: CosyVoice TTS Provider

**Files:** Create `backend/app/providers/tts/dashscope.py`；Modify `backend/app/providers/tts/__init__.py`；Test 追加 `test_digital_human.py`

- [ ] **Step 1: 失败测试**（mock 验证工厂 + cost）
```python
def test_cosyvoice_cost_and_factory():
    from app.providers.tts.dashscope import CosyVoiceTTS
    p = CosyVoiceTTS(api_key="test")
    assert p.calculate_cost(10000) == round(10000/10000*2, 4)
    from app.providers.tts.base import TTSProvider
    assert isinstance(p, TTSProvider)
```
- [ ] **Step 2: 跑测试确认失败** → FAIL ImportError
- [ ] **Step 3: 实现 CosyVoiceTTS**
```python
# backend/app/providers/tts/dashscope.py
"""CosyVoice (DashScope) TTS provider。"""
import asyncio
from app.models.tts import Voice
from app.providers.tts.base import TTSProvider

_VOICES = [
    ("longxiaochun", "龙小淳", "female"),
    ("longxiaoxia", "龙小夏", "female"),
    ("longwan", "龙婉", "female"),
    ("longcheng", "龙橙", "male"),
    ("longhua", "龙华", "male"),
]

class CosyVoiceTTS(TTSProvider):
    def __init__(self, api_key: str, model: str = "cosyvoice-v1", default_voice: str = "longxiaochun"):
        self.api_key = api_key
        self.model = model
        self.default_voice = default_voice

    async def synthesize(self, text: str, voice_id: str, speed: float = 1.0, **kwargs) -> bytes:
        import dashscope
        from dashscope.audio.tts_v2 import SpeechSynthesizer

        def _run() -> bytes:
            dashscope.api_key = self.api_key  # SDK 用全局 key（单 key 项目可接受）
            synth = SpeechSynthesizer(model=self.model, voice=voice_id or self.default_voice)
            audio = synth.call(text)
            if not audio:
                raise RuntimeError("CosyVoice 未返回音频")
            return audio

        return await asyncio.to_thread(_run)

    async def get_voices(self, language: str = "zh") -> list[Voice]:
        return [Voice(id=v, name=n, provider="cosyvoice", gender=g, style="", language="zh") for v, n, g in _VOICES]

    def calculate_cost(self, text_length: int) -> float:
        return round(text_length / 10000 * 2, 4)  # 约 ¥2/万字（实现时核实官方价）
```
- [ ] **Step 4: 工厂加分支**（`tts/__init__.py` 的 `TTSFactory.get_provider` 内，`return MockTTS()` 前）
```python
        if provider_name == "cosyvoice":
            from app.providers.tts.dashscope import CosyVoiceTTS
            return CosyVoiceTTS(api_key=settings.QWEN_API_KEY, model=settings.TTS_MODEL,
                                default_voice=settings.DEFAULT_TTS_VOICE)
```
- [ ] **Step 5: 跑测试 + Commit** → PASS；`git add backend/app/providers/tts/ backend/tests/test_digital_human.py && git commit -m "feat: CosyVoice TTS provider"`

> 联调备注：`SpeechSynthesizer.call` 返回 mp3 字节；音色 id 与模型版本匹配（cosyvoice-v1→longxiaochun，v2→longxiaochun_v2），实现时按官方音色列表核实。

---

## Task 4: D-ID Avatar Provider（填充桩 + mock + 工厂）

**Files:** Modify `backend/app/providers/avatar/did.py`；Create `backend/app/providers/avatar/mock.py`；Modify `backend/app/providers/avatar/__init__.py`；Test 追加

- [ ] **Step 1: 失败测试**（mock provider）
```python
@pytest.mark.asyncio
async def test_mock_avatar_provider():
    from app.providers.avatar.mock import MockAvatarProvider
    p = MockAvatarProvider()
    tid = await p.create_video(audio_url="http://a/x.mp3", avatar_id="http://a/img.jpg")
    assert tid
    url = await p.wait_for_completion(tid)
    assert url.endswith(".mp4")
```
- [ ] **Step 2: 跑测试确认失败** → FAIL ImportError
- [ ] **Step 3: 实现 MockAvatarProvider**
```python
# backend/app/providers/avatar/mock.py
"""Mock avatar provider：返回占位视频 URL，供无 key 开发。"""
from app.providers.avatar.base import AvatarProvider

class MockAvatarProvider(AvatarProvider):
    async def create_video(self, audio_url: str, avatar_id: str, background_config: dict | None = None, **kwargs) -> str:
        return "mock_talk_0001"
    async def get_video_status(self, video_id: str) -> dict:
        return {"status": "done", "result_url": "https://mock.local/digital-human/mock.mp4"}
    async def wait_for_completion(self, video_id: str, poll_interval: int = 5, max_wait: int = 300) -> str:
        return "https://mock.local/digital-human/mock.mp4"
    async def list_avatars(self) -> list[dict]:
        return []
    def calculate_cost(self, duration_seconds: float) -> float:
        return 0.0
```
- [ ] **Step 4: 填充 DIDProvider**（替换 `did.py` 的 5 个 NotImplementedError）
```python
# backend/app/providers/avatar/did.py
import asyncio
import httpx
from app.providers.avatar.base import AvatarProvider

class DIDProvider(AvatarProvider):
    """D-ID talks API：图片 + 音频 → 说话视频。"""
    def __init__(self, api_key: str, base_url: str = "https://api.d-id.com"):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self._headers = {"Authorization": f"Basic {api_key}", "Content-Type": "application/json"}

    async def create_video(self, audio_url: str, avatar_id: str, background_config: dict | None = None, **kwargs) -> str:
        source_url = kwargs.get("source_url") or avatar_id  # avatar_id 此处为数字人图片 URL
        async with httpx.AsyncClient(timeout=30) as c:
            r = await c.post(f"{self.base_url}/talks", headers=self._headers,
                             json={"source_url": source_url, "script": {"type": "audio", "audio_url": audio_url}})
            r.raise_for_status()
            return r.json()["id"]

    async def get_video_status(self, video_id: str) -> dict:
        async with httpx.AsyncClient(timeout=30) as c:
            r = await c.get(f"{self.base_url}/talks/{video_id}", headers=self._headers)
            r.raise_for_status()
            return r.json()

    async def wait_for_completion(self, video_id: str, poll_interval: int = 5, max_wait: int = 300) -> str:
        waited = 0
        while waited < max_wait:
            s = await self.get_video_status(video_id)
            st = s.get("status")
            if st == "done":
                return s["result_url"]
            if st in ("error", "rejected"):
                raise RuntimeError(f"D-ID 生成失败: {s.get('error') or st}")
            await asyncio.sleep(poll_interval)
            waited += poll_interval
        raise RuntimeError("D-ID 生成超时")

    async def list_avatars(self) -> list[dict]:
        return []

    def calculate_cost(self, duration_seconds: float) -> float:
        return round(duration_seconds * 0.1, 2)  # 约 ¥0.1/秒（实现时核实官方价）
```
- [ ] **Step 5: 工厂**（`avatar/__init__.py` 末尾追加）
```python
from app.config import settings

def get_avatar_provider():
    if settings.DID_API_KEY and settings.DID_API_KEY not in ("", "sk-xxx"):
        return DIDProvider(api_key=settings.DID_API_KEY, base_url=settings.DID_BASE_URL)
    from app.providers.avatar.mock import MockAvatarProvider
    return MockAvatarProvider()
```
- [ ] **Step 6: 跑测试 + Commit** → PASS；`git add backend/app/providers/avatar/ backend/tests/test_digital_human.py && git commit -m "feat: D-ID avatar provider + mock"`

> 联调备注：D-ID 认证 `Authorization: Basic <key>`——若控制台 key 非 base64 需 `base64(key)`；`/talks` 返回 `{id}`，轮询 `{status, result_url}`。实现时按官方文档核实。

---

## Task 5: DigitalHumanService 编排

**Files:** Create `backend/app/services/digital_human_service.py`；Test 追加

- [ ] **Step 1: 失败测试**（护栏 + happy path，全 mock）
```python
@pytest.mark.asyncio
async def test_dh_rejects_long_script():
    from app.services.digital_human_service import DigitalHumanService
    svc = DigitalHumanService()
    out = await svc.generate(job_id="1", image_url="http://i/x.jpg",
                             script_text="字"*2000, voice_id="longxiaochun")
    assert out["status"] == "failed" and "过长" in out["error_message"]

@pytest.mark.asyncio
async def test_dh_happy_path():
    from app.services.digital_human_service import DigitalHumanService
    from app.providers.tts.mock import MockTTS
    from app.providers.avatar.mock import MockAvatarProvider
    class FakeStorage:
        async def upload(self, key, data, content_type="application/octet-stream"):
            return f"https://oss/{key}"
    async def fake_fetch(url):  # 跳过真实视频下载
        return b"fakevideo"
    svc = DigitalHumanService(tts=MockTTS(), avatar=MockAvatarProvider(),
                              storage=FakeStorage(), video_fetcher=fake_fetch)
    out = await svc.generate(job_id="1", image_url="http://i/x.jpg",
                             script_text="家人们这款产品真的绝了", voice_id="zh_female_gentle")
    assert out["status"] == "completed"
    assert out["audio_url"].startswith("https://oss/")
    assert out["video_url"].startswith("https://oss/")
```
- [ ] **Step 2: 跑测试确认失败** → FAIL ImportError
- [ ] **Step 3: 实现 service**
```python
# backend/app/services/digital_human_service.py
import logging
import httpx
from app.config import settings
from app.core.storage import get_storage
from app.providers.tts import TTSFactory
from app.providers.avatar import get_avatar_provider

logger = logging.getLogger("ai-spokesperson")

async def _default_video_fetcher(url: str) -> bytes:
    async with httpx.AsyncClient(timeout=120) as c:
        r = await c.get(url); r.raise_for_status()
        return r.content

class DigitalHumanService:
    def __init__(self, tts=None, avatar=None, storage=None, video_fetcher=None):
        self.tts = tts or TTSFactory.get_provider("cosyvoice")
        self.avatar = avatar or get_avatar_provider()
        self.storage = storage or get_storage()
        self._fetch = video_fetcher or _default_video_fetcher

    async def generate(self, job_id: str, image_url: str, script_text: str, voice_id: str) -> dict:
        if len(script_text) > settings.DIGITAL_HUMAN_MAX_SCRIPT_LEN:
            return {"status": "failed", "error_message": f"口播稿过长（>{settings.DIGITAL_HUMAN_MAX_SCRIPT_LEN}字）"}
        try:
            # 1. TTS → OSS
            audio_bytes = await self.tts.synthesize(script_text, voice_id)
            audio_url = await self.storage.upload(f"dh-audio/{job_id}.mp3", audio_bytes, content_type="audio/mpeg")
            # 2. D-ID 驱动
            talk_id = await self.avatar.create_video(audio_url=audio_url, avatar_id=image_url, source_url=image_url)
            # 3. 轮询完成
            did_url = await self.avatar.wait_for_completion(talk_id, max_wait=settings.DID_MAX_WAIT_S)
            # 4. 转存视频 → OSS
            video_bytes = await self._fetch(did_url)
            video_url = await self.storage.upload(f"dh-video/{job_id}.mp4", video_bytes, content_type="video/mp4")
            cost = self.tts.calculate_cost(len(script_text))
            return {"status": "completed", "audio_url": audio_url, "video_url": video_url,
                    "did_talk_id": talk_id, "cost": cost}
        except Exception as e:
            logger.exception("数字人视频生成失败 job_id=%s", job_id)
            return {"status": "failed", "error_message": str(e)[:500]}
```
- [ ] **Step 4: 跑测试 + Commit** → 2 passed；`git add backend/app/services/digital_human_service.py backend/tests/test_digital_human.py && git commit -m "feat: DigitalHumanService 编排"`

---

## Task 6: 异步 runner

**Files:** Create `backend/app/services/digital_human_runner.py`；Test 追加（可选 mock）

- [ ] **Step 1: 实现 runner**
```python
# backend/app/services/digital_human_runner.py
import logging
from app.database import async_session
from app.models.db_models import DigitalHumanVideo
from app.services.digital_human_service import DigitalHumanService

logger = logging.getLogger("ai-spokesperson")

async def run_digital_human(job_id: str, image_url: str, script_text: str, voice_id: str):
    async with async_session() as db:
        row = await db.get(DigitalHumanVideo, job_id)
        if row is None:
            return
        row.status = "processing"
        await db.commit()
    try:
        svc = DigitalHumanService()
        result = await svc.generate(job_id=job_id, image_url=image_url,
                                    script_text=script_text, voice_id=voice_id)
    except Exception as e:
        logger.exception("run_digital_human 失败 job_id=%s", job_id)
        result = {"status": "failed", "error_message": str(e)[:500]}
    async with async_session() as db:
        row = await db.get(DigitalHumanVideo, job_id)
        if row is None:
            return
        row.status = result["status"]
        row.error_message = result.get("error_message")
        row.audio_url = result.get("audio_url")
        row.video_url = result.get("video_url")
        row.did_talk_id = result.get("did_talk_id")
        row.cost = result.get("cost", 0.0)
        await db.commit()
```
- [ ] **Step 2: 验证 import** `cd backend && .venv/bin/python -c "from app.services.digital_human_runner import run_digital_human; print('ok')"` → ok
- [ ] **Step 3: Commit** `git add backend/app/services/digital_human_runner.py && git commit -m "feat: 数字人视频异步 runner"`

---

## Task 7: API 端点

**Files:** Create `backend/app/api/digital_human.py`；Modify `backend/app/main.py`（注册路由）；Test 追加

- [ ] **Step 1: 实现 API**
```python
# backend/app/api/digital_human.py
import uuid as _uuid
import asyncio
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models.db_models import DigitalHumanVideo
from app.core.storage import get_storage
from app.config import settings
from app.services.digital_human_runner import run_digital_human

router = APIRouter()
_DEFAULT_USER_ID = "67e2fb3e-33f0-40e8-a250-05b44551224f"

class CreateDHRequest(BaseModel):
    image_url: str
    script_text: str
    voice_id: str = "longxiaochun"
    source_video_id: str | None = None

class CreateDHResponse(BaseModel):
    job_id: str
    status: str

@router.post("/digital-human/upload-image")
async def upload_image(file: UploadFile = File(...)):
    if file.content_type not in ("image/jpeg", "image/png"):
        raise HTTPException(status_code=400, detail="仅支持 JPG/PNG 图片")
    data = await file.read()
    if len(data) > settings.DIGITAL_HUMAN_IMAGE_MAX_MB * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"图片不能超过 {settings.DIGITAL_HUMAN_IMAGE_MAX_MB}MB")
    ext = "png" if file.content_type == "image/png" else "jpg"
    key = f"avatars/{_uuid.uuid4()}.{ext}"
    url = await get_storage().upload(key, data, content_type=file.content_type)
    return {"image_url": url}

@router.post("/digital-human/create", response_model=CreateDHResponse)
async def create_dh(req: CreateDHRequest, db: AsyncSession = Depends(get_db)):
    if not req.image_url or not req.script_text:
        raise HTTPException(status_code=400, detail="缺少图片或口播稿")
    job_id = str(_uuid.uuid4())
    db.add(DigitalHumanVideo(id=job_id, user_id=_DEFAULT_USER_ID, source_video_id=req.source_video_id,
                             image_url=req.image_url, script_text=req.script_text,
                             voice_id=req.voice_id, status="pending"))
    await db.commit()
    asyncio.create_task(run_digital_human(job_id, req.image_url, req.script_text, req.voice_id))
    return CreateDHResponse(job_id=job_id, status="pending")

@router.get("/digital-human/{job_id}")
async def get_dh(job_id: str, db: AsyncSession = Depends(get_db)):
    row = await db.get(DigitalHumanVideo, job_id)
    if row is None:
        raise HTTPException(status_code=404, detail="未找到任务")
    return {"status": row.status, "video_url": row.video_url,
            "audio_url": row.audio_url, "error_message": row.error_message}
```
- [ ] **Step 2: 注册路由**（`main.py` 的 include_router 区，仿现有 `app.include_router(videos.router, prefix="/api/v1")`）
```python
from app.api import digital_human
app.include_router(digital_human.router, prefix="/api/v1")
```
- [ ] **Step 3: API 测试**（mock run_digital_human + dependency_overrides，仿 video-analysis 的 test_analyze_endpoint）
```python
@pytest.mark.asyncio
async def test_create_dh_endpoint(monkeypatch):
    from httpx import AsyncClient, ASGITransport
    from app.main import app
    import app.api.digital_human as dh
    from app.database import get_db
    from unittest.mock import AsyncMock, MagicMock
    mock_db = MagicMock()
    mock_db.add = MagicMock()
    mock_db.commit = AsyncMock()
    async def override_db():
        yield mock_db
    app.dependency_overrides[get_db] = override_db
    async def fake_run(*a, **k): pass
    monkeypatch.setattr(dh, "run_digital_human", fake_run)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
            r = await c.post("/api/v1/digital-human/create",
                             json={"image_url":"http://i/x.jpg","script_text":"测试口播","voice_id":"longxiaochun"})
        assert r.status_code == 200
        assert r.json()["status"] == "pending"
    finally:
        app.dependency_overrides.clear()
```
- [ ] **Step 4: 跑测试 + Commit** → PASS；`git add backend/app/api/digital_human.py backend/app/main.py backend/tests/test_digital_human.py && git commit -m "feat: 数字人视频 API 端点"`

---

## Task 8: 前端集成（解析结果后的数字人区块）

**Files:** Modify `src/lib/api.ts`；Modify `src/components/LinkExtractTab.tsx`

- [ ] **Step 1: api.ts 加封装**（文件末尾追加）
```typescript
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
```
- [ ] **Step 2: LinkExtractTab 加数字人区块**——在 `analysisStep === 'done'` 的 `motion.div` 内、画面摘要折叠块之后，追加数字人生成区块。需要：
  - imports 加 `Upload, Film, Download` 图标 + `uploadDigitalHumanImage, createDigitalHuman, getDigitalHuman, COSYVOICE_VOICES` + `type DigitalHumanResult`
  - state：`dhImageUrl/dhScript/dhVoice/dhStep('idle'|'uploading'|'generating'|'done'|'failed')/dhResult/dhError`
  - 进入 done 时用 `useEffect` 预填 `dhScript = analysis.parsed_script?.body || ''`
  - 上传 handler：`uploadDigitalHumanImage(file)` → 存 dhImageUrl
  - 生成 handler：`createDigitalHuman({image_url, script_text, voice_id, source_video_id: video_id})` → 轮询 `getDigitalHuman` → done 展示 `<video src={video_url}>`
  - 轮询用 `pollCancelled` ref（已有）

  完整 JSX 块（插入画面摘要折叠块 `</div>` 之后、`</motion.div>` 之前）：
```tsx
{/* ─── 数字人视频生成 ─── */}
<div className="border border-[#C4E2FB] rounded-xl p-5 bg-gradient-to-br from-[#FFF7F0] to-white">
    <div className="flex items-center gap-2 mb-4">
        <Film className="w-4 h-4 text-[#7CB8F5]" />
        <h4 className="text-base font-semibold text-neutral-900">🎬 用我的数字人生成视频</h4>
    </div>
    {/* 图片上传 */}
    <div className="mb-3">
        <div className="text-xs text-neutral-400 mb-1.5">数字人图片（JPG/PNG，≤10MB）</div>
        {dhImageUrl ? (
            <div className="flex items-center gap-3">
                <img src={dhImageUrl} className="w-16 h-16 rounded-lg object-cover border border-neutral-200" />
                <button onClick={() => setDhImageUrl('')} className="text-xs text-neutral-500 hover:text-error">重新上传</button>
            </div>
        ) : (
            <label className="flex items-center justify-center gap-2 h-11 border border-dashed border-neutral-300 rounded-lg cursor-pointer hover:border-[#7CB8F5] text-sm text-neutral-500">
                <Upload className="w-4 h-4" />点击上传图片
                <input type="file" accept="image/jpeg,image/png" className="hidden"
                    onChange={async (e) => {
                        const f = e.target.files?.[0]; if (!f) return;
                        setDhStep('uploading');
                        try { const { image_url } = await uploadDigitalHumanImage(f); setDhImageUrl(image_url); setDhStep('idle'); }
                        catch (err) { toast.error(err instanceof Error ? err.message : '上传失败'); setDhStep('idle'); }
                    }} />
            </label>
        )}
    </div>
    {/* 口播稿 */}
    <div className="mb-3">
        <div className="text-xs text-neutral-400 mb-1.5">口播稿（已预填解析正文，可编辑）</div>
        <textarea value={dhScript} onChange={(e) => setDhScript(e.target.value)} rows={4}
            className="w-full p-3 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#7CB8F5] resize-none" />
    </div>
    {/* 音色 */}
    <div className="mb-4">
        <div className="text-xs text-neutral-400 mb-1.5">音色</div>
        <select value={dhVoice} onChange={(e) => setDhVoice(e.target.value)}
            className="w-full h-10 px-3 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-[#7CB8F5]">
            {COSYVOICE_VOICES.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
    </div>
    {/* 生成按钮 / 状态 */}
    {dhStep === 'generating' ? (
        <div className="flex flex-col items-center gap-2 py-4">
            <Loader2 className="w-6 h-6 text-[#7CB8F5] animate-spin" />
            <p className="text-sm text-neutral-600">数字人视频生成中…约 1-3 分钟</p>
        </div>
    ) : dhStep === 'done' && dhResult?.video_url ? (
        <div className="space-y-3">
            <video controls src={dhResult.video_url} className="w-full rounded-lg max-h-[400px]" />
            <a href={dhResult.video_url} download className="inline-flex items-center gap-1.5 text-sm text-[#7CB8F5] hover:underline">
                <Download className="w-4 h-4" />下载视频
            </a>
        </div>
    ) : (
        <button onClick={handleGenerateDH} disabled={!dhImageUrl || !dhScript || dhStep === 'uploading'}
            className={cn('w-full h-11 rounded-xl text-sm font-semibold text-white transition-all flex items-center justify-center gap-2',
                dhImageUrl && dhScript ? 'bg-gradient-brand hover:shadow-lg' : 'bg-neutral-300 cursor-not-allowed')}>
            <Film className="w-4 h-4" />{dhStep === 'uploading' ? '图片上传中…' : '生成数字人视频'}
        </button>
    )}
    {dhStep === 'failed' && <p className="text-sm text-error mt-2">{dhError}</p>}
</div>
```
  state 与 handler（加到组件，`video_id` 来自解析的 video_id——需在 analyze 时记住，加 `analyzedVideoId` state，poll 完成时 setAnalyzedVideoId）：
```tsx
const [dhImageUrl, setDhImageUrl] = useState('');
const [dhScript, setDhScript] = useState('');
const [dhVoice, setDhVoice] = useState('longxiaochun');
const [dhStep, setDhStep] = useState<'idle'|'uploading'|'generating'|'done'|'failed'>('idle');
const [dhResult, setDhResult] = useState<DigitalHumanResult | null>(null);
const [dhError, setDhError] = useState<string | null>(null);
const [analyzedVideoId, setAnalyzedVideoId] = useState('');

useEffect(() => {
    if (analysisStep === 'done' && analysis?.parsed_script?.body && !dhScript) {
        setDhScript(analysis.parsed_script.body);
    }
}, [analysisStep, analysis, dhScript]);

const handleGenerateDH = useCallback(async () => {
    setDhStep('generating'); setDhError(null); pollCancelled.current = false;
    try {
        const { job_id } = await createDigitalHuman({ image_url: dhImageUrl, script_text: dhScript,
            voice_id: dhVoice, source_video_id: analyzedVideoId || undefined });
        const poll = async () => {
            if (pollCancelled.current) return;
            try {
                const r = await getDigitalHuman(job_id);
                if (r.status === 'completed') { setDhResult(r); setDhStep('done'); toast.success('数字人视频生成完成'); }
                else if (r.status === 'failed') { setDhError(r.error_message || '生成失败'); setDhStep('failed'); }
                else setTimeout(poll, 4000);
            } catch { if (!pollCancelled.current) setTimeout(poll, 4000); }
        };
        poll();
    } catch (err) { setDhError(err instanceof Error ? err.message : '生成失败'); setDhStep('failed'); }
}, [dhImageUrl, dhScript, dhVoice, analyzedVideoId]);
```
  在 analyze 的 poll completed 分支加 `setAnalyzedVideoId(video_id)`。handleReset 加 dh state 重置。
- [ ] **Step 3: 类型检查** `cd /Users/weimingxu/Documents/AI/ai-spokesperson-platform && npx tsc -b --noEmit 2>&1 | grep -E "LinkExtractTab|lib/api" || echo "我的文件无类型错误"` → 无错误
- [ ] **Step 4: Commit** `git add src/lib/api.ts src/components/LinkExtractTab.tsx && git commit -m "feat: 解析结果后集成数字人视频生成前端"`

---

## Task 9: 端到端联调（需 DID_API_KEY + QWEN_API_KEY）

- [ ] **Step 1:** 确认 `.env` 配 `DID_API_KEY`（D-ID 控制台 key）；`QWEN_API_KEY` 已配
- [ ] **Step 2:** 重启后端（create_all 自动建 digital_human_video 表）
- [ ] **Step 3:** 前端解析一条视频 → 上传数字人图片 → 编辑口播稿 → 生成 → 轮询展示视频
- [ ] **Step 4:** 校准 D-ID 认证编码、CosyVoice 音色 id、各服务真实价格（Task3/4 的 calculate_cost）

---

## Self-Review

- **Spec 覆盖**：①管线 5 步→Task5/6 ②CosyVoice→Task3 ③D-ID→Task4 ④接解析后/预填→Task8 ⑤新表→Task1 ⑥图片上传 OSS→Task7 ⑦护栏(图片/口播稿/超时)→Task5/7+config Task2 ⑧异步 runner→Task6 ⑨mock 链路→Task3/4 mock。全覆盖。
- **类型一致**：`DigitalHumanService(tts,avatar,storage,video_fetcher)`、`generate()->dict{status,audio_url,video_url,did_talk_id,cost}`、`run_digital_human(job_id,image_url,script_text,voice_id)`、provider 接口与现有 base 一致（synthesize/create_video/wait_for_completion）、API 字段（image_url/script_text/voice_id/source_video_id）跨前后端一致。
- **占位符**：无（Task3/4 的「联调备注」是诚实的核实项，含可运行代码）。
- **新依赖**：无（dashscope/oss2/httpx 已装）。
