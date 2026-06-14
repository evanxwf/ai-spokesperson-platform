# 基于视频的 AI 文案解析 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 给定已下载的抖音视频，用阿里云 DashScope（paraformer-v2 转写口播 + qwen-vl-max 理解画面 + qwen 融合）异步产出结构化文案，写入 `video_analysis` 表供前端轮询。

**Architecture:** 在现有 `download_from_link`（下载 mp4 到 MinIO）之后接一条解析管线。`VideoAnalysisService` 编排「护栏校验 → ASR → 抽帧 → 视觉理解 → 融合 → 落库」六步，每步通过 provider 抽象调用，本地无 key 时走 mock。执行层用 **FastAPI 异步后台任务（asyncio.create_task）** 而非 Celery —— 因现有 `video_pipeline.py` 的 Celery 任务与 `QwenProvider` 均为 `NotImplementedError` 空桩，未趟通；service 与执行器解耦，后续可平滑迁 Celery。

**Tech Stack:** FastAPI · SQLAlchemy(async, asyncpg) · DashScope（`dashscope` SDK 做 ASR + `openai` 兼容 SDK 做 qwen-vl/qwen-max）· ffmpeg（抽帧）· MinIO（已有）· pytest + pytest-asyncio。

**相对 spec 的调整（需知晓）：**
- 执行层 Celery → asyncio 后台任务（理由见上）。
- 新增任务：实现 `QwenProvider.generate`（spec 假设其可用，实际是空桩）。
- 其余与 `docs/superpowers/specs/2026-06-14-video-analysis-design.md` 一致。

---

## 依赖前置（Task 0）

- [ ] **安装 ffmpeg**：`ffmpeg -version`，无则 `brew install ffmpeg`（macOS）。后续 Docker 镜像 `apt-get install -y ffmpeg`。
- [ ] **确认 Python 包**：`openai`、`dashscope`、`pytest-asyncio` 在 `requirements.txt`。缺则补装：

```bash
cd backend
grep -qE "^openai" requirements.txt || echo "openai>=1.40" >> requirements.txt
grep -qE "^dashscope" requirements.txt || echo "dashscope>=1.20" >> requirements.txt
grep -qE "pytest-asyncio" requirements.txt || echo "pytest-asyncio>=0.23" >> requirements.txt
uv pip install -r requirements.txt --python .venv/bin/python
```

Expected: `Installed ...` 无报错。

---

## File Structure

```
backend/app/
  models/db_models.py                 修改: 新增 VideoAnalysis 表
  config.py                           修改: 新增 ASR/解析相关常量
  providers/asr/base.py               新增: ASRProvider 抽象 + Transcript dataclass
  providers/asr/mock.py               新增: MockASRProvider
  providers/asr/dashscope.py          新增: DashScopeASRProvider (paraformer-v2)
  providers/asr/__init__.py           新增: get_asr_provider() 工厂
  providers/vision/base.py            新增: VisionProvider 抽象
  providers/vision/mock.py            新增: MockVisionProvider
  providers/vision/dashscope.py       新增: DashScopeVisionProvider (qwen-vl-max)
  providers/vision/__init__.py        新增: get_vision_provider() 工厂
  providers/llm/qwen.py               修改: 实现 QwenProvider.generate (融合层)
  core/media.py                       新增: extract_keyframes() ffmpeg 抽帧
  services/video_analysis_service.py  新增: 六步编排
  services/extract_service.py         删除: 死桩
  api/videos.py                       修改: 新增 2 个端点 + schemas
backend/tests/
  test_video_analysis.py              新增: service 编排 + provider mock 测试
  test_media.py                       新增: 抽帧测试
```

---

## Task 1: VideoAnalysis 数据模型

**Files:**
- Modify: `backend/app/models/db_models.py`（在 `download_cache` 类之后、`Asset` 类之前插入）
- Test: `backend/tests/test_video_analysis.py`

- [ ] **Step 1: 写失败测试**

```python
# backend/tests/test_video_analysis.py
import pytest
from app.models.db_models import VideoAnalysis

def test_video_analysis_table_columns():
    cols = {c.name for c in VideoAnalysis.__table__.columns}
    assert {"id","video_id","user_id","status","transcript",
            "visual_summary","parsed_script","error_message","cost",
            "created_at","updated_at"} <= cols
    assert VideoAnalysis.__tablename__ == "video_analysis"
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd backend && .venv/bin/python -m pytest tests/test_video_analysis.py::test_video_analysis_table_columns -v`
Expected: FAIL — `ImportError: cannot import name 'VideoAnalysis'`

- [ ] **Step 3: 实现模型**（插入到 `db_models.py`，`download_cache` 之后）

```python
class VideoAnalysis(Base):
    __tablename__ = "video_analysis"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    video_id = Column(String(19), nullable=False, index=True)   # 软关联 download_cache.video_id
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    status = Column(String(12), nullable=False, default="pending")
    transcript = Column(JSONB)        # { text, segments:[{begin_ms,end_ms,text}] }
    visual_summary = Column(JSONB)    # { frames:[{url,desc}], summary }
    parsed_script = Column(JSONB)     # { title,hook,body,cta,selling_points[],visual_points[] }
    error_message = Column(String(500))
    cost = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)

    __table_args__ = (
        CheckConstraint(
            "status IN ('pending','processing','completed','failed')",
            name="ck_video_analysis_status",
        ),
        Index("ix_video_analysis_video_id", "video_id"),
    )
```

- [ ] **Step 4: 跑测试确认通过**

Run: `cd backend && .venv/bin/python -m pytest tests/test_video_analysis.py::test_video_analysis_table_columns -v`
Expected: PASS

- [ ] **Step 5: 建表验证**（create_all 会在后端重启时自动建表；手动验证一次）

Run: 重启后端后 `docker exec ai-video-postgres psql -U postgres -d ai_video -c "\d video_analysis"`
Expected: 看到 video_analysis 表及 ck_video_analysis_status 约束

- [ ] **Step 6: Commit**

```bash
git add backend/app/models/db_models.py backend/tests/test_video_analysis.py
git commit -m "feat: 新增 video_analysis 表模型"
```

---

## Task 2: 配置常量

**Files:**
- Modify: `backend/app/config.py`

- [ ] **Step 1: 新增常量**（加到 Settings 类，QWEN 配置附近）

```python
    # ── 视频解析 ──
    # ASR/视觉复用 QWEN_API_KEY（DashScope 同一 key）
    DASHSCOPE_ASR_BASE_URL: str = "https://dashscope.aliyuncs.com/api/v1"  # 北京区 ASR
    VIDEO_ANALYSIS_MAX_DURATION_S: int = 300   # >5min 拒绝
    VIDEO_ANALYSIS_MAX_FRAMES: int = 12        # 抽帧封顶
    VIDEO_ANALYSIS_SCENE_THRESHOLD: float = 0.3
    ASR_MODEL: str = "paraformer-v2"
    VISION_MODEL: str = "qwen-vl-max"
    FUSION_MODEL: str = "qwen-max"
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/config.py
git commit -m "feat: 视频解析配置常量"
```

---

## Task 3: ASR Provider

**Files:**
- Create: `backend/app/providers/asr/base.py`, `mock.py`, `dashscope.py`, `__init__.py`
- Test: `backend/tests/test_video_analysis.py`（追加）

- [ ] **Step 1: 写失败测试**

```python
# 追加到 tests/test_video_analysis.py
import pytest
from app.providers.asr.mock import MockASRProvider

@pytest.mark.asyncio
async def test_mock_asr_returns_transcript():
    p = MockASRProvider()
    t = await p.transcribe("http://minio/ai-video/downloads/x.mp4")
    assert t.text
    assert isinstance(t.segments, list) and t.segments
    assert {"begin_ms","end_ms","text"} <= set(t.segments[0].keys())
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd backend && .venv/bin/python -m pytest tests/test_video_analysis.py::test_mock_asr_returns_transcript -v`
Expected: FAIL — ImportError

- [ ] **Step 3: 实现 base + mock**

```python
# backend/app/providers/asr/base.py
from abc import ABC, abstractmethod
from dataclasses import dataclass, field

@dataclass
class Transcript:
    text: str
    segments: list[dict] = field(default_factory=list)  # [{begin_ms,end_ms,text}]

class ASRProvider(ABC):
    @abstractmethod
    async def transcribe(self, file_url: str, language_hints: list[str] | None = None) -> Transcript: ...
```

```python
# backend/app/providers/asr/mock.py
from app.providers.asr.base import ASRProvider, Transcript

class MockASRProvider(ASRProvider):
    async def transcribe(self, file_url, language_hints=None) -> Transcript:
        return Transcript(
            text="家人们这款火锅底料真的绝了，今天下单立减二十块。",
            segments=[
                {"begin_ms": 0, "end_ms": 2500, "text": "家人们这款火锅底料真的绝了"},
                {"begin_ms": 2500, "end_ms": 5000, "text": "今天下单立减二十块"},
            ],
        )
```

- [ ] **Step 4: 实现 dashscope provider**

```python
# backend/app/providers/asr/dashscope.py
import asyncio
import json
from http import HTTPStatus

import httpx
import dashscope
from dashscope.audio.asr import Transcription

from app.providers.asr.base import ASRProvider, Transcript


class DashScopeASRProvider(ASRProvider):
    """paraformer-v2 录音文件识别（异步任务）。file_url 须可公网访问（MinIO 公开 URL）。"""

    def __init__(self, api_key: str, model: str = "paraformer-v2"):
        dashscope.api_key = api_key
        self.model = model

    async def transcribe(self, file_url, language_hints=None) -> Transcript:
        language_hints = language_hints or ["zh", "en"]

        def _submit_and_wait():
            task = Transcription.async_call(
                model=self.model, file_urls=[file_url], language_hints=language_hints
            )
            return Transcription.wait(task=task.output.task_id)

        resp = await asyncio.to_thread(_submit_and_wait)
        if resp.status_code != HTTPStatus.OK:
            raise RuntimeError(f"ASR 失败: {resp.status_code} {getattr(resp,'message','')}")

        # paraformer 结果是每个 file 一个 transcription_url(JSON)，需二次 fetch
        results = resp.output.get("results", [])
        if not results or results[0].get("subtask_status") != "SUCCEEDED":
            raise RuntimeError("ASR 未返回有效结果")
        async with httpx.AsyncClient(timeout=30) as client:
            data = (await client.get(results[0]["transcription_url"])).json()

        text_parts, segments = [], []
        for tr in data.get("transcripts", []):
            text_parts.append(tr.get("text", ""))
            for s in tr.get("sentences", []):
                segments.append({"begin_ms": s.get("begin_time", 0),
                                 "end_ms": s.get("end_time", 0),
                                 "text": s.get("text", "")})
        return Transcript(text="".join(text_parts), segments=segments)
```

> 联调备注：`transcription_url` JSON 的 `transcripts[].sentences[]` 字段名以官方返回为准，首次联调时打印 `data` 校准。

- [ ] **Step 5: 工厂**

```python
# backend/app/providers/asr/__init__.py
from app.config import settings
from app.providers.asr.base import ASRProvider, Transcript
from app.providers.asr.mock import MockASRProvider

def get_asr_provider() -> ASRProvider:
    if settings.QWEN_API_KEY and settings.QWEN_API_KEY not in ("", "sk-xxx"):
        from app.providers.asr.dashscope import DashScopeASRProvider
        return DashScopeASRProvider(api_key=settings.QWEN_API_KEY, model=settings.ASR_MODEL)
    return MockASRProvider()
```

- [ ] **Step 6: 跑测试 + Commit**

Run: `cd backend && .venv/bin/python -m pytest tests/test_video_analysis.py -v`
Expected: PASS

```bash
git add backend/app/providers/asr/ backend/tests/test_video_analysis.py
git commit -m "feat: ASR provider (paraformer-v2 + mock)"
```

---

## Task 4: Vision Provider

**Files:**
- Create: `backend/app/providers/vision/base.py`, `mock.py`, `dashscope.py`, `__init__.py`
- Test: `backend/tests/test_video_analysis.py`（追加）

- [ ] **Step 1: 写失败测试**

```python
@pytest.mark.asyncio
async def test_mock_vision_describes_frames():
    from app.providers.vision.mock import MockVisionProvider
    p = MockVisionProvider()
    out = await p.analyze_frames(["http://minio/x.jpg"], "描述画面卖点")
    assert isinstance(out, str) and out
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd backend && .venv/bin/python -m pytest tests/test_video_analysis.py::test_mock_vision_describes_frames -v`
Expected: FAIL — ImportError

- [ ] **Step 3: 实现 base + mock**

```python
# backend/app/providers/vision/base.py
from abc import ABC, abstractmethod

class VisionProvider(ABC):
    @abstractmethod
    async def analyze_frames(self, image_urls: list[str], prompt: str) -> str: ...
```

```python
# backend/app/providers/vision/mock.py
from app.providers.vision.base import VisionProvider

class MockVisionProvider(VisionProvider):
    async def analyze_frames(self, image_urls, prompt) -> str:
        return ("画面要点：主播手持火锅底料特写；字幕『立减20』；"
                "厨房暖色背景；产品包装正面展示。")
```

- [ ] **Step 4: 实现 dashscope provider**

```python
# backend/app/providers/vision/dashscope.py
from openai import AsyncOpenAI
from app.providers.vision.base import VisionProvider

class DashScopeVisionProvider(VisionProvider):
    def __init__(self, api_key: str, base_url: str, model: str = "qwen-vl-max"):
        self.client = AsyncOpenAI(api_key=api_key, base_url=base_url)
        self.model = model

    async def analyze_frames(self, image_urls, prompt) -> str:
        content = [{"type": "image_url", "image_url": {"url": u}} for u in image_urls]
        content.append({"type": "text", "text": prompt})
        resp = await self.client.chat.completions.create(
            model=self.model,
            messages=[{"role": "user", "content": content}],
        )
        return resp.choices[0].message.content or ""
```

- [ ] **Step 5: 工厂**

```python
# backend/app/providers/vision/__init__.py
from app.config import settings
from app.providers.vision.base import VisionProvider
from app.providers.vision.mock import MockVisionProvider

def get_vision_provider() -> VisionProvider:
    if settings.QWEN_API_KEY and settings.QWEN_API_KEY not in ("", "sk-xxx"):
        from app.providers.vision.dashscope import DashScopeVisionProvider
        return DashScopeVisionProvider(
            api_key=settings.QWEN_API_KEY, base_url=settings.QWEN_BASE_URL,
            model=settings.VISION_MODEL)
    return MockVisionProvider()
```

- [ ] **Step 6: 跑测试 + Commit**

Run: `cd backend && .venv/bin/python -m pytest tests/test_video_analysis.py -v`
Expected: PASS

```bash
git add backend/app/providers/vision/ backend/tests/test_video_analysis.py
git commit -m "feat: vision provider (qwen-vl-max + mock)"
```

---

## Task 5: 实现 QwenProvider.generate（融合层）

**Files:**
- Modify: `backend/app/providers/llm/qwen.py`

- [ ] **Step 1: 实现 generate / calculate_cost**（替换现有 NotImplementedError）

```python
from openai import AsyncOpenAI

class QwenProvider(LLMProvider):
    def __init__(self, api_key, base_url="https://dashscope.aliyuncs.com/compatible-mode/v1",
                 model="qwen-max"):
        self.client = AsyncOpenAI(api_key=api_key, base_url=base_url)
        self.model = model

    async def generate(self, system_prompt: str, user_prompt: str, **kwargs) -> str:
        resp = await self.client.chat.completions.create(
            model=kwargs.get("model", self.model),
            messages=[{"role": "system", "content": system_prompt},
                      {"role": "user", "content": user_prompt}],
            response_format={"type": "json_object"},
        )
        return resp.choices[0].message.content or "{}"

    async def get_available_models(self) -> list[str]:
        return ["qwen-max", "qwen-plus", "qwen-turbo"]

    def calculate_cost(self, input_tokens: int, output_tokens: int) -> float:
        # qwen-max 约 ¥0.02/1k 输入, ¥0.06/1k 输出（按官方价校准）
        return round(input_tokens/1000*0.02 + output_tokens/1000*0.06, 4)
```

- [ ] **Step 2: 冒烟测试**（无 key 时跳过真实调用，仅验证实例化）

```python
def test_qwen_provider_instantiates():
    from app.providers.llm.qwen import QwenProvider
    p = QwenProvider(api_key="test", model="qwen-max")
    assert p.calculate_cost(1000, 1000) == round(0.02+0.06, 4)
```

Run: `cd backend && .venv/bin/python -m pytest tests/test_video_analysis.py::test_qwen_provider_instantiates -v`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add backend/app/providers/llm/qwen.py backend/tests/test_video_analysis.py
git commit -m "feat: 实现 QwenProvider.generate (DashScope 融合层)"
```

---

## Task 6: ffmpeg 抽帧

**Files:**
- Create: `backend/app/core/media.py`
- Test: `backend/tests/test_media.py`

- [ ] **Step 1: 写测试**（用 ffmpeg 生成的测试视频）

```python
# backend/tests/test_media.py
import os, asyncio, subprocess, tempfile, pytest
from app.core.media import extract_keyframes

@pytest.mark.asyncio
async def test_extract_keyframes_caps_count():
    d = tempfile.mkdtemp()
    src = os.path.join(d, "src.mp4")
    # 生成 6s 测试视频
    subprocess.run(["ffmpeg","-y","-f","lavfi","-i","testsrc=duration=6:size=320x240:rate=10",
                    src], check=True, capture_output=True)
    frames = await extract_keyframes(src, d, max_frames=4)
    assert 1 <= len(frames) <= 4
    assert all(os.path.exists(f) for f in frames)
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd backend && .venv/bin/python -m pytest tests/test_media.py -v`
Expected: FAIL — ImportError

- [ ] **Step 3: 实现 media.py**

```python
# backend/app/core/media.py
import asyncio
import os

async def extract_keyframes(video_path: str, out_dir: str,
                            max_frames: int = 12, scene_threshold: float = 0.3) -> list[str]:
    """场景切变抽帧，封顶 max_frames。返回帧文件路径列表。"""
    os.makedirs(out_dir, exist_ok=True)
    pattern = os.path.join(out_dir, "frame_%03d.jpg")
    # 场景切变 + 缩放，按出现顺序编号
    vf = f"select='gt(scene,{scene_threshold})',scale=640:-1"
    cmd = ["ffmpeg", "-y", "-i", video_path, "-vf", vf,
           "-vsync", "vfr", "-frames:v", str(max_frames), pattern]
    proc = await asyncio.create_subprocess_exec(
        *cmd, stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.PIPE)
    _, err = await proc.communicate()
    frames = sorted(os.path.join(out_dir, f) for f in os.listdir(out_dir)
                    if f.startswith("frame_"))
    if not frames:
        # 无明显场景切变 → 退化为均匀抽 3 帧
        cmd = ["ffmpeg","-y","-i",video_path,"-vf","fps=1/2,scale=640:-1",
               "-frames:v","3",pattern]
        proc = await asyncio.create_subprocess_exec(
            *cmd, stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.PIPE)
        await proc.communicate()
        frames = sorted(os.path.join(out_dir, f) for f in os.listdir(out_dir)
                        if f.startswith("frame_"))
    return frames[:max_frames]
```

- [ ] **Step 4: 跑测试 + Commit**

Run: `cd backend && .venv/bin/python -m pytest tests/test_media.py -v`
Expected: PASS

```bash
git add backend/app/core/media.py backend/tests/test_media.py
git commit -m "feat: ffmpeg 关键帧抽取"
```

---

## Task 7: VideoAnalysisService 编排

**Files:**
- Create: `backend/app/services/video_analysis_service.py`
- Test: `backend/tests/test_video_analysis.py`（追加）

- [ ] **Step 1: 写失败测试**（>5min 拒绝 + 正常流程，全 mock provider）

```python
@pytest.mark.asyncio
async def test_analyze_rejects_long_video(monkeypatch):
    from app.services.video_analysis_service import VideoAnalysisService
    svc = VideoAnalysisService()
    result = await svc.analyze(video_id="123", video_url="u", duration=400,
                               user_id="u1")
    assert result["status"] == "failed"
    assert "5分钟" in result["error_message"]

@pytest.mark.asyncio
async def test_analyze_happy_path_builds_script():
    from app.services.video_analysis_service import VideoAnalysisService
    from app.providers.asr.mock import MockASRProvider
    from app.providers.vision.mock import MockVisionProvider
    # 注入 mock 融合：返回固定结构化 JSON
    class FakeFusion:
        async def generate(self, sp, up, **k):
            return '{"title":"火锅","hook":"家人们","body":"正文","cta":"下单",'\
                   '"selling_points":["立减20"],"visual_points":["产品特写"]}'
        def calculate_cost(self, i, o): return 0.01
    svc = VideoAnalysisService(asr=MockASRProvider(), vision=MockVisionProvider(),
                               fusion=FakeFusion(), frame_extractor=_fake_frames)
    out = await svc.analyze(video_id="123", video_url="u", duration=30, user_id="u1")
    assert out["status"] == "completed"
    assert out["parsed_script"]["hook"] == "家人们"
    assert out["transcript"]["text"]

async def _fake_frames(video_url, max_frames):
    # 跳过真实下载/ffmpeg，返回伪 MinIO 帧 URL 列表
    return ["http://minio/ai-video/frames/123/frame_001.jpg"]
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd backend && .venv/bin/python -m pytest tests/test_video_analysis.py -k analyze -v`
Expected: FAIL — ImportError

- [ ] **Step 3: 实现 service**

```python
# backend/app/services/video_analysis_service.py
import logging
from app.config import settings
from app.providers.asr import get_asr_provider
from app.providers.vision import get_vision_provider
from app.providers.llm.qwen import QwenProvider
from app.providers.llm.mock import MockLLMProvider

logger = logging.getLogger("ai-spokesperson")

FUSION_SYSTEM = (
    "你是短视频文案分析专家。根据视频口播逐字稿和画面要点，"
    "输出 JSON：{title, hook, body, cta, selling_points:[], visual_points:[]}。"
    "hook 是开头钩子，body 是正文，cta 是行动号召，selling_points 是卖点列表，"
    "visual_points 是画面表现要点。只输出 JSON。"
)

class VideoAnalysisService:
    def __init__(self, asr=None, vision=None, fusion=None, frame_extractor=None):
        self.asr = asr or get_asr_provider()
        self.vision = vision or get_vision_provider()
        self.fusion = fusion or self._default_fusion()
        self._frame_extractor = frame_extractor  # async (video_url, max_frames)->list[url]

    def _default_fusion(self):
        if settings.QWEN_API_KEY and settings.QWEN_API_KEY not in ("", "sk-xxx"):
            return QwenProvider(api_key=settings.QWEN_API_KEY,
                                base_url=settings.QWEN_BASE_URL, model=settings.FUSION_MODEL)
        return MockLLMProvider()

    async def analyze(self, video_id: str, video_url: str, duration: int, user_id: str) -> dict:
        # 0. 护栏
        if duration and duration > settings.VIDEO_ANALYSIS_MAX_DURATION_S:
            return {"status": "failed",
                    "error_message": "视频超过5分钟，暂不支持解析"}
        try:
            # 1. 口播转写
            transcript = await self.asr.transcribe(video_url)
            # 2. 抽帧（注入式，便于测试；默认实现见 Task 8 runner）
            frame_urls = await self._frame_extractor(video_url, settings.VIDEO_ANALYSIS_MAX_FRAMES) \
                if self._frame_extractor else []
            # 3. 画面理解
            visual_desc = await self.vision.analyze_frames(
                frame_urls, "逐帧描述画面卖点、字幕、产品，归纳整体画面表现。") if frame_urls else ""
            # 4. 融合
            up = (f"口播逐字稿：\n{transcript.text}\n\n画面要点：\n{visual_desc}")
            raw = await self.fusion.generate(FUSION_SYSTEM, up)
            import json
            parsed = json.loads(raw)
            cost = self.fusion.calculate_cost(len(up)//2, len(raw)//2)
            return {
                "status": "completed",
                "transcript": {"text": transcript.text, "segments": transcript.segments},
                "visual_summary": {"frames": [{"url": u} for u in frame_urls],
                                   "summary": visual_desc},
                "parsed_script": parsed,
                "cost": cost,
            }
        except Exception as e:
            logger.exception("视频解析失败 video_id=%s", video_id)
            return {"status": "failed", "error_message": str(e)[:500]}
```

- [ ] **Step 4: 跑测试 + Commit**

Run: `cd backend && .venv/bin/python -m pytest tests/test_video_analysis.py -k analyze -v`
Expected: PASS（两个测试）

```bash
git add backend/app/services/video_analysis_service.py backend/tests/test_video_analysis.py
git commit -m "feat: VideoAnalysisService 六步编排"
```

---

## Task 8: 执行层 runner + API 端点

**Files:**
- Create: `backend/app/services/video_analysis_runner.py`（真实抽帧+上传+持久化 + 后台执行）
- Modify: `backend/app/api/videos.py`（schemas + 2 端点）
- Test: `backend/tests/test_video_analysis.py`（追加 API 测试）

- [ ] **Step 1: 实现 runner（真实帧上传 + DB 写入 + 后台任务）**

```python
# backend/app/services/video_analysis_runner.py
import os, tempfile, logging
import httpx
from sqlalchemy import select
from app.database import async_session
from app.models.db_models import VideoAnalysis, DownloadCache
from app.core.media import extract_keyframes
from app.core.storage import get_storage
from app.config import settings
from app.services.video_analysis_service import VideoAnalysisService

logger = logging.getLogger("ai-spokesperson")

async def _download_and_extract_frames(video_url: str, max_frames: int) -> list[str]:
    storage = get_storage()
    d = tempfile.mkdtemp()
    src = os.path.join(d, "v.mp4")
    async with httpx.AsyncClient(timeout=60) as c:
        r = await c.get(video_url); r.raise_for_status()
        with open(src, "wb") as f: f.write(r.content)
    frames = await extract_keyframes(src, d, max_frames=max_frames,
                                     scene_threshold=settings.VIDEO_ANALYSIS_SCENE_THRESHOLD)
    urls = []
    for i, fp in enumerate(frames):
        with open(fp, "rb") as f:
            key = f"frames/{os.path.basename(d)}/frame_{i:03d}.jpg"
            urls.append(await storage.upload(key, f.read(), content_type="image/jpeg"))
    return urls

async def run_analysis(analysis_id: str, video_id: str, video_url: str,
                       duration: int, user_id: str):
    """后台任务：执行解析并把结果写回 video_analysis 行。"""
    async with async_session() as db:
        row = await db.get(VideoAnalysis, analysis_id)
        if row is None: return
        row.status = "processing"; await db.commit()

    svc = VideoAnalysisService(frame_extractor=_download_and_extract_frames)
    result = await svc.analyze(video_id=video_id, video_url=video_url,
                               duration=duration, user_id=user_id)

    async with async_session() as db:
        row = await db.get(VideoAnalysis, analysis_id)
        row.status = result["status"]
        row.error_message = result.get("error_message")
        row.transcript = result.get("transcript")
        row.visual_summary = result.get("visual_summary")
        row.parsed_script = result.get("parsed_script")
        row.cost = result.get("cost", 0.0)
        await db.commit()
```

- [ ] **Step 2: 加 schemas + 端点到 videos.py**

```python
# 追加到 backend/app/api/videos.py
import asyncio, uuid as _uuid
from app.services.video_analysis_runner import run_analysis
from app.services.douyin_download_service import douyin_download_service
from app.database import get_db
from app.models.db_models import VideoAnalysis, DownloadCache
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import Depends

_DEFAULT_USER_ID = "67e2fb3e-33f0-40e8-a250-05b44551224f"

class AnalyzeLinkRequest(PydanticBaseModel):
    url: str

class AnalyzeLinkResponse(PydanticBaseModel):
    video_id: str
    analysis_id: str
    status: str

@router.post("/videos/analyze-from-link", response_model=AnalyzeLinkResponse)
async def analyze_from_link(req: AnalyzeLinkRequest, db: AsyncSession = Depends(get_db)):
    # 1. 确保已下载（复用下载服务，命中缓存则秒回）
    dl = await douyin_download_service.download_from_link(req.url)
    video_id, video_url, duration = dl["video_id"], dl["video_url"], dl.get("duration", 0)

    # 2. 缓存命中：已有 completed 解析直接返回
    existing = (await db.execute(select(VideoAnalysis).where(
        VideoAnalysis.video_id == video_id,
        VideoAnalysis.status == "completed"))).scalars().first()
    if existing:
        return AnalyzeLinkResponse(video_id=video_id, analysis_id=existing.id, status="completed")

    # 3. 建解析行 + 投递后台任务
    analysis_id = str(_uuid.uuid4())
    db.add(VideoAnalysis(id=analysis_id, video_id=video_id,
                         user_id=_DEFAULT_USER_ID, status="pending"))
    await db.commit()
    asyncio.create_task(run_analysis(analysis_id, video_id, video_url, duration, _DEFAULT_USER_ID))
    return AnalyzeLinkResponse(video_id=video_id, analysis_id=analysis_id, status="pending")

@router.get("/videos/analysis/{video_id}")
async def get_analysis(video_id: str, db: AsyncSession = Depends(get_db)):
    row = (await db.execute(select(VideoAnalysis).where(
        VideoAnalysis.video_id == video_id).order_by(
        VideoAnalysis.created_at.desc()))).scalars().first()
    if row is None:
        raise HTTPException(status_code=404, detail="未找到解析记录")
    return {"status": row.status, "transcript": row.transcript,
            "visual_summary": row.visual_summary, "parsed_script": row.parsed_script,
            "error_message": row.error_message}
```

- [ ] **Step 3: API 测试**（用 httpx ASGI / TestClient，mock 下载与 runner）

```python
@pytest.mark.asyncio
async def test_analyze_endpoint_creates_pending(monkeypatch):
    from httpx import AsyncClient, ASGITransport
    from app.main import app
    import app.api.videos as v
    async def fake_dl(url): return {"video_id":"7650","video_url":"u","duration":30}
    monkeypatch.setattr(v.douyin_download_service, "download_from_link", fake_dl)
    monkeypatch.setattr(v, "run_analysis", lambda *a, **k: None)  # 不真正跑
    monkeypatch.setattr(v.asyncio, "create_task", lambda coro: coro.close() or None)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        r = await c.post("/api/v1/videos/analyze-from-link", json={"url":"https://v.douyin.com/x"})
    assert r.status_code == 200
    assert r.json()["status"] in ("pending","completed")
```

- [ ] **Step 4: 跑测试 + Commit**

Run: `cd backend && .venv/bin/python -m pytest tests/test_video_analysis.py -v`
Expected: PASS

```bash
git add backend/app/services/video_analysis_runner.py backend/app/api/videos.py backend/tests/test_video_analysis.py
git commit -m "feat: 视频解析 API 端点 + 异步 runner"
```

---

## Task 9: 清理死桩 + 文档

**Files:**
- Delete: `backend/app/services/extract_service.py`
- Modify: `DEV_ENV.md`（补 ffmpeg 依赖说明）

- [ ] **Step 1: 确认无引用后删除**

Run: `cd backend && grep -rn "extract_service\|extract_from_link" app/ || echo "无引用，可删"`
Expected: 无引用

```bash
git rm backend/app/services/extract_service.py
```

- [ ] **Step 2: DEV_ENV.md 加 ffmpeg 依赖**（在「后端额外依赖」表格加一行）

```markdown
| ffmpeg | 6+ | 视频解析抽帧/转码，`brew install ffmpeg` 或 Docker 镜像内 apt 安装 |
```

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "chore: 清理 extract_service 死桩 + 补 ffmpeg 依赖文档"
```

---

## Task 10: 端到端联调（需 DashScope key）

- [ ] **Step 1: 确认 .env 的 `QWEN_API_KEY` 为真实 DashScope key**
- [ ] **Step 2: 重启后端**，前端/curl 调 `POST /api/v1/videos/analyze-from-link`，轮询 `GET /api/v1/videos/analysis/{video_id}` 直到 completed
- [ ] **Step 3: 校准 paraformer 返回字段**（Task 3 联调备注）与 qwen-max 价格（Task 5）
- [ ] **Step 4: 检查 `parsed_script` 结构与画面/口播质量，必要时调 FUSION_SYSTEM prompt**

---

## Self-Review

- **Spec 覆盖**：①口播+画面→Task3/4/7 ②DashScope 栈→Task3/4/5 ③结构化文案→Task7 FUSION_SYSTEM+Task1 parsed_script ④video_analysis 表(方案A)→Task1 ⑤>5min 拒绝→Task7 ⑥抽帧封顶12→Task2/6 ⑦缓存复用→Task8 ⑧失败处理→Task7 try/except + status=failed ⑨清理死桩→Task9。全覆盖。
- **执行层偏离**：Celery→asyncio，已在 Architecture 标注理由，service 与执行解耦保留迁移路径。
- **类型一致**：`Transcript{text,segments}`、`VideoAnalysisService(asr,vision,fusion,frame_extractor)`、`analyze()->dict{status,...}`、provider 工厂 `get_asr_provider/get_vision_provider` 在各任务间一致。
- **新增依赖**：openai/dashscope/pytest-asyncio（Task0）、ffmpeg（Task0/9）。
