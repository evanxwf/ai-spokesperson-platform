# 基于视频的 AI 文案解析 — 设计文档

- 日期：2026-06-14
- 状态：待评审
- 范围：后端新增「抖音视频 → 结构化 AI 文案」解析能力

## 1. 目标与背景

平台已能把抖音分享链接下载为 mp4（`douyin_download_service` → MinIO + `download_cache`），但**只下载、不理解内容**。现有 `extract_service.py` 是死桩（import 了不存在的 `app.providers.content.jzl`，无人调用），需清理。

本功能在「下载完成」之后接一条**异步解析流水线**：理解视频的**口播 + 画面**，产出**结构化文案**，复用现有 `{title, hook, body, cta}` 脚本结构，可进一步喂给脚本/数字人生成流程。

### 已确认的关键决策

| 维度 | 决策 |
|------|------|
| 解析对象 | 口播语音 **和** 画面视觉都要 |
| 模型栈 | 全套阿里云 DashScope（一个 key 覆盖 ASR/视觉/文本）|
| 文案形态 | 结构化拆解（hook/卖点/正文/CTA + 画面要点）|
| 数据模型 | 新建 `video_analysis` 表（方案 A）|
| 时长护栏 | `duration > 300s` 友好拒绝 |
| 抽帧上限 | 场景切变检测 + 封顶 12 帧 |

## 2. 端到端管线

异步执行（Celery，`compute` 队列），前端轮询状态。

```
抖音链接
  │
  ├─[已有] download_from_link → mp4 + 封面存 MinIO，元数据进 download_cache
  │
  └─[新增] analyze_video_task（Celery）
        0. 护栏校验   duration > 300s → 直接 failed("视频超过5分钟，暂不支持解析")
        1. 口播转写   paraformer-v2 吃 mp4/音频 URL（异步任务）→ 逐字稿(带时间戳)
        2. 关键帧抽取 ffmpeg 场景切变检测，封顶 12 帧 → 上传 MinIO
        3. 画面理解   qwen-vl-max 多图输入 → 画面卖点/字幕/产品描述
        4. 融合成稿   qwen-max/deepseek 把[逐字稿 + 画面要点] → 结构化文案 JSON
        5. 落库        写入 video_analysis，status=completed
```

**失败处理**：任一步异常 → `status=failed` + `error_message` 写库，前端轮询可见具体失败环节。

> 优化点（实现时确认）：paraformer 录音文件识别支持常见音视频格式，若能直接吃 MinIO 的 mp4 URL，则**第 1 步无需 ffmpeg 抽音轨**，ffmpeg 仅用于第 2 步抽帧。

## 3. 模型选型（DashScope 三层分工）

| 层 | 模型 | 接口形态 | 输入 |
|----|------|----------|------|
| 听（ASR）| `paraformer-v2` | `dashscope.audio.asr.Transcription.async_call(file_urls=[...])` → `wait/fetch` 轮询，**原生 SDK 非 OpenAI 兼容** | MinIO 文件 URL |
| 看（视觉）| `qwen-vl-max` | OpenAI 兼容模式（复用现有 qwen base_url `…/compatible-mode/v1`），messages 多 `image_url` block | MinIO 图片 URL |
| 写（融合）| `qwen-max` 或现有 `deepseek` | 复用现有 `LLMProvider.generate()` | 文本 |

- 北京区 ASR base URL：`https://dashscope.aliyuncs.com/api/v1`；视觉/文本用 `…/compatible-mode/v1`。注意区域与 key 对应。
- `qwen-vl-max` 可选 `vl_high_resolution_images=True` 提高分辨率（按成本权衡，默认关闭）。
- ASR 与视觉输入均为 URL 直传，无需额外上传文件（MinIO bucket 已设公开读）。

## 4. 组件结构

全部沿用现有 provider 抽象模式（`base.py` + `dashscope` 实现 + `mock.py`），本地无 key 时用 mock 跑通全链路。

```
app/providers/asr/      base.py + dashscope.py(paraformer) + mock.py   ← 新增
app/providers/vision/   base.py + dashscope.py(qwen-vl)   + mock.py   ← 新增
app/providers/llm/      复用 qwen/deepseek 做融合（不改）
app/core/media.py       ffmpeg 封装：extract_keyframes()（及可选 extract_audio()）  ← 新增
app/services/video_analysis_service.py   编排 0~5 步管线   ← 新增
app/tasks/video_pipeline.py   新增 analyze_video_task（compute 队列）
app/api/videos.py    POST /videos/analyze-from-link  +  GET /videos/analysis/{video_id}
```

清理：删除死桩 `app/services/extract_service.py`（及其对不存在的 `providers.content.jzl` 的引用）。

### Provider 接口草案

```python
# asr/base.py
class ASRProvider(ABC):
    async def transcribe(self, file_url: str, language_hints: list[str] = ["zh","en"]) -> Transcript: ...
    # Transcript: { text: str, segments: [{begin_ms, end_ms, text}] }

# vision/base.py
class VisionProvider(ABC):
    async def analyze_frames(self, image_urls: list[str], prompt: str) -> str: ...
```

## 5. 数据模型（方案 A：新建表）

```python
class VideoAnalysis(Base):
    __tablename__ = "video_analysis"
    id              = Column(UUID, primary_key=True, default=_new_uuid)
    video_id        = Column(String(19), nullable=False, index=True)  # 软关联 download_cache.video_id；是否加硬 FK 见 §9.4
    user_id         = Column(UUID, ForeignKey("users.id"), nullable=False)
    status          = Column(String(12), nullable=False, default="pending")  # pending/processing/completed/failed
    transcript      = Column(JSONB)   # { text, segments:[{begin_ms,end_ms,text}] }
    visual_summary  = Column(JSONB)   # { frames:[{url, desc}], summary }
    parsed_script   = Column(JSONB)   # { title, hook, body, cta, selling_points:[], visual_points:[] }
    error_message   = Column(String(500))
    cost            = Column(Float, default=0.0)
    created_at      = Column(DateTime(tz=True), default=_now)
    updated_at      = Column(DateTime(tz=True), default=_now, onupdate=_now)

    __table_args__ = (
        CheckConstraint("status IN ('pending','processing','completed','failed')", name="ck_va_status"),
        Index("ix_video_analysis_video_id", "video_id"),
    )
```

- 解析结果按 `video_id` 缓存复用：同一视频已 `completed` 则直接返回，不重复解析（可加 `?force=true` 重解析）。
- 注意：`download_cache.video_id` 当前是 `unique` 普通列，建外键前需确认；若不便加 FK，则用普通索引列软关联。
- 建表沿用项目机制：`Base.metadata.create_all`（ORM 已是最终态）。**新增表后无需 alembic upgrade**，参照项目既有初始化方式。

## 6. API 端点

```
POST /api/v1/videos/analyze-from-link
  req:  { url: str }                 # 抖音分享链接；内部先确保已下载（复用 download_from_link），再投递解析任务
  resp: { video_id, analysis_id, status:"pending" }

GET  /api/v1/videos/analysis/{video_id}
  resp: { status, transcript?, visual_summary?, parsed_script?, error_message? }
```

前端轮询 `GET` 直到 `completed`/`failed`（与现有视频任务轮询模式一致）。

## 7. 错误处理与护栏

- 时长护栏：入口读 `download_cache.duration`，`> 300s` 直接拒绝（不投递任务）。
- 抽帧上限 12；ffmpeg 失败 → failed。
- DashScope 超时/限流：复用现有 provider 的重试逻辑；ASR 异步任务有自身轮询超时。
- 成本记录：每步累加写入 `cost`。
- 链接非抖音格式：复用现有 `download_from_link` 的校验与报错。

## 8. 测试策略

- **Provider 单测**：mock ASR/vision provider，验证 `video_analysis_service` 编排逻辑（含失败分支、>5min 拒绝、缓存命中）。
- **media.py 单测**：用一段短样例视频验证 `extract_keyframes` 帧数封顶与场景切变。
- **集成（可选，需 key）**：真实 DashScope 跑一条短视频，校验 transcript/parsed_script 结构。
- **API 测试**：`analyze-from-link` 投递 + `analysis/{id}` 轮询状态流转。

## 9. 实现前需确认的事项

1. **ffmpeg 安装**：后端开发环境 + Docker 镜像加 ffmpeg。
2. **paraformer 是否直接吃 mp4 URL**：若是，省掉抽音轨步骤。
3. **DashScope 区域与 key**：确认 `.env` 的 `DASHSCOPE_API_KEY` 对应区域（北京区 ASR 用 `/api/v1`）。
4. **download_cache.video_id 外键可行性**：决定硬 FK 还是软关联索引。
5. **融合模型选择**：`qwen-max` vs 现有 `deepseek`（按文案质量/成本试跑后定）。

## 10. 非目标（YAGNI）

- 不做「直接仿写生成新脚本」（本期只做结构化拆解；仿写可作为后续基于 `parsed_script` 的独立功能）。
- 不支持抖音以外平台。
- 不做实时流式解析（统一异步批处理）。
- 不做多语言（默认中英 `language_hints`）。
