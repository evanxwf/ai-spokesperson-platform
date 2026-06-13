# 文案提取与改写功能 — 设计文档

> 版本: v1.0
> 日期: 2026-06-13
> 状态: 设计完成
> 关联: PRD v0.1 4.2 节 "商品链接/门店信息自动转视频"

---

## 1. 功能概述

用户将抖音短视频分享链接粘贴到平台后，系统通过第三方数据 API 自动获取视频中的口播文案（ASR）、画面字幕（OCR）、视频标题和话题标签，然后支持 4 种模式对文案进行 LLM 改写，改写结果可直接用于后续视频生成。

### 1.1 用户场景

1. 运营人员看到一个同行爆款视频，想参考其文案风格但用自己的产品和表达重新创作
2. 商家看到竞品视频，想提取其口播逻辑后用自己的卖点改写
3. 用户有自己的抖音视频，想基于已有文案批量生成多个风格的变体版本以做 A/B 测试

### 1.2 范围边界

**包含：**
- 粘贴抖音分享链接，自动提取视频文案
- 4 种改写模式：换风格、去重改写、自由扩写、提取卖点
- 改写结果支持收藏、复制、进入视频生成流程

**不包含（首版）：**
- 抖音以外平台（小红书、视频号等）
- 视频文件直接上传解析（用户需粘贴链接）
- 改写结果的批量生成

---

## 2. 整体架构

```
用户粘贴抖音链接
  → 前端 POST /api/v1/scripts/extract
  → 后端调用极致了数据 API
  → 返回结构化文案展示给用户
  → 用户选择改写模式
  → 前端 POST /api/v1/scripts/rewrite
  → 后端调用 LLM 改写
  → 返回多版本改写脚本
  → 用户可将改写结果用于视频生成
```

### 2.1 核心组件

| 组件 | 说明 |
|------|------|
| 前端 Tab | ScriptStudio 新增"链接提取"Tab |
| extract API | 接收链接，调极致了数据，返回结构化文案 |
| rewrite API | 接收原文 + 改写模式，调 LLM，返回多版本脚本 |
| jzl_provider | 封装极致了数据 API 的字段映射和容错 |
| rewrite_service | 复用现有 ScriptPromptBuilder 架构的改写 Prompt 构建器 |

---

## 3. 后端 API 设计

### 3.1 文案提取 — `POST /api/v1/scripts/extract`

**Request:**
```json
{
  "url": "https://v.douyin.com/xxxxx/"
}
```

**Response (200):**
```json
{
  "id": "ext_abc123",
  "source_url": "https://v.douyin.com/xxxxx/",
  "source_platform": "douyin",
  "video_info": {
    "title": "视频标题",
    "description": "发布文案",
    "hashtags": ["#标签1", "#标签2"],
    "duration": 35.2,
    "cover_url": "https://..."
  },
  "voiceover_text": "ASR 口播语音转文字全文...",
  "subtitle_text": "OCR 识别的字幕文本...",
  "extracted_at": "2026-06-13T10:30:00Z"
}
```

**错误响应：**
- `400` — 链接格式无效（不是抖音分享链接）
- `404` — 视频不存在或已删除
- `502` — 极致了数据 API 不可用（重试 1 次后仍失败）

### 3.2 文案改写 — `POST /api/v1/scripts/rewrite`

**Request:**
```json
{
  "source_text": "原始口播文案全文...",
  "mode": "style_switch",
  "target_style": "获客型",
  "industry": "餐饮美食",
  "version_count": 3
}
```

**字段说明：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| source_text | string | 是 | 原始文案全文（通常取自 voiceover_text） |
| mode | enum | 是 | style_switch / dedup / expand / extract_sell |
| target_style | string | style_switch 时必填 | 种草型 / 获客型 / 成交型 / 知识型 / 招商型 |
| industry | string | 否 | 辅助 LLM 理解上下文 |
| version_count | int | 否 (默认 3) | 生成版本数，范围 1-5 |

**Response (200):**
```json
{
  "id": "rew_xyz789",
  "scripts": [
    {
      "version": "A",
      "title": "改写后的标题",
      "hook": "前3秒Hook话术",
      "body": "改写后的口播正文",
      "cta": "行动号召",
      "word_count": 120,
      "keywords_highlight": ["关键词"]
    }
  ],
  "titles": ["标题1", "标题2", "标题3"],
  "cover_text": "封面文案",
  "hashtags": ["#新标签1", "#新标签2"],
  "cost": 0.012,
  "latency_ms": 3200
}
```

### 3.3 改写模式定义

| mode | 说明 | LLM Prompt 要点 |
|------|------|----------------|
| `style_switch` | 换风格重写 | 保留核心信息 + 卖点，套用目标风格的语调、结构、句式 |
| `dedup` | 去重改写 | 保留原意，变换表达方式、句式和关键词排列 |
| `expand` | 自由扩写 | 提取核心主题 + 卖点，自由发挥创作全新口播脚本 |
| `extract_sell` | 提取卖点后扩写 | 先结构化提取卖点列表，再按选定风格展开生成脚本 |

---

## 4. 服务层设计

### 4.1 极致了数据 Provider (`jzl_provider.py`)

```
职责：封装极致了数据 API，将原始响应映射为平台 ExtractedContent 模型

核心方法：
  extract(url: str) → ExtractedContent
  _parse_response(raw: dict) → ExtractedContent  — 字段映射 + 缺失容错
  _normalize_tags(tags: list) → list             — 统一 # 前缀格式
```

容错规则：
- 部分字段缺失不中断，缺失字段设为空字符串
- API 超时自动重试 1 次，仍失败返回 502
- 视频已删除/不存在（极致了返回空数据）返回 404

### 4.2 改写服务 (`rewrite_service.py`)

复用现有 TECH_SPEC 中定义的 `ScriptPromptBuilder` 架构：

- `RewritePromptBuilder` 继承 `ScriptPromptBuilder`，在原 Prompt 基础上追加原始文案作为改写参考
- 4 种改写模式各有独立的 user prompt 模板
- 输出格式复用现有的 JSON schema（scripts[], titles[], cover_text, hashtags）
- LLM 调用复用现有的 `ScriptService` 基础设施（DeepSeek、缓存、重试、熔断）

### 4.3 错误处理矩阵

| 场景 | 后端处理 | 前端表现 |
|------|---------|---------|
| 链接格式无效 | 前端正则 + 后端二次校验，400 | "链接格式不正确，请粘贴抖音分享链接" |
| 极致了 API 超时 | 重试 1 次，仍失败 502 | "第三方服务暂时不可用，请稍后重试" + 重试按钮 |
| 视频不存在/已删除 | 极致了返回空数据，404 | "未找到该视频内容，视频可能已被删除" |
| 部分字段缺失 | 标记为空字符串，不中断 | 对应卡片显示"暂无内容" |
| LLM 改写失败 | 指数退避重试 3 次 | "改写失败，请重试" + 重试按钮 |

---

## 5. 前端设计

### 5.1 页面位置

ScriptStudio (`/script-studio`) 新增"链接提取"Tab，与现有"AI 脚本生成"Tab 并列。

### 5.2 交互流程

**步骤 1 — 粘贴链接：**
- 输入框 + "提取文案"按钮
- 前端校验链接格式（匹配 `v.douyin.com` 或 `douyin.com/video/` 等模式）

**步骤 2 — 查看提取结果：**
- 2x2 卡片网格展示：视频标题、话题标签、口播文案（ASR）、字幕文本（OCR）
- 提取中显示 loading 动画 + "正在提取文案..."
- 提取失败显示错误信息 + 重试按钮

**步骤 3 — 改写文案：**
- 4 个改写模式按钮（默认选中"换风格重写"）
- 条件控件：目标风格下拉（仅 style_switch 模式显示）、版本数量下拉（1/3/5）
- "开始改写"按钮
- 改写完成后以多版本卡片（A/B/C）展示结果
- 每个版本支持：收藏、复制全文、用于视频制作

### 5.3 组件拆分

| 组件 | 位置 | 说明 |
|------|------|------|
| `LinkExtractTab` | ScriptStudio 新增 | Tab 容器，管理三步流程状态 |
| `LinkInput` | 步骤 1 | 链接输入框 + 校验 + 提交按钮 |
| `ExtractResult` | 步骤 2 | 提取结果 2x2 卡片展示 |
| `RewriteControls` | 步骤 3 顶部 | 模式选择 + 风格/数量配置 + 提交 |
| `RewriteResults` | 步骤 3 底部 | 改写结果多版本卡片列表 |

---

## 6. 数据模型

### 6.1 ExtractedContent（提取结果）

```python
class ExtractedContent(BaseModel):
    id: str
    source_url: str
    source_platform: str  # "douyin"
    video_info: VideoInfo
    voiceover_text: str   # ASR 口播语音转文字
    subtitle_text: str    # OCR 画面字幕
    extracted_at: datetime

class VideoInfo(BaseModel):
    title: str
    description: str
    hashtags: list[str]
    duration: float       # 秒
    cover_url: str
```

### 6.2 RewriteResult（改写结果）

复用现有的 Script 模型结构（scripts[], titles[], cover_text, hashtags），不新增独立模型。

---

## 7. 技术选型

| 关注点 | 方案 |
|--------|------|
| 视频文案提取 | 极致了数据 API（第三方数据服务，jzl.com） |
| 文案改写 LLM | DeepSeek-V3（复用现有 ScriptService） |
| 前端框架 | React 19 + TypeScript + Tailwind CSS（复用现有栈） |
| 后端框架 | FastAPI + Python（复用现有规划） |

---

## 8. 验收标准

1. 用户可粘贴抖音分享链接，点击提取后 10 秒内获取结构化文案
2. 提取结果展示：视频标题、话题标签、口播文案、字幕文本
3. 支持 4 种改写模式，每种模式可生成 1-5 个版本
4. 改写结果与现有的 AI 脚本生成结果格式一致，可直接进入视频制作流程
5. 链接格式错误时给予明确提示
6. 第三方 API 不可用时给予降级提示并支持重试
7. 改写结果可收藏和复制
