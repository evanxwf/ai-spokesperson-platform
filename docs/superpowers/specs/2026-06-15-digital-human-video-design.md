# 数字人视频生成 — 设计文档

- 日期：2026-06-15
- 状态：待评审
- Plane issue：001-19
- 范围：上传数字人图片 + 口播稿 → 生成数字人口播视频（接在「视频 AI 文案解析」结果后）

## 1. 目标与背景

「视频 AI 文案解析」（001-17/18）已能从抖音爆款视频解析出结构化文案。本功能完成产品闭环：**用户用自己的数字人形象 + 解析出的口播稿，一键生成同款口播视频**。

技术链路：口播稿 → CosyVoice(DashScope) 合成音频 → OSS → D-ID talks(图片+音频) → 说话视频。

### 已确认决策

| 维度 | 决策 |
|------|------|
| 数字人驱动 | **D-ID talks API**（照片+音频→说话视频；填充现有 `did.py` 桩）|
| 语音合成 | **CosyVoice（DashScope）** 自合成音频（复用 QWEN_API_KEY）|
| 前端入口 | **接在视频解析结果后**（解析文案预填口播稿）|
| 数据模型 | **新建 `digital_human_video` 表** |
| 图片上传 | **新建上传端点存 OSS** |
| 执行层 | asyncio 后台 runner（复用 video-analysis 模式）|

### 约束
D-ID 是海外服务，图片/音频/视频出境到 `api.d-id.com`，需网络可达 + 数据出境合规（已确认接受）。

## 2. 端到端管线

异步执行（asyncio 后台任务），前端轮询。

```
上传数字人图片(→OSS) + 口播稿文本 + 选定音色
  │
  └─[异步] run_digital_human(job_id)
        0. 校验      图片格式(jpg/png)/大小(≤10MB)、口播稿长度(≤1000字)
        1. TTS       CosyVoice(DashScope) 合成口播音频 → 上传 OSS（audio_url）
        2. 驱动      D-ID POST /talks: source_url=图片OSS URL,
                     script={type:"audio", audio_url=音频OSS URL} → talk_id
        3. 轮询      D-ID GET /talks/{talk_id} 直到 done → D-ID 视频临时 URL
        4. 转存      下载 D-ID 视频 → 转存 OSS（持久 video_url）
        5. 落库      写入 digital_human_video，status=completed
```

任一步异常 → `status=failed` + `error_message`，前端轮询可见。

## 3. 组件结构

复用现有 provider 抽象（base + 实现 + mock），本地无 key 走 mock 跑通全链路。

```
app/providers/tts/dashscope.py      新增 CosyVoiceTTSProvider（DashScope TTS）
app/providers/tts/__init__.py       新增/调整 get_tts_provider() 工厂（有 key→CosyVoice，否则 mock）
app/providers/avatar/did.py         填充桩：create_video / get_video_status / wait_for_completion / calculate_cost
app/providers/avatar/__init__.py    新增 get_avatar_provider() 工厂（有 DID_API_KEY→DIDProvider，否则 mock）
app/providers/avatar/mock.py        新增 MockAvatarProvider（返回占位视频 URL）
app/core/storage.py                 复用 OSSStorage（已实现）
app/services/digital_human_service.py   新增：编排 TTS→D-ID→转存（依赖注入便于测试）
app/services/digital_human_runner.py    新增：asyncio 后台执行 + 两段 DB 写入
app/models/db_models.py             新增 DigitalHumanVideo 表
app/api/digital_human.py            新增 3 个端点
src/lib/api.ts                      新增 uploadDigitalHumanImage / createDigitalHuman / getDigitalHuman
src/components/LinkExtractTab.tsx   解析结果后新增「数字人视频生成」区块
```

### Provider 接口
- TTS（现有 `tts/base.py` 的 `TTSProvider`）：`synthesize(text, voice_id) -> bytes`（音频字节，由 service 上传 OSS）。注：需确认现有 base 接口签名，按其适配。
- Avatar（现有 `avatar/base.py` 的 `AvatarProvider`）：`create_video(audio_url, avatar_id, background_config) -> talk_id`、`get_video_status(talk_id) -> dict`、`wait_for_completion(talk_id) -> video_url`。D-ID 的"avatar_id"对应 source image URL（用 kwargs 传 source_url）。

## 4. 数据模型 `digital_human_video`

```python
class DigitalHumanVideo(Base):
    __tablename__ = "digital_human_video"
    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    source_video_id = Column(String(19))          # 关联来源解析视频 video_analysis.video_id，可空
    image_url = Column(Text, nullable=False)       # 数字人图片 OSS URL
    script_text = Column(Text, nullable=False)     # 口播稿
    voice_id = Column(String(40), nullable=False)  # CosyVoice 音色
    status = Column(String(12), nullable=False, default="pending")
    audio_url = Column(Text)                       # CosyVoice 合成音频 OSS URL
    video_url = Column(Text)                       # 最终视频 OSS URL
    did_talk_id = Column(String(64))               # D-ID 任务 ID
    error_message = Column(String(500))
    cost = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)
    __table_args__ = (
        CheckConstraint("status IN ('pending','processing','completed','failed')", name="ck_dhv_status"),
        Index("ix_dhv_user_created", "user_id", text("created_at DESC")),
    )
```
表由 `create_all` 自动建（项目既有机制，无需 alembic）。

## 5. API（`app/api/digital_human.py`，前缀 `/api/v1`）

```
POST /digital-human/upload-image   (multipart file)
  → 校验格式/大小 → 上传 OSS (avatars/{uuid}.jpg) → { image_url }

POST /digital-human/create
  req:  { image_url, script_text, voice_id, source_video_id? }
  resp: { job_id, status: "pending" }
  # 建 DigitalHumanVideo(pending) + asyncio.create_task(run_digital_human(...))

GET  /digital-human/{job_id}
  resp: { status, video_url, audio_url, error_message }
```

## 6. 前端流程（接在 `LinkExtractTab` 解析结果后）

解析完成（`analysisStep === 'done'`）后，在结构化文案下方新增「🎬 用我的数字人生成视频」区块：
- 数字人图片上传（点击/拖拽 → `uploadDigitalHumanImage` → 预览）
- 口播稿文本框：**预填 `analysis.parsed_script.body`**，可编辑
- 音色下拉：CosyVoice 预设音色（如 龙小淳/龙小夏 等，配置常量）
- 「生成视频」按钮 → `createDigitalHuman({image_url, script_text, voice_id, source_video_id})` → 轮询 `getDigitalHuman` → 展示视频播放器 + 下载按钮
- 状态：idle/uploading/generating/done/failed，与现有 LinkExtractTab 风格一致（framer-motion + tailwind + #7CB8F5）

## 7. 错误处理与护栏
- 每步 try/except → `status=failed` + `error_message`；runner 顶层兜底（参照 video-analysis）
- 图片：仅 jpg/png，≤10MB；非法 → 400
- 口播稿：≤1000 字（避免超长 TTS/视频/成本）
- D-ID 轮询：`max_wait`（如 300s）超时 → failed
- 临时文件（视频转存）用 `tempfile.TemporaryDirectory` 清理（参照 video-analysis runner 教训）

## 8. 配置（`app/config.py`）
```python
DID_API_KEY: str = ""                  # 已有
DID_BASE_URL: str = "https://api.d-id.com"
TTS_MODEL: str = "cosyvoice-v1"        # CosyVoice 模型
DEFAULT_TTS_VOICE: str = "longxiaochun"
DIGITAL_HUMAN_MAX_SCRIPT_LEN: int = 1000
DIGITAL_HUMAN_IMAGE_MAX_MB: int = 10
```

## 9. 测试
- **Provider 单测**：MockTTS/MockAvatar，验证 `digital_human_service` 编排（含失败分支、护栏拒绝）
- **API 测试**：upload-image（mock OSS）、create 投递 pending、轮询状态流转
- **真实联调**（需 DID_API_KEY + QWEN_API_KEY）：上传图片 + 口播稿 → 真实生成视频，校准 D-ID/CosyVoice 字段

## 10. 实现前需核实
1. **D-ID talks API**：认证方式（`Authorization: Basic <base64(api_key)>` 或 Bearer）、`/talks` 请求体（source_url + script.audio）、轮询字段（status/result_url）
2. **CosyVoice API**：DashScope 调用方式（`dashscope.audio.tts` SpeechSynthesizer 或 OpenAI 兼容 `/audio/speech`）、音色 id 列表、返回音频格式
3. **现有 tts/base.py 与 avatar/base.py 接口签名**：按其适配 provider 实现
4. **OSS 图片对 D-ID 可达**：D-ID 拉取 source_url 需公网（OSS 公开读已满足，同视频解析）

## 11. 非目标（YAGNI）
- 不做数字人形象训练/预制库（仅"上传一张图片即时驱动"）
- 不做视频二次编辑（字幕叠加、配乐、转场）
- 不做独立页面（仅接在解析结果后；独立入口可后续）
- 不做多音色混合 / 情感控制（单音色 MVP）
- 口播稿不做二次 AI 改写（直接用解析文案，编辑交给用户）
