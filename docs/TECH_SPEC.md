# AI 口播短视频生成平台 —— AI 生成能力技术方案

> 版本: v1.0  
> 日期: 2026-06-08  
> 状态: 技术设计  
> 关联: PRD v0.1

---

## 目录

- [1. 总体架构](#1-总体架构)
- [2. AI 脚本生成服务](#2-ai-脚本生成服务)
- [3. TTS 配音服务](#3-tts-配音服务)
- [4. 数字人口播服务](#4-数字人口播服务)
- [5. 字幕生成服务](#5-字幕生成服务)
- [6. 视频模板合成服务](#6-视频模板合成服务)
- [7. 批量任务调度系统](#7-批量任务调度系统)
- [8. 素材存储与管理](#8-素材存储与管理)
- [9. 错误处理与重试机制](#9-错误处理与重试机制)
- [10. 成本与性能优化](#10-成本与性能优化)
- [11. API 汇总](#11-api-汇总)

---

## 1. 总体架构

### 1.1 服务拓扑

```
                    ┌─────────────────┐
                    │   Web Frontend  │
                    │  (React SPA)    │
                    └────────┬────────┘
                             │ HTTP/WebSocket
                    ┌────────▼────────┐
                    │   API Gateway   │  ← FastAPI / NestJS
                    │  (鉴权/限流/路由) │
                    └────────┬────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
┌───────▼───────┐  ┌────────▼────────┐  ┌───────▼───────┐
│   PostgreSQL  │  │     Redis       │  │   MinIO/OSS   │
│  (业务数据)    │  │ (缓存/队列/状态) │  │  (对象存储)    │
└───────────────┘  └─────────────────┘  └───────────────┘
        │                    │                    │
        └────────────────────┼────────────────────┘
                             │
                    ┌────────▼────────┐
                    │  Celery Workers  │
                    │  (异步任务队列)   │
                    └────────┬────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
┌───────▼───────┐  ┌────────▼────────┐  ┌───────▼───────┐
│  LLM Service   │  │  TTS Service    │  │ Digital Human │
│ (DeepSeek/     │  │ (火山/讯飞/     │  │ (HeyGen/D-ID/ │
│  Qwen/GPT)     │  │  ElevenLabs)    │  │  硅基智能)     │
└───────────────┘  └─────────────────┘  └───────────────┘
                             │
                    ┌────────▼────────┐
                    │  FFmpeg/        │
                    │  Remotion       │
                    │ (视频合成引擎)   │
                    └─────────────────┘
```

### 1.2 核心数据流

单条视频生成的完整流水线：

```
用户提交生成请求
    │
    ▼
[1] AI 脚本生成 ──→ LLM API ──→ Script (文本)
    │
    ▼
[2] TTS 配音 ────→ TTS API ──→ Audio (MP3/WAV)
    │                                    │
    ▼                                    ▼
[3] 数字人口播 ──→ Digital Human API  ←─┘
    │                    │
    ▼                    ▼
              Avatar Video (MP4, 带Alpha/绿幕)
    │
    ▼
[4] 字幕生成 ────→ 文本对齐算法 ──→ Subtitle (SRT/ASS)
    │
    ▼
[5] 视频合成 ────→ FFmpeg/Remotion
    │                    │
    │    ┌───────────────┼───────────────┐
    │    ▼               ▼               ▼
    │  Background    Title Layer    Sticker Layer
    │  (图片/视频)    (文字标题)     (动态贴纸)
    │
    ▼
Final Video (1080x1920 MP4) + Cover + Subtitle
    │
    ▼
对象存储 (MinIO/OSS) + CDN
    │
    ▼
用户下载
```

### 1.3 技术选型

| 模块 | 技术方案 | 选型理由 |
|------|---------|---------|
| API 框架 | FastAPI (Python) | 异步支持好，生态成熟，AI 集成友好 |
| 数据库 | PostgreSQL 15 | JSONB 支持灵活 schema，事务可靠 |
| 缓存/队列 | Redis 7 | 支持 Stream、Pub/Sub，Celery 后端 |
| 任务队列 | Celery + Redis | 成熟稳定，支持定时任务、重试、监控 |
| 对象存储 | MinIO (开发) / 阿里云 OSS (生产) | S3 兼容，成本低 |
| 视频处理 | FFmpeg 6 + Python subprocess | 成熟可靠，功能完备 |
| 高级模板 | Remotion (React + Lambda) | React 生态，可编程动画 |
| LLM | DeepSeek-V3 / Qwen-Max / GPT-4o | 中文能力强，成本低 |
| TTS | 火山引擎 + ElevenLabs | 中文自然度高，音色丰富 |
| 数字人 | HeyGen API / D-ID / 硅基智能 | API 成熟，效果优质 |

---

## 2. AI 脚本生成服务

### 2.1 功能定义

根据用户输入的行业、场景、商品信息，生成多条口播脚本，每条包含：
- 口播正文（30-60 秒朗读量，约 80-200 字）
- 视频标题（3 个候选）
- 封面文案（1 句Hook）
- 话题标签（5-10 个）

### 2.2 Prompt 工程架构

采用 **分层 Prompt 模板** 设计：

```python
class ScriptPromptBuilder:
    """脚本生成 Prompt 构建器"""

    # 系统级 Prompt（固定）
    SYSTEM_PROMPT = """你是一位资深短视频文案策划专家，精通各行业的口播短视频文案创作。
你的文案风格接地气、有感染力、符合短视频平台（抖音/小红书/视频号）的算法偏好。
输出必须严格遵循 JSON 格式。"""

    # 风格定义库
    STYLES = {
        "种草型": {
            "description": "软植入、真实体验分享、营造向往感",
            "tone": "亲切、真实、分享感",
            "structure": "痛点引入 → 产品出现 → 使用体验 → 效果展示 → 软性引导",
            "examples": ["姐妹们，我发现了一个宝藏...", "最近被种草了这款..."]
        },
        "获客型": {
            "description": "直击需求、制造紧迫感、引导留资",
            "tone": "直接、有冲击力、紧迫感",
            "structure": "问题放大 → 解决方案 → 限时优惠 → 行动号召",
            "examples": ["如果你也在为XX烦恼，一定要看完...", "最后3天，名额有限..."]
        },
        "成交型": {
            "description": "促销驱动、价格锚点、临门一脚",
            "tone": "热情、促销感、不可错过",
            "structure": "福利预告 → 产品介绍 → 价格对比 → 限时催促 → 下单引导",
            "examples": ["今天这个价，我自己都震惊了...", "平时299，今天只要..."]
        },
        "知识型": {
            "description": "专业科普、建立信任、软转化",
            "tone": "专业、易懂、有温度",
            "structure": "常见误区 → 专业解读 → 实用建议 → 服务引导",
            "examples": ["90%的人都不知道...", "从业10年，今天告诉你真相..."]
        },
        "招商型": {
            "description": "项目展示、收益描绘、加盟引导",
            "tone": "自信、有数据、有前景",
            "structure": "市场机遇 → 项目优势 → 成功案例 → 加盟政策 → 联系方式",
            "examples": ["2026年最火爆的赛道...", "我们的合作伙伴已经..."]
        }
    }

    # 行业约束库
    INDUSTRY_RULES = {
        "餐饮美食": {"keywords": ["好吃", "打卡", "优惠", "套餐"], "forbidden": ["最", "第一", "国家级"]},
        "房产销售": {"keywords": ["地段", "户型", "精装", "优惠"], "forbidden": ["投资回报", "保值增值", "稳赚"]},
        "电商零售": {"keywords": ["秒杀", "限量", "正品", "福利"], "forbidden": ["全网最低", "假一赔万"]},
        "医疗健康": {"keywords": ["专业", "检查", "优惠"], "forbidden": ["治愈", "根治", "100%有效"]},
        "金融服务": {"keywords": ["额度", "利率", "审批快"], "forbidden": ["保本", "零风险", "稳赚不赔"]}
    }

    def build(self, industry: str, scene: str, style: str,
              product_info: dict, version_count: int = 3) -> str:
        """构建完整 Prompt"""
        user_prompt = f"""请为以下商品/服务生成 {version_count} 个不同角度的口播短视频脚本：

【行业】{industry}
【场景】{scene}
【风格】{style} — {self.STYLES[style]['description']}
【语调】{self.STYLES[style]['tone']}
【结构参考】{self.STYLES[style]['structure']}

【商品信息】
- 商品名称：{product_info.get('name', '')}
- 核心卖点：{product_info.get('selling_points', '')}
- 目标受众：{product_info.get('target_audience', '')}
- 促销信息：{product_info.get('promotion', '')}
- 价格信息：{product_info.get('price', '')}

【约束条件】
1. 口播正文控制在 80-200 字，朗读时长 30-60 秒
2. 语言口语化、接地气，避免书面语
3. 禁止使用绝对化用语：{', '.join(self.INDUSTRY_RULES.get(industry, {}).get('forbidden', []))}
4. 必须包含 Hook 开头（前3秒抓人眼球）
5. 包含至少 1 个行动号召（CTA）

【输出格式】严格 JSON：
{{
  "scripts": [
    {{
      "version": "A",
      "title": "标题",
      "hook": "前3秒Hook话术",
      "body": "完整口播正文",
      "cta": "行动号召",
      "duration_estimate": "35秒",
      "word_count": 120,
      "keywords_highlight": ["关键词1", "关键词2"]
    }}
  ],
  "titles": ["标题1", "标题2", "标题3"],
  "cover_text": "封面文案",
  "hashtags": ["#标签1", "#标签2"],
  "suggested_bgm_mood": "背景音乐风格建议"
}}"""
        return user_prompt
```

### 2.3 API 设计

```python
# POST /api/v1/scripts/generate
class ScriptGenerateRequest(BaseModel):
    industry: str           # 行业枚举
    scene: str              # 场景枚举
    style: str              # 风格枚举
    product_name: str
    selling_points: str
    target_audience: Optional[str] = None
    promotion: Optional[str] = None
    price: Optional[str] = None
    duration: int = 30      # 目标时长（秒）
    version_count: int = 3  # 生成版本数 1-5
    tone: Optional[str] = None  # 自定义语调

class ScriptGenerateResponse(BaseModel):
    id: str                 # 脚本批次 ID
    scripts: List[Script]   # 多个版本脚本
    titles: List[str]       # 标题候选
    cover_text: str         # 封面文案
    hashtags: List[str]     # 话题标签
    cost: float             # 生成成本（tokens）
    latency_ms: int         # 耗时

# GET /api/v1/scripts/{script_id}
# GET /api/v1/scripts/history?page=1&limit=20
# POST /api/v1/scripts/{script_id}/favorite
# DELETE /api/v1/scripts/{script_id}
```

### 2.4 实现方案

```python
import json
import asyncio
from openai import AsyncOpenAI
from tenacity import retry, stop_after_attempt, wait_exponential

class ScriptService:
    def __init__(self):
        self.client = AsyncOpenAI(
            api_key=settings.DEEPSEEK_API_KEY,
            base_url="https://api.deepseek.com/v1"
        )
        self.prompt_builder = ScriptPromptBuilder()
        self.cache = RedisCache(prefix="script:", ttl=3600)

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
    async def generate(self, request: ScriptGenerateRequest) -> ScriptGenerateResponse:
        # 1. 构建缓存 key
        cache_key = self._build_cache_key(request)
        cached = await self.cache.get(cache_key)
        if cached:
            return ScriptGenerateResponse(**cached)

        # 2. 构建 Prompt
        prompt = self.prompt_builder.build(
            industry=request.industry,
            scene=request.scene,
            style=request.style,
            product_info=request.dict(),
            version_count=request.version_count
        )

        # 3. 调用 LLM
        start_time = time.time()
        response = await self.client.chat.completions.create(
            model="deepseek-chat",  # 或 "qwen-max", "gpt-4o"
            messages=[
                {"role": "system", "content": self.prompt_builder.SYSTEM_PROMPT},
                {"role": "user", "content": prompt}
            ],
            temperature=0.8,
            max_tokens=2048,
            response_format={"type": "json_object"}  # 强制 JSON 输出
        )
        latency_ms = int((time.time() - start_time) * 1000)

        # 4. 解析并校验
        result = json.loads(response.choices[0].message.content)
        validated = self._validate_and_fix(result, request)

        # 5. 记录成本
        cost = {
            "input_tokens": response.usage.prompt_tokens,
            "output_tokens": response.usage.completion_tokens,
            "cost_cny": self._calculate_cost(response.usage)
        }

        # 6. 写入数据库 + 缓存
        script_record = await self.db.scripts.insert({
            **validated,
            "request": request.dict(),
            "cost": cost,
            "latency_ms": latency_ms,
            "model": response.model
        })
        await self.cache.set(cache_key, {**validated, "id": str(script_record.id)})

        return ScriptGenerateResponse(
            id=str(script_record.id),
            **validated,
            cost=cost["cost_cny"],
            latency_ms=latency_ms
        )

    def _validate_and_fix(self, result: dict, request: ScriptGenerateRequest) -> dict:
        """校验并修复 LLM 输出"""
        # 确保字段完整
        scripts = result.get("scripts", [])
        for i, script in enumerate(scripts):
            script["version"] = chr(65 + i)  # A, B, C...
            script["word_count"] = len(script.get("body", ""))
            script.setdefault("hook", script["body"][:30] if script.get("body") else "")
            script.setdefault("cta", "点击了解更多")
            script.setdefault("keywords_highlight", [])

        result.setdefault("titles", ["", "", ""])
        result.setdefault("cover_text", "")
        result.setdefault("hashtags", [])
        return result
```

### 2.5 模板库系统

预置脚本模板，用户可直接使用或基于模板修改：

```python
# 模板数据模型
class ScriptTemplate(BaseModel):
    id: str
    category: str           # 行业分类
    scene: str              # 适用场景
    style: str              # 脚本风格
    name: str               # 模板名称
    description: str        # 模板说明
    template_body: str      # 模板正文（含变量占位符）
    variables: List[VariableDef]  # 变量定义
    example_fill: dict      # 示例填充
    usage_count: int = 0    # 使用次数
    rating: float = 5.0     # 评分

# 模板示例
template = ScriptTemplate(
    id="tpl-001",
    category="餐饮美食",
    scene="门店推广",
    style="种草型",
    name="新店探店种草",
    template_body="""姐妹们，最近发现了一家超棒的{{restaurant_type}}！就在{{location}}。

{{dish_name}}真的绝了，{{taste_description}}。

现在开业期间{{promotion}}，人均只要{{price}}，性价比超高！

我已经带了好几个朋友来，都说好吃。环境也很{{ambiance}}，特别适合{{occasion}}。

{{cta}}""",
    variables=[
        VariableDef(name="restaurant_type", label="餐厅类型", type="select",
                   options=["火锅店", "烧烤店", "日料店", "西餐厅"]),
        VariableDef(name="location", label="位置", type="text"),
        VariableDef(name="dish_name", label="招牌菜", type="text"),
        VariableDef(name="taste_description", label="口味描述", type="text"),
        VariableDef(name="promotion", label="优惠活动", type="text"),
        VariableDef(name="price", label="人均消费", type="text"),
        VariableDef(name="ambiance", label="环境描述", type="text"),
        VariableDef(name="occasion", label="适用场合", type="text"),
        VariableDef(name="cta", label="行动号召", type="text"),
    ]
)
```

---

## 3. TTS 配音服务

### 3.1 功能定义

将口播脚本转换为自然语音音频，支持：
- 多音色选择（男女、年龄、风格）
- 语速调节（0.5x - 2.0x）
- 停顿控制（标点停顿、段落停顿）
- 情绪风格（平稳、热情、温柔、严肃）

### 3.2 多供应商架构

```python
from abc import ABC, abstractmethod

class TTSProvider(ABC):
    """TTS 供应商抽象基类"""

    @abstractmethod
    async def synthesize(self, text: str, voice_id: str,
                        speed: float = 1.0, **kwargs) -> bytes:
        """返回音频文件 bytes (MP3/WAV)"""
        pass

    @abstractmethod
    async def get_voices(self) -> List[Voice]:
        """获取可用音色列表"""
        pass

    @abstractmethod
    def calculate_cost(self, text_length: int) -> float:
        """计算成本（元）"""
        pass


# ── 火山引擎 TTS ──────────────────────────────
class VolcanoTTS(TTSProvider):
    """火山引擎 TTS — 中文效果最佳"""

    VOICE_MAP = {
        "zh_female_qingxin": {"name": "清新女声", "gender": "female", "style": "清新"},
        "zh_female_warm": {"name": "温暖女声", "gender": "female", "style": "温柔"},
        "zh_male_professional": {"name": "专业男声", "gender": "male", "style": "专业"},
        "zh_male_energetic": {"name": "活力男声", "gender": "male", "style": "热情"},
        # ... 更多音色
    }

    async def synthesize(self, text: str, voice_id: str,
                        speed: float = 1.0, volume: float = 1.0,
                        pitch: int = 0, **kwargs) -> bytes:
        request = {
            "app": {"appid": settings.VOLCANO_APP_ID, "token": settings.VOLCANO_TOKEN},
            "user": {"uid": kwargs.get("user_id", "default")},
            "audio": {
                "voice_type": voice_id,
                "encoding": "mp3",
                "speed_ratio": speed,
                "volume_ratio": volume,
                "pitch_ratio": 1.0 + pitch / 100,
            },
            "request": {
                "reqid": str(uuid.uuid4()),
                "text": text,
                "operation": "query",
                "with_frontend": 1,  # 启用 SSML 前端
                "frontend_type": "unitSinger"
            }
        }
        # WebSocket 长连接发送
        async with websockets.connect(self.ws_url) as ws:
            await ws.send(json.dumps(request))
            audio_chunks = []
            async for message in ws:
                resp = json.loads(message)
                if resp["code"] != 30000000:
                    raise TTSError(resp["message"])
                if "data" in resp and resp["data"]:
                    audio_chunks.append(base64.b64decode(resp["data"]))
                if resp.get("end_flag") == 1:
                    break
            return b"".join(audio_chunks)


# ── ElevenLabs TTS ────────────────────────────
class ElevenLabsTTS(TTSProvider):
    """ElevenLabs — 英文效果最佳，支持 Voice Clone"""

    async def synthesize(self, text: str, voice_id: str,
                        speed: float = 1.0, stability: float = 0.5,
                        similarity: float = 0.75, **kwargs) -> bytes:
        url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
        payload = {
            "text": text,
            "model_id": "eleven_multilingual_v2",
            "voice_settings": {
                "stability": stability,
                "similarity_boost": similarity,
                "speed": speed
            }
        }
        async with httpx.AsyncClient() as client:
            resp = await client.post(url, json=payload,
                                     headers={"xi-api-key": settings.ELEVENLABS_API_KEY})
            return resp.content


# ── TTS 工厂 ──────────────────────────────────
class TTSFactory:
    PROVIDERS = {
        "volcano": VolcanoTTS,
        "xunfei": XunfeiTTS,
        "elevenlabs": ElevenLabsTTS,
        "azure": AzureTTS,
    }

    @classmethod
    def get_provider(cls, provider_name: str) -> TTSProvider:
        return cls.PROVIDERS[provider_name]()
```

### 3.3 音频处理流水线

```python
class AudioPipeline:
    """音频后处理流水线"""

    async def process(self, raw_audio: bytes, config: AudioConfig) -> bytes:
        # 1. 格式标准化（统一为 WAV）
        audio = await self._normalize_format(raw_audio)

        # 2. 音量标准化（-16 LUFS 响度标准）
        audio = await self._normalize_loudness(audio, target_lufs=-16.0)

        # 3. 首尾静音裁剪
        audio = await self._trim_silence(audio, head_ms=200, tail_ms=500)

        # 4. 添加片头/片尾音（可选）
        if config.intro_sound:
            audio = await self._mix_intro(audio, config.intro_sound)

        # 5. 编码输出（MP3 / AAC）
        return await self._encode(audio, format="mp3", bitrate="192k")

    async def _normalize_loudness(self, audio: AudioSegment, target_lufs: float) -> AudioSegment:
        """使用 ffmpeg-normalize 进行响度标准化"""
        # ffmpeg -i input.wav -af loudnorm=I=-16:TP=-1.5:LRA=11 output.wav
        pass

    async def get_duration(self, audio: bytes) -> float:
        """获取音频时长（秒）"""
        # ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1
        pass
```

### 3.4 API 设计

```python
# POST /api/v1/tts/synthesize
class TTSSynthesizeRequest(BaseModel):
    script_id: Optional[str] = None   # 关联脚本（二选一）
    text: Optional[str] = None        # 直接输入文本
    voice_id: str                     # 音色 ID
    provider: str = "volcano"         # 供应商
    speed: float = 1.0                # 语速 0.5-2.0
    pitch: int = 0                    # 音调 -10~+10
    emotion: str = "neutral"          # 情绪风格
    pause_config: Optional[dict] = None  # 停顿配置

class TTSSynthesizeResponse(BaseModel):
    id: str
    audio_url: str           # 音频文件 URL
    duration: float          # 音频时长（秒）
    waveform_data: List[float]  # 波形数据（用于前端可视化）
    cost: float
    latency_ms: int

# GET /api/v1/tts/voices?provider=volcano&language=zh
# GET /api/v1/tts/{audio_id}/preview
# DELETE /api/v1/tts/{audio_id}
```

---

## 4. 数字人口播服务

### 4.1 功能定义

根据音频和选定的数字人形象，生成口播视频（带透明背景或绿幕）。

MVP 阶段接入第三方 API，后续考虑自研降本。

### 4.2 供应商对比

| 供应商 | 优点 | 缺点 | 价格（参考） |
|--------|------|------|-------------|
| **HeyGen** | API 成熟、多语言、口型同步好 | 价格较高、国内访问需优化 | $2-3/分钟 |
| **D-ID** | 照片即可驱动、接入简单 | 效果一般、中文口型弱 | $1.5-2.分钟 |
| **硅基智能** | 中文效果好、国内服务 | 音色选择较少 | ¥0.5-2/分钟 |
| **百度曦灵** | 大厂背书、套餐灵活 | API 复杂度较高 | 按量计费 |
| **商汤如影** | 2D/3D 都有、效果好 | 需商务对接 | 企业定价 |

### 4.3 HeyGen API 集成方案

```python
class HeyGenProvider:
    """HeyGen 数字人 API 集成"""

    BASE_URL = "https://api.heygen.com/v2"

    async def create_video(self, request: AvatarVideoRequest) -> str:
        """创建数字人口播视频，返回 video_id"""
        payload = {
            "video_inputs": [{
                "character": {
                    "type": "avatar",
                    "avatar_id": request.avatar_id,
                    "avatar_style": "normal"  # normal / circular
                },
                "voice": {
                    "type": "audio",
                    "audio_url": request.audio_url,  # 上传的 TTS 音频 URL
                    # 或使用内置 voice：
                    # "type": "text",
                    # "voice_id": "...",
                    # "input_text": "..."
                },
                "background": {
                    "type": "color",  # color / image / video
                    "value": "#00FF00"  # 绿幕，后续抠图合成
                }
            }],
            "dimension": {
                "width": 1080,
                "height": 1920  # 9:16 竖屏
            },
            "caption": False  # 我们自己合成字幕
        }

        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{self.BASE_URL}/video/generate",
                json=payload,
                headers={"X-Api-Key": settings.HEYGEN_API_KEY}
            )
            result = resp.json()
            return result["data"]["video_id"]

    async def get_video_status(self, video_id: str) -> dict:
        """轮询视频生成状态"""
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"{self.BASE_URL}/video/status?video_id={video_id}",
                headers={"X-Api-Key": settings.HEYGEN_API_KEY}
            )
            result = resp.json()
            return {
                "status": result["data"]["status"],  # pending / processing / completed / failed
                "video_url": result["data"].get("video_url"),
                "thumbnail_url": result["data"].get("thumbnail_url"),
                "duration": result["data"].get("duration"),
                "error": result["data"].get("error")
            }

    async def wait_for_completion(self, video_id: str,
                                   poll_interval: int = 5,
                                   max_wait: int = 300) -> str:
        """轮询等待视频完成，返回最终视频 URL"""
        for _ in range(max_wait // poll_interval):
            status = await self.get_video_status(video_id)
            if status["status"] == "completed":
                return status["video_url"]
            elif status["status"] == "failed":
                raise AvatarVideoError(status["error"])
            await asyncio.sleep(poll_interval)
        raise TimeoutError(f"Video generation timed out: {video_id}")
```

### 4.4 数字人管理

```python
# 数字人数据模型
class Avatar(BaseModel):
    id: str
    name: str                    # 名称："小雅-商务女"
    provider: str                # heygen / did / guiji / custom
    provider_avatar_id: str      # 供应商侧 ID
    gender: str                  # male / female
    style: str                   # professional / casual / friendly / luxury
    age_range: str               # 20-30 / 30-40 / 40-50
    clothing: str                # 商务装 / 休闲装 / 正装
    preview_image_url: str       # 预览图
    preview_video_url: str       # 预览视频（5秒）
    supported_languages: List[str]
    is_active: bool = True
    usage_count: int = 0
    cost_per_minute: float       # 每分钟成本

    # 自研数字人扩展字段
    is_custom: bool = False      # 是否为定制数字人
    trained_by: Optional[str] = None  # 训练者用户 ID
    training_status: Optional[str] = None  # pending / training / ready / failed
```

### 4.5 API 设计

```python
# GET /api/v1/avatars — 获取数字人列表（支持筛选）
# GET /api/v1/avatars/{avatar_id} — 获取详情
# GET /api/v1/avatars/{avatar_id}/preview — 获取预览视频

# POST /api/v1/avatar-videos
class AvatarVideoRequest(BaseModel):
    script_id: str
    audio_id: str                 # TTS 生成的音频
    avatar_id: str                # 数字人 ID
    background_config: dict       # 背景配置
    caption_config: Optional[dict] = None  # 字幕配置

class AvatarVideoResponse(BaseModel):
    id: str
    status: str                   # queued / processing / completed / failed
    avatar_video_url: Optional[str] = None  # 数字人视频（绿幕/透明）
    progress: float = 0.0
    estimated_duration: float
    cost: float
```

---

## 5. 字幕生成服务

### 5.1 功能定义

根据脚本文本和音频时长，生成精准时间轴字幕文件，支持：
- SRT / ASS / VTT 格式输出
- 关键词高亮
- 短视频大字幕样式
- 逐字高亮（后续）

### 5.2 技术方案

```python
class SubtitleService:
    """字幕生成服务"""

    def __init__(self):
        # 方式1：基于音频的语音识别对齐（更精准）
        self.asr = ASRProvider()
        # 方式2：基于文本和音频时长的估算（无需额外 ASR 调用）
        self.estimator = DurationEstimator()

    async def generate(self, script_text: str, audio_duration: float,
                       style: SubtitleStyle = SubtitleStyle.DEFAULT) -> SubtitleResult:
        """
        生成字幕的两种模式：
        1. 精准模式：先用 ASR 识别音频得到时间戳（成本高）
        2. 估算模式：基于文本分词和平均语速估算（MVP 阶段）
        """
        # MVP 阶段使用估算模式
        words = self._segment_text(script_text)
        word_durations = self._estimate_word_timing(words, audio_duration)

        # 构建字幕条目
        subtitles = []
        for i, (word, start, end) in enumerate(word_durations):
            subtitles.append(SubtitleEntry(
                index=i + 1,
                start_time=start,
                end_time=end,
                text=word["text"],
                is_highlight=word["text"] in self._extract_keywords(script_text)
            ))

        # 合并短句（每句 3-6 字，适合短视频大字幕）
        merged = self._merge_sentences(subtitles, max_chars_per_line=6)

        # 生成多格式输出
        srt = self._to_srt(merged)
        ass = self._to_ass(merged, style)  # 含样式
        vtt = self._to_vtt(merged)

        return SubtitleResult(
            srt_content=srt,
            ass_content=ass,
            vtt_content=vtt,
            entries=merged,
            duration=audio_duration
        )

    def _segment_text(self, text: str) -> List[dict]:
        """使用 jieba 分词，保留标点"""
        import jieba
        words = list(jieba.cut(text))
        return [{"text": w, "is_punct": w in "，。！？、；："} for w in words]

    def _estimate_word_timing(self, words: List[dict],
                               total_duration: float) -> List[tuple]:
        """基于平均语速估算每个字的时间戳"""
        # 中文平均语速：4-5 字/秒
        # 标点增加停顿：0.3-0.5 秒
        base_duration = total_duration / len([w for w in words if not w["is_punct"]])

        current_time = 0.0
        results = []
        for word in words:
            duration = base_duration * 1.5 if word["is_punct"] else base_duration
            results.append((word, current_time, current_time + duration))
            current_time += duration

        return results

    def _to_ass(self, entries: List[SubtitleEntry],
                style: SubtitleStyle) -> str:
        """生成 ASS 字幕（支持高级样式）"""
        ass_template = """[Script Info]
Title: AI Generated Subtitle
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{font},{size},&H00FFFFFF,&H000000FF,&H00000000,&H80000000,{bold},0,0,0,100,100,0,0,1,{outline},{shadow},2,20,20,80,1
Style: Highlight,{font},{size},&H00FFDD00,&H000000FF,&H00000000,&H80000000,{bold},0,0,0,100,100,0,0,1,{outline},{shadow},2,20,20,80,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""".format(
            font=style.font_name,
            size=style.font_size,
            bold="1" if style.bold else "0",
            outline=style.outline_width,
            shadow=style.shadow_depth
        )

        lines = [ass_template]
        for entry in entries:
            style_name = "Highlight" if entry.is_highlight else "Default"
            start = self._format_ass_time(entry.start_time)
            end = self._format_ass_time(entry.end_time)
            lines.append(f"Dialogue: 0,{start},{end},{style_name},,0,0,0,,{entry.text}")

        return "\n".join(lines)


@dataclass
class SubtitleStyle:
    """短视频字幕样式"""
    font_name: str = "Noto Sans SC Bold"  # 思源黑体粗体
    font_size: int = 56                   # 大字幕
    bold: bool = True
    outline_width: int = 3                # 描边宽度
    shadow_depth: int = 2                 # 阴影深度
    primary_color: str = "#FFFFFF"        # 主色
    highlight_color: str = "#FFDD00"      # 高亮色
    position: str = "bottom"              # 位置
    max_chars_per_line: int = 6           # 每行最多字数
```

### 5.3 短视频大字幕特效

```python
class SubtitleEffect:
    """短视频风格字幕特效（使用 FFmpeg drawtext 滤镜）"""

    def build_ffmpeg_filter(self, subtitle_file: str, style: SubtitleStyle) -> str:
        """构建 FFmpeg 字幕叠加滤镜链"""
        # 使用 ass 滤镜加载样式化字幕
        filter_chain = [
            # 主字幕层（白色大字 + 黑色描边）
            f"ass={subtitle_file}",
            # 可选：添加入场动画（逐字显现效果需更复杂处理）
        ]
        return ",".join(filter_chain)

    def build_word_by_word_effect(self, entries: List[SubtitleEntry]) -> List[str]:
        """
        逐字高亮特效：
        每个字依次变色，营造 karaoke 效果
        需生成多帧叠加实现
        """
        effects = []
        for entry in entries:
            if entry.is_highlight:
                # 高亮字的特殊处理
                effects.append({
                    "text": entry.text,
                    "color": "#FFDD00",
                    "animation": "pop_in"  # 弹跳入场
                })
        return effects
```

---

## 6. 视频模板合成服务

### 6.1 功能定义

将多个图层（数字人、背景、标题、字幕、贴纸、BGM）合成为最终竖屏视频。

### 6.2 FFmpeg 合成方案（MVP）

```python
class FFmpegComposer:
    """基于 FFmpeg 的视频合成引擎"""

    OUTPUT_DIMENSIONS = (1080, 1920)  # 9:16 竖屏
    FPS = 30
    VIDEO_CODEC = "libx264"
    AUDIO_CODEC = "aac"
    PRESET = "medium"  # ultrafast / superfast / veryfast / faster / fast / medium

    async def compose(self, config: VideoCompositionConfig) -> str:
        """
        合成视频的主入口
        返回输出文件路径
        """
        # 构建 FFmpeg 复杂滤镜图
        filter_graph = self._build_filter_graph(config)

        # 构建命令
        cmd = self._build_ffmpeg_command(filter_graph, config)

        # 执行
        output_path = f"/tmp/videos/{config.output_id}.mp4"
        await self._run_ffmpeg(cmd, output_path)

        return output_path

    def _build_filter_graph(self, config: VideoCompositionConfig) -> str:
        """
        构建 FFmpeg filter_complex 滤镜图

        图层叠加顺序（从底到顶）：
        [0] Background (图片/视频)
        [1] Avatar Video (数字人，带绿幕/透明)
        [2] Title Text (标题文字)
        [3] Subtitle (字幕)
        [4] Product Image (商品图)
        [5] Sticker (贴纸)
        [6] BGM (背景音乐)
        """
        inputs = []
        overlays = []

        # 输入 0: 背景层
        bg_input = self._build_background_input(config.background)
        inputs.append(bg_input)

        # 输入 1: 数字人视频（绿幕抠图）
        if config.avatar_video:
            avatar_filter = self._build_avatar_filter(config.avatar_video)
            inputs.append(f"-i {config.avatar_video.path}")
            overlays.append(
                f"[{len(inputs)-1}:v]colorkey=0x00FF00:0.3:0.1[avatar];"
                f"[base][avatar]overlay=x=(W-w)/2:y=H-h-200[step1]"
            )

        # 输入 2: 标题文字
        if config.title:
            title_filter = self._build_title_filter(config.title)
            overlays.append(f"[step1]{title_filter}[step2]")

        # 输入 3: 字幕（ASS）
        if config.subtitle_ass:
            overlays.append(f"[step2]ass={config.subtitle_ass}[step3]")

        # 输入 4: 商品图
        if config.product_image:
            inputs.append(f"-i {config.product_image.path}")
            overlays.append(
                f"[{len(inputs)-1}:v]scale=400:-1[product];"
                f"[step3][product]overlay=x=50:y=50[step4]"
            )

        # 输入 5: BGM
        if config.bgm:
            inputs.append(f"-i {config.bgm.path}")
            audio_filter = f"[{len(inputs)-1}:a]volume=0.3,afade=t=in:ss=0:d=2,afade=t=out:st={config.duration-2}:d=2[bgm]"

        return ";".join(overlays)

    def _build_avatar_filter(self, avatar: AvatarLayer) -> str:
        """
        数字人图层处理：
        1. 绿幕抠图（colorkey / chromakey）
        2. 缩放适配
        3. 位置定位（底部居中，留出字幕空间）
        """
        filters = []

        # 绿幕抠图
        filters.append("colorkey=0x00FF00:0.35:0.15")

        # 缩放（占屏幕宽度的 80%）
        target_width = int(self.OUTPUT_DIMENSIONS[0] * 0.85)
        filters.append(f"scale={target_width}:-1:flags=lanczos")

        # 可选：添加轻微阴影增强立体感
        filters.append("format=yuva420p")

        return ",".join(filters)

    def _build_ffmpeg_command(self, filter_graph: str,
                               config: VideoCompositionConfig) -> List[str]:
        """构建完整 FFmpeg 命令"""
        cmd = [
            "ffmpeg",
            "-y",  # 覆盖输出
            "-threads", "4",
            # 输入
            *self._build_inputs(config),
            # 滤镜
            "-filter_complex", filter_graph,
            # 输出视频编码
            "-c:v", self.VIDEO_CODEC,
            "-preset", self.PRESET,
            "-crf", "23",  # 质量 18-28，越小越好
            "-pix_fmt", "yuv420p",
            "-r", str(self.FPS),
            # 输出音频编码
            "-c:a", self.AUDIO_CODEC,
            "-b:a", "192k",
            "-ar", "44100",
            # 输出分辨率
            "-s", f"{self.OUTPUT_DIMENSIONS[0]}x{self.OUTPUT_DIMENSIONS[1]}",
            # 输出文件
            config.output_path
        ]
        return cmd

    async def _run_ffmpeg(self, cmd: List[str], output_path: str) -> None:
        """执行 FFmpeg，带进度监控"""
        import asyncio

        process = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )

        # 解析 stderr 获取进度
        stderr_lines = []
        while True:
            line = await process.stderr.readline()
            if not line:
                break
            line = line.decode().strip()
            stderr_lines.append(line)

            # 解析进度：frame= 123 fps=45.6 time=00:00:04.12
            if "time=" in line:
                progress = self._parse_progress(line)
                await self._emit_progress(progress)

        await process.wait()

        if process.returncode != 0:
            raise FFmpegError(f"FFmpeg failed: {' '.join(stderr_lines[-5:])}")
```

### 6.3 Remotion 高级模板方案（后续）

```typescript
// Remotion 模板组件示例
// src/templates/TemplateRestaurant.tsx

import { useVideoConfig, useCurrentFrame, interpolate } from 'remotion';
import { AbsoluteFill, Video, Img, Audio, Sequence } from 'remotion';

interface RestaurantTemplateProps {
  avatarVideoUrl: string;
  title: string;
  subtitle: string;
  bgImageUrl: string;
  bgmUrl: string;
  productImages: string[];
  primaryColor: string;
}

export const TemplateRestaurant: React.FC<RestaurantTemplateProps> = ({
  avatarVideoUrl, title, subtitle, bgImageUrl, bgmUrl, productImages, primaryColor
}) => {
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();

  // 标题入场动画（0-30帧）
  const titleY = interpolate(frame, [0, 20], [-100, 80], {
    extrapolateRight: 'clamp',
  });
  const titleOpacity = interpolate(frame, [0, 15], [0, 1]);

  // 商品图轮播（每60帧切换）
  const currentProductIndex = Math.floor(frame / 60) % productImages.length;
  const productScale = interpolate(frame % 60, [0, 10, 50, 60], [0.8, 1, 1, 0.8]);

  // 数字人缩放（模拟镜头推进）
  const avatarScale = interpolate(frame, [0, durationInFrames], [1, 1.05]);

  return (
    <AbsoluteFill>
      {/* 背景层 */}
      <Img src={bgImageUrl} style={{ width, height, objectFit: 'cover' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.3), rgba(0,0,0,0.6))' }} />

      {/* 标题层 */}
      <div style={{
        position: 'absolute',
        top: titleY,
        left: 0, right: 0,
        textAlign: 'center',
        opacity: titleOpacity,
      }}>
        <h1 style={{ fontSize: 72, color: 'white', fontWeight: 'bold', textShadow: '0 4px 20px rgba(0,0,0,0.5)' }}>
          {title}
        </h1>
        <p style={{ fontSize: 36, color: primaryColor, marginTop: 16 }}>{subtitle}</p>
      </div>

      {/* 商品图轮播 */}
      <Sequence from={30}>
        <Img
          src={productImages[currentProductIndex]}
          style={{
            position: 'absolute',
            top: 400,
            right: 40,
            width: 300,
            height: 300,
            borderRadius: 20,
            transform: `scale(${productScale})`,
            boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
          }}
        />
      </Sequence>

      {/* 数字人层 */}
      <Video
        src={avatarVideoUrl}
        style={{
          position: 'absolute',
          bottom: 200,
          left: '50%',
          transform: `translateX(-50%) scale(${avatarScale})`,
          width: width * 0.85,
          height: 'auto',
        }}
      />

      {/* BGM */}
      <Audio src={bgmUrl} volume={0.3} />
    </AbsoluteFill>
  );
};
```

### 6.4 模板 DSL 设计

```yaml
# 模板配置文件示例
# templates/restaurant-v1.yaml

template_id: "restaurant-v1"
name: "餐饮门店推广模板"
category: "餐饮美食"
thumbnail: "thumbnails/restaurant-v1.jpg"
duration: 30  # 默认时长（秒）
dimensions: [1080, 1920]

layers:
  - id: "background"
    type: "image"  # image / video / color
    source: "user_upload"  # user_upload / preset / generated
    position: { x: 0, y: 0, width: 1080, height: 1920 }
    effects:
      - type: "blur"
        intensity: 5
      - type: "overlay"
        color: "#000000"
        opacity: 0.4

  - id: "title"
    type: "text"
    content: "{{title}}"
    position: { x: 540, y: 200, anchor: "center" }
    style:
      font: "NotoSansSC-Bold"
      size: 68
      color: "#FFFFFF"
      stroke: { width: 3, color: "#000000" }
    animation:
      entrance: { type: "slide_down", duration: 0.8, easing: "ease_out" }

  - id: "subtitle"
    type: "text"
    content: "{{subtitle}}"
    position: { x: 540, y: 300, anchor: "center" }
    style:
      font: "NotoSansSC-Regular"
      size: 40
      color: "{{primary_color}}"
    animation:
      entrance: { type: "fade_in", duration: 0.6, delay: 0.3 }

  - id: "avatar"
    type: "video"
    source: "avatar_video"  # 引用数字人视频输出
    position: { x: 540, y: 1400, anchor: "bottom_center", width: 920 }
    chroma_key: { color: "#00FF00", similarity: 0.35, blend: 0.15 }
    animation:
      entrance: { type: "scale_up", duration: 0.5, delay: 0.2 }

  - id: "subtitle_ass"
    type: "subtitle"
    source: "subtitle_ass"  # 引用字幕输出
    position: { x: 540, y: 1700, anchor: "center" }
    style:
      font: "NotoSansSC-Bold"
      size: 52
      color: "#FFFFFF"
      stroke: { width: 3, color: "#000000" }
      highlight_color: "#FFD700"

  - id: "sticker_hot"
    type: "image"
    source: "presets/sticker_hot.png"
    position: { x: 900, y: 150, anchor: "top_right" }
    animation:
      entrance: { type: "bounce_in", duration: 0.5, delay: 0.6 }
      idle: { type: "pulse", period: 2 }

  - id: "bgm"
    type: "audio"
    source: "user_upload"
    volume: 0.25
    fade_in: 2
    fade_out: 3

variables:
  - name: "title"
    label: "主标题"
    type: "text"
    required: true
    max_length: 15

  - name: "subtitle"
    label: "副标题"
    type: "text"
    required: false
    max_length: 20

  - name: "primary_color"
    label: "主题色"
    type: "color"
    default: "#FF6B35"
```

---

## 7. 批量任务调度系统

### 7.1 架构设计

```python
# 任务状态机
class VideoJobStatus(str, Enum):
    PENDING = "pending"           # 待执行
    QUEUED = "queued"             # 已入队
    SCRIPT_GENERATING = "script_generating"    # AI 脚本生成中
    TTS_SYNTHESIZING = "tts_synthesizing"      # TTS 合成中
    AVATAR_RENDERING = "avatar_rendering"      # 数字人渲染中
    SUBTITLE_GENERATING = "subtitle_generating" # 字幕生成中
    VIDEO_COMPOSING = "video_composing"        # 视频合成中
    COMPLETED = "completed"       # 完成
    FAILED = "failed"             # 失败
    CANCELLED = "cancelled"       # 已取消
    RETRYING = "retrying"         # 重试中

class VideoJob:
    """单条视频生成任务"""
    id: str
    batch_id: Optional[str]       # 所属批量任务
    status: VideoJobStatus
    priority: int = 5             # 1-10，越小越优先

    # 输入配置
    script_config: dict
    tts_config: dict
    avatar_config: dict
    template_config: dict

    # 中间产物
    script_result: Optional[dict] = None
    audio_url: Optional[str] = None
    avatar_video_url: Optional[str] = None
    subtitle_url: Optional[str] = None

    # 输出
    final_video_url: Optional[str] = None
    cover_image_url: Optional[str] = None

    # 元数据
    progress: float = 0.0
    cost_total: float = 0.0
    latency_ms: int = 0
    error_message: Optional[str] = None
    retry_count: int = 0
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None


class BatchJob:
    """批量生成任务"""
    id: str
    name: str
    status: VideoJobStatus
    user_id: str
    workspace_id: str

    # 输入
    source_file: str              # 原始 Excel/CSV 文件 URL
    source_data: List[dict]       # 解析后的数据
    field_mapping: dict           # 字段映射
    default_config: dict          # 默认配置

    # 子任务
    total_jobs: int
    completed_jobs: int = 0
    failed_jobs: int = 0
    processing_jobs: int = 0

    # 任务列表（分页）
    jobs: List[str]               # VideoJob ID 列表

    # 汇总
    total_cost: float = 0.0
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
```

### 7.2 Celery 任务链

```python
from celery import chain, group, chord
from celery.exceptions import MaxRetriesExceededError

# ── 单条视频任务链 ────────────────────────────

@app.task(bind=True, max_retries=3, default_retry_delay=10)
def generate_script_task(self, job_id: str):
    """步骤1: AI 脚本生成"""
    try:
        job = get_job(job_id)
        job.update_status(VideoJobStatus.SCRIPT_GENERATING)

        result = script_service.generate(job.script_config)
        job.script_result = result
        job.add_cost(result.cost)
        job.save()

        return {"job_id": job_id, "script": result}
    except Exception as exc:
        job.update_status(VideoJobStatus.FAILED, error=str(exc))
        raise self.retry(exc=exc)

@app.task(bind=True, max_retries=3, default_retry_delay=10)
def synthesize_tts_task(self, prev_result: dict):
    """步骤2: TTS 配音"""
    job_id = prev_result["job_id"]
    try:
        job = get_job(job_id)
        job.update_status(VideoJobStatus.TTS_SYNTHESIZING)

        script_text = prev_result["script"]["body"]
        result = tts_service.synthesize(text=script_text, **job.tts_config)
        job.audio_url = result.audio_url
        job.add_cost(result.cost)
        job.save()

        return {"job_id": job_id, "audio_url": result.audio_url, "duration": result.duration}
    except Exception as exc:
        raise self.retry(exc=exc)

@app.task(bind=True, max_retries=2, default_retry_delay=15)
def render_avatar_task(self, prev_result: dict):
    """步骤3: 数字人渲染"""
    job_id = prev_result["job_id"]
    try:
        job = get_job(job_id)
        job.update_status(VideoJobStatus.AVATAR_RENDERING)

        result = avatar_service.create_video(
            audio_url=prev_result["audio_url"],
            **job.avatar_config
        )
        # 轮询等待完成
        video_url = avatar_service.wait_for_completion(result.id)
        job.avatar_video_url = video_url
        job.add_cost(result.cost)
        job.save()

        return {"job_id": job_id, "avatar_video_url": video_url}
    except Exception as exc:
        raise self.retry(exc=exc)

@app.task(bind=True, max_retries=2)
def generate_subtitle_task(self, prev_result: dict):
    """步骤4: 字幕生成"""
    job_id = prev_result["job_id"]
    try:
        job = get_job(job_id)
        job.update_status(VideoJobStatus.SUBTITLE_GENERATING)

        script_text = job.script_result["body"]
        audio_duration = prev_result.get("duration", 30)
        result = subtitle_service.generate(script_text, audio_duration)
        job.subtitle_url = save_subtitle(result.ass_content)
        job.save()

        return {**prev_result, "subtitle_url": job.subtitle_url}
    except Exception as exc:
        raise self.retry(exc=exc)

@app.task(bind=True, max_retries=2)
def compose_video_task(self, prev_result: dict):
    """步骤5: 视频合成（最终输出）"""
    job_id = prev_result["job_id"]
    try:
        job = get_job(job_id)
        job.update_status(VideoJobStatus.VIDEO_COMPOSING)

        config = VideoCompositionConfig(
            background=job.template_config["background"],
            avatar_video=AvatarLayer(url=prev_result["avatar_video_url"]),
            title=job.script_result["titles"][0],
            subtitle_ass=prev_result["subtitle_url"],
            audio_url=job.audio_url,
            bgm=job.template_config.get("bgm"),
            output_id=job_id
        )
        output_path = ffmpeg_composer.compose(config)

        # 上传对象存储
        final_url = upload_to_oss(output_path, f"videos/{job_id}/final.mp4")
        cover_url = extract_cover_frame(output_path, f"videos/{job_id}/cover.jpg")

        job.final_video_url = final_url
        job.cover_image_url = cover_url
        job.update_status(VideoJobStatus.COMPLETED)
        job.save()

        return {"job_id": job_id, "video_url": final_url, "cover_url": cover_url}
    except Exception as exc:
        raise self.retry(exc=exc)


# ── 组装完整流水线 ────────────────────────────

def create_video_pipeline(job_id: str):
    """创建单条视频生成的 Celery 任务链"""
    return chain(
        generate_script_task.s(job_id),
        synthesize_tts_task.s(),
        render_avatar_task.s(),
        generate_subtitle_task.s(),
        compose_video_task.s()
    )


# ── 批量任务调度 ──────────────────────────────

@app.task
def process_batch_job(batch_id: str):
    """处理批量生成任务"""
    batch = get_batch_job(batch_id)
    batch.update_status(VideoJobStatus.PROCESSING)
    batch.started_at = now()
    batch.save()

    # 创建所有子任务
    job_signatures = []
    for row_data in batch.source_data:
        # 为每行数据创建 VideoJob
        job = VideoJob.create(
            batch_id=batch_id,
            script_config={"product_info": row_data},
            tts_config=batch.default_config["tts"],
            avatar_config=batch.default_config["avatar"],
            template_config=batch.default_config["template"]
        )
        # 创建任务链
        pipeline = create_video_pipeline(job.id)
        job_signatures.append(pipeline)

    # 并发执行（限制并发数，避免 API 限流）
    # 使用 chord 等待所有任务完成
    callback = batch_complete_callback.s(batch_id=batch_id)
    chord(group(job_signatures), callback).apply_async()


@app.task
def batch_complete_callback(results: list, batch_id: str):
    """批量任务完成回调"""
    batch = get_batch_job(batch_id)
    batch.completed_at = now()
    batch.completed_jobs = len([r for r in results if r])
    batch.failed_jobs = len([r for r in results if not r])
    batch.status = VideoJobStatus.COMPLETED if batch.failed_jobs == 0 else VideoJobStatus.FAILED
    batch.save()

    # 发送通知
    notify_user(batch.user_id, {
        "type": "batch_complete",
        "batch_id": batch_id,
        "total": batch.total_jobs,
        "success": batch.completed_jobs,
        "failed": batch.failed_jobs
    })
```

### 7.3 并发控制

```python
# Celery 队列配置
# celeryconfig.py

task_routes = {
    # LLM 调用限流（按供应商）
    'tasks.generate_script_task': {'queue': 'llm', 'routing_key': 'llm'},
    # TTS 限流
    'tasks.synthesize_tts_task': {'queue': 'tts', 'routing_key': 'tts'},
    # 数字人渲染限流（最昂贵）
    'tasks.render_avatar_task': {'queue': 'avatar', 'routing_key': 'avatar'},
    # 本地计算不限流
    'tasks.generate_subtitle_task': {'queue': 'compute', 'routing_key': 'compute'},
    'tasks.compose_video_task': {'queue': 'compute', 'routing_key': 'compute'},
}

# 并发限制（每个 worker 实例）
worker_concurrency = {
    'llm': 10,      # 同时调用 10 个 LLM 请求
    'tts': 20,      # 同时调用 20 个 TTS 请求
    'avatar': 5,    # 同时调用 5 个数字人渲染（最昂贵）
    'compute': 50,  # 本地计算资源充足
}

# 速率限制（API 调用）
rate_limits = {
    'tasks.generate_script_task': '100/m',    # 每分钟 100 次
    'tasks.synthesize_tts_task': '200/m',
    'tasks.render_avatar_task': '30/m',       # 数字人 API 限制较严
}
```

---

## 8. 素材存储与管理

### 8.1 存储架构

```
对象存储 (MinIO/OSS)
├── users/
│   └── {user_id}/
│       ├── avatars/           # 用户上传/定制的数字人
│       ├── backgrounds/       # 背景图片/视频
│       ├── products/          # 商品图片
│       ├── bgm/               # 背景音乐
│       ├── stickers/          # 贴纸
│       └── covers/            # 封面图
├── system/
│   ├── presets/
│   │   ├── avatars/           # 系统预设数字人
│   │   ├── templates/         # 视频模板
│ │   ├── backgrounds/       # 系统预设背景
│   │   ├── bgm/               # 系统预设音乐
│   │   └── stickers/          # 系统预设贴纸
│   └── defaults/              # 默认占位图
├── outputs/
│   └── {date}/
│       └── {job_id}/
│           ├── audio.mp3
│           ├── avatar_video.mp4
│           ├── subtitle.ass
│           ├── final.mp4
│           └── cover.jpg
└── temp/                      # 临时文件（定期清理）
```

### 8.2 素材元数据

```python
class Asset(BaseModel):
    id: str
    user_id: str
    workspace_id: Optional[str]

    # 基本信息
    name: str
    type: AssetType           # image / video / audio
    category: AssetCategory   # avatar / background / product / bgm / sticker / cover
    mime_type: str
    size_bytes: int

    # 存储
    storage_provider: str     # minio / oss / cos / s3
    bucket: str
    object_key: str
    url: str                  # CDN URL
    thumbnail_url: str        # 缩略图 URL

    # 媒体属性
    width: Optional[int] = None
    height: Optional[int] = None
    duration: Optional[float] = None  # 视频/音频时长
    fps: Optional[int] = None
    bitrate: Optional[int] = None

    # 使用统计
    usage_count: int = 0
    last_used_at: Optional[datetime] = None

    # 元数据
    tags: List[str] = []
    description: Optional[str] = None
    metadata: dict = {}       # 扩展字段

    created_at: datetime
    updated_at: datetime
```

---

## 9. 错误处理与重试机制

### 9.1 错误分类

| 错误级别 | 类型 | 示例 | 处理策略 |
|---------|------|------|---------|
| **可重试** | 网络超时 | LLM API 超时 | 指数退避重试 3 次 |
| **可重试** |  rate limit | 429 Too Many Requests | 等待后重试 |
| **可重试** | 供应商临时故障 | 503 Service Unavailable | 切换供应商 |
| **需人工** | 内容审核不通过 | 敏感词拦截 | 标记失败，提示用户 |
| **需人工** | 输入数据错误 | Excel 字段缺失 | 标记失败，记录原因 |
| **致命** | 供应商永久性错误 | API Key 失效 | 立即停止，告警 |

### 9.2 熔断器设计

```python
from circuitbreaker import circuit

class ProviderCircuitBreakers:
    """供应商熔断器"""

    @circuit(failure_threshold=5, recovery_timeout=60, expected_exception=APIError)
    async def call_llm_with_circuit(self, provider: str, **kwargs):
        """LLM 调用带熔断保护"""
        return await llm_providers[provider].generate(**kwargs)

    @circuit(failure_threshold=3, recovery_timeout=120, expected_exception=APIError)
    async def call_avatar_with_circuit(self, provider: str, **kwargs):
        """数字人调用带熔断保护"""
        return await avatar_providers[provider].create_video(**kwargs)


class ProviderFallback:
    """供应商降级策略"""

    LLM_PRIORITY = ["deepseek", "qwen", "gpt4o"]  # 优先级队列
    TTS_PRIORITY = ["volcano", "xunfei", "elevenlabs"]
    AVATAR_PRIORITY = ["heygen", "guiji", "did"]

    async def call_with_fallback(self, service: str, **kwargs):
        """按优先级调用，失败自动切换"""
        priorities = getattr(self, f"{service.upper()}_PRIORITY")
        last_error = None

        for provider in priorities:
            try:
                breaker = get_circuit_breaker(service, provider)
                return await breaker(**kwargs)
            except Exception as e:
                last_error = e
                logger.warning(f"{provider} failed: {e}, trying next...")
                continue

        raise ServiceUnavailableError(f"All {service} providers failed: {last_error}")
```

### 9.3 任务重试状态机

```
[任务创建] ──→ [pending]
                   │
                   ▼
              [queued] ◄──────┐
                   │          │
              [executing]     │ 重试
                   │          │
         ┌────┬────┼────┬────┘
         │    │    │    │
         ▼    ▼    ▼    ▼
    [completed] [failed] [retrying] [cancelled]
         │         │          │
         ▼         │          ▼
    [通知用户]   [重试<3?]──→ [重新入队]
                  │
               [否] [是]
                  │    │
                  ▼    ▼
            [标记失败] [重试计数+1]
            [记录原因] [延迟队列]
```

---

## 10. 成本与性能优化

### 10.1 成本估算（单条视频）

| 环节 | 供应商 | 单次成本 | 优化策略 |
|------|--------|---------|---------|
| AI 脚本 | DeepSeek-V3 | ¥0.005-0.02 | 缓存相似请求，批量 prompt |
| TTS | 火山引擎 | ¥0.02-0.05 | 音频缓存，相同文本复用 |
| 数字人 | HeyGen | $0.5-2.0 (¥3.5-14) | 自研替代（长期），缓存 |
| 字幕 | 本地计算 | ¥0 | 无成本 |
| 视频合成 | 本地 FFmpeg | ¥0 (计算资源) | GPU 加速，分辨率自适应 |
| **合计** | | **¥3.5-14.1/条** | 批量折扣，缓存命中可降低 60% |

### 10.2 缓存策略

```python
class GenerationCache:
    """多级缓存系统"""

    def __init__(self):
        self.l1 = LRUCache(maxsize=1000)        # 内存缓存（进程级）
        self.l2 = RedisCache(prefix="gen:", ttl=86400)  # Redis（24h）

    async def get_script(self, key: str) -> Optional[dict]:
        # L1
        if key in self.l1:
            return self.l1[key]
        # L2
        cached = await self.l2.get(key)
        if cached:
            self.l1[key] = cached
            return cached
        return None

    async def set_script(self, key: str, value: dict):
        self.l1[key] = value
        await self.l2.set(key, value)

    def _build_key(self, request: ScriptGenerateRequest) -> str:
        """基于请求内容构建缓存 key（忽略非关键差异）"""
        normalized = {
            "industry": request.industry,
            "scene": request.scene,
            "style": request.style,
            "name": request.product_name,
            "points": request.selling_points.strip(),
        }
        content = json.dumps(normalized, sort_keys=True)
        return hashlib.md5(content.encode()).hexdigest()


# 缓存命中率优化
# 1. 脚本缓存：相同商品信息 → 直接复用
# 2. TTS 缓存：相同文本 + 相同音色 → 直接复用音频
# 3. 数字人缓存：相同音频 + 相同形象 → 直接复用（限制：口型依赖音频）
# 4. 字幕缓存：相同脚本 + 相同时长 → 直接复用
```

### 10.3 性能指标

| 指标 | MVP 目标 | 优化方向 |
|------|---------|---------|
| 单条视频总耗时 | 2-5 分钟 | 流水线并行化 |
| 批量 10 条视频 | 5-10 分钟 | 并发控制 + 批量 API |
| 脚本生成 P99 | < 5s | 缓存 + 更快的 LLM |
| TTS P99 | < 10s | 本地缓存 + 长连接 |
| 数字人渲染 P99 | < 60s | 供应商优化 + 并发 |
| 视频合成 P99 | < 30s | GPU 加速 + 分辨率自适应 |

---

## 11. API 汇总

### 11.1 REST API

```yaml
# 脚本生成
POST   /api/v1/scripts/generate          # 生成脚本
GET    /api/v1/scripts/{id}              # 获取脚本
GET    /api/v1/scripts/history           # 脚本历史
POST   /api/v1/scripts/{id}/favorite     # 收藏脚本
DELETE /api/v1/scripts/{id}              # 删除脚本

# TTS
POST   /api/v1/tts/synthesize            # 合成语音
GET    /api/v1/tts/voices                # 音色列表
GET    /api/v1/tts/{id}/preview          # 预览音频
DELETE /api/v1/tts/{id}                  # 删除音频

# 数字人
GET    /api/v1/avatars                   # 数字人列表
GET    /api/v1/avatars/{id}              # 数字人详情
GET    /api/v1/avatars/{id}/preview      # 预览视频
POST   /api/v1/avatar-videos             # 创建数字人视频
GET    /api/v1/avatar-videos/{id}        # 查询状态

# 字幕
POST   /api/v1/subtitles/generate        # 生成字幕
GET    /api/v1/subtitles/{id}            # 获取字幕

# 视频合成
POST   /api/v1/videos/compose            # 合成视频
GET    /api/v1/videos/{id}               # 获取视频
GET    /api/v1/videos/{id}/download      # 下载视频

# 批量任务
POST   /api/v1/batches                   # 创建批量任务
GET    /api/v1/batches                   # 批量任务列表
GET    /api/v1/batches/{id}              # 批量任务详情
POST   /api/v1/batches/{id}/cancel       # 取消任务
POST   /api/v1/batches/{id}/retry        # 重试失败任务

# 素材
POST   /api/v1/assets/upload             # 上传素材
GET    /api/v1/assets                    # 素材列表
GET    /api/v1/assets/{id}               # 素材详情
DELETE /api/v1/assets/{id}               # 删除素材
```

### 11.2 WebSocket API（实时进度）

```yaml
WS /ws/jobs/{job_id}      # 单条任务实时进度
WS /ws/batches/{batch_id} # 批量任务实时进度

# 推送消息格式
{
  "type": "progress",
  "job_id": "xxx",
  "status": "avatar_rendering",
  "progress": 0.45,
  "step": "数字人渲染中",
  "eta_seconds": 30
}
```

### 11.3 Webhook

```yaml
POST {configured_url}  # 任务完成通知

# Payload
{
  "event": "video.completed",
  "job_id": "xxx",
  "batch_id": "xxx",
  "video_url": "https://cdn.example.com/videos/xxx/final.mp4",
  "cover_url": "https://cdn.example.com/videos/xxx/cover.jpg",
  "duration": 35.2,
  "cost": 4.5,
  "completed_at": "2026-06-08T12:00:00Z"
}
```

---

## 附录

### A. 目录结构

```
ai-spokesperson-platform/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py              # FastAPI 入口
│   │   ├── config.py            # 配置管理
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   ├── scripts.py       # 脚本 API
│   │   │   ├── tts.py           # TTS API
│   │   │   ├── avatars.py       # 数字人 API
│   │   │   ├── videos.py        # 视频合成 API
│   │   │   ├── batches.py       # 批量任务 API
│   │   │   └── assets.py        # 素材 API
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── script_service.py
│   │   │   ├── tts_service.py
│   │   │   ├── avatar_service.py
│   │   │   ├── subtitle_service.py
│   │   │   ├── compose_service.py
│   │   │   └── batch_service.py
│   │   ├── providers/
│   │   │   ├── __init__.py
│   │   │   ├── llm/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── deepseek.py
│   │   │   │   ├── qwen.py
│   │   │   │   └── base.py
│   │   │   ├── tts/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── volcano.py
│   │   │   │   ├── elevenlabs.py
│   │   │   │   └── base.py
│   │   │   └── avatar/
│   │   │       ├── __init__.py
│   │   │       ├── heygen.py
│   │   │       ├── did.py
│   │   │       └── base.py
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   ├── script.py
│   │   │   ├── job.py
│   │   │   ├── batch.py
│   │   │   └── asset.py
│   │   ├── tasks/
│   │   │   ├── __init__.py
│   │   │   └── video_pipeline.py  # Celery 任务
│   │   ├── core/
│   │   │   ├── __init__.py
│   │   │   ├── cache.py
│   │   │   ├── storage.py
│   │   │   ├── circuit_breaker.py
│   │   │   └── events.py
│   │   └── templates/             # 视频模板配置
│   │       ├── restaurant-v1.yaml
│   │       ├── realestate-v1.yaml
│   │       └── ecommerce-v1.yaml
│   ├── celery_worker.py           # Celery Worker 启动
│   ├── requirements.txt
│   ├── Dockerfile
│   └── alembic/                   # 数据库迁移
├── frontend/                      # React SPA（已交付）
└── docker-compose.yml
```

### B. 环境变量

```bash
# 数据库
DATABASE_URL=postgresql://user:pass@localhost:5432/ai_video
REDIS_URL=redis://localhost:6379/0

# 对象存储
MINIO_ENDPOINT=localhost:9000
MINIO_ACCESS_KEY=xxx
MINIO_SECRET_KEY=xxx
MINIO_BUCKET=ai-video

# LLM
DEEPSEEK_API_KEY=sk-xxx
QWEN_API_KEY=sk-xxx
OPENAI_API_KEY=sk-xxx

# TTS
VOLCANO_APP_ID=xxx
VOLCANO_TOKEN=xxx
ELEVENLABS_API_KEY=xxx

# 数字人
HEYGEN_API_KEY=xxx
DID_API_KEY=xxx

# Celery
CELERY_BROKER_URL=redis://localhost:6379/1
CELERY_RESULT_BACKEND=redis://localhost:6379/2

# 视频处理
FFMPEG_PATH=/usr/bin/ffmpeg
FFPROBE_PATH=/usr/bin/ffprobe
```

### C. 数据库 Schema（核心表）

```sql
-- 脚本表
CREATE TABLE scripts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    workspace_id UUID REFERENCES workspaces(id),
    industry VARCHAR(50) NOT NULL,
    scene VARCHAR(50) NOT NULL,
    style VARCHAR(20) NOT NULL,
    product_info JSONB NOT NULL,
    scripts JSONB NOT NULL,          -- 多个版本
    titles JSONB NOT NULL,
    cover_text TEXT,
    hashtags JSONB,
    cost JSONB,                      -- 成本明细
    model VARCHAR(50),               -- 使用的模型
    latency_ms INTEGER,
    is_favorite BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 视频任务表
CREATE TABLE video_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID REFERENCES batch_jobs(id),
    user_id UUID NOT NULL,
    workspace_id UUID,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    priority INTEGER DEFAULT 5,

    -- 输入配置
    script_config JSONB NOT NULL,
    tts_config JSONB NOT NULL,
    avatar_config JSONB NOT NULL,
    template_config JSONB NOT NULL,

    -- 中间产物
    script_result JSONB,
    audio_url TEXT,
    avatar_video_url TEXT,
    subtitle_url TEXT,

    -- 输出
    final_video_url TEXT,
    cover_image_url TEXT,

    -- 元数据
    progress FLOAT DEFAULT 0,
    cost_total FLOAT DEFAULT 0,
    latency_ms INTEGER,
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,

    CONSTRAINT valid_status CHECK (status IN (
        'pending', 'queued', 'script_generating', 'tts_synthesizing',
        'avatar_rendering', 'subtitle_generating', 'video_composing',
        'completed', 'failed', 'cancelled', 'retrying'
    ))
);

-- 批量任务表
CREATE TABLE batch_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(200) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    user_id UUID NOT NULL,
    workspace_id UUID,
    source_file TEXT NOT NULL,
    source_data JSONB NOT NULL,
    field_mapping JSONB NOT NULL,
    default_config JSONB NOT NULL,
    total_jobs INTEGER NOT NULL,
    completed_jobs INTEGER DEFAULT 0,
    failed_jobs INTEGER DEFAULT 0,
    processing_jobs INTEGER DEFAULT 0,
    total_cost FLOAT DEFAULT 0,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 素材表
CREATE TABLE assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    workspace_id UUID,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(20) NOT NULL,       -- image / video / audio
    category VARCHAR(30) NOT NULL,   -- avatar / background / product / bgm / sticker / cover
    mime_type VARCHAR(100),
    size_bytes BIGINT,
    storage_provider VARCHAR(20),
    bucket TEXT,
    object_key TEXT,
    url TEXT NOT NULL,
    thumbnail_url TEXT,
    width INTEGER,
    height INTEGER,
    duration FLOAT,
    usage_count INTEGER DEFAULT 0,
    last_used_at TIMESTAMPTZ,
    tags JSONB DEFAULT '[]',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 索引
CREATE INDEX idx_video_jobs_status ON video_jobs(status);
CREATE INDEX idx_video_jobs_batch ON video_jobs(batch_id);
CREATE INDEX idx_video_jobs_user ON video_jobs(user_id, created_at DESC);
CREATE INDEX idx_batch_jobs_user ON batch_jobs(user_id, created_at DESC);
CREATE INDEX idx_scripts_user ON scripts(user_id, created_at DESC);
CREATE INDEX idx_assets_category ON assets(user_id, category);
```
