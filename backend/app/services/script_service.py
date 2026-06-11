"""
Script generation service.
Orchestrates LLM calls via providers, manages caching, and validates output.
See TECH_SPEC §2.4 implementation.
"""

import json
import time
import uuid
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.script import ScriptGenerateRequest, ScriptGenerateResponse, Script, ScriptTemplate
from app.models.db_models import Script as ScriptORM
from app.providers.llm.base import LLMProvider
from app.providers.llm.mock import MockLLMProvider

_DEFAULT_USER_ID = "67e2fb3e-33f0-40e8-a250-05b44551224f"

PROMPT_SYSTEM = """你是一位资深短视频文案策划专家，精通各行业的口播短视频文案创作。
你的文案风格接地气、有感染力、符合短视频平台（抖音/小红书/视频号）的算法偏好。
输出必须严格遵循 JSON 格式。"""

STYLES = {
    "种草型": {
        "description": "软植入、真实体验分享、营造向往感",
        "tone": "亲切、真实、分享感",
        "structure": "痛点引入 → 产品出现 → 使用体验 → 效果展示 → 软性引导",
    },
    "获客型": {
        "description": "直击需求、制造紧迫感、引导留资",
        "tone": "直接、有冲击力、紧迫感",
        "structure": "问题放大 → 解决方案 → 限时优惠 → 行动号召",
    },
    "成交型": {
        "description": "促销驱动、价格锚点、临门一脚",
        "tone": "热情、促销感、不可错过",
        "structure": "福利预告 → 产品介绍 → 价格对比 → 限时催促 → 下单引导",
    },
    "知识型": {
        "description": "专业科普、建立信任、软转化",
        "tone": "专业、易懂、有温度",
        "structure": "常见误区 → 专业解读 → 实用建议 → 服务引导",
    },
    "招商型": {
        "description": "项目展示、收益描绘、加盟引导",
        "tone": "自信、有数据、有前景",
        "structure": "市场机遇 → 项目优势 → 成功案例 → 加盟政策 → 联系方式",
    },
}

INDUSTRY_FORBIDDEN = {
    "餐饮美食": ["最", "第一", "国家级"],
    "房产销售": ["投资回报", "保值增值", "稳赚"],
    "电商零售": ["全网最低", "假一赔万"],
    "医疗健康": ["治愈", "根治", "100%有效"],
    "金融服务": ["保本", "零风险", "稳赚不赔"],
}

MOCK_TEMPLATES = [
    ScriptTemplate(
        id="1", category="餐饮美食", scene="门店推广", style="种草型",
        name="餐饮种草模板", description="适合餐饮门店新品推荐",
        template_body="评测口播模板", variables=[], example_fill={}, usage_count=1260, rating=4.8,
    ),
    ScriptTemplate(
        id="2", category="电商零售", scene="新品上市", style="成交型",
        name="电商带货模板", description="适合电商产品促销推广",
        template_body="带货口播模板", variables=[], example_fill={}, usage_count=980, rating=4.6,
    ),
    ScriptTemplate(
        id="3", category="房产销售", scene="品牌宣传", style="获客型",
        name="房产获客模板", description="适合房产项目推广获客",
        template_body="获客口播模板", variables=[], example_fill={}, usage_count=750, rating=4.7,
    ),
    ScriptTemplate(
        id="4", category="金融服务", scene="品牌宣传", style="知识型",
        name="金融科普模板", description="适合金融产品专业解读",
        template_body="科普口播模板", variables=[], example_fill={}, usage_count=620, rating=4.5,
    ),
    ScriptTemplate(
        id="5", category="医疗健康", scene="门店推广", style="知识型",
        name="健康科普模板", description="适合医疗机构健康科普",
        template_body="健康口播模板", variables=[], example_fill={}, usage_count=890, rating=4.9,
    ),
]


class ScriptService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self._provider: Optional[LLMProvider] = None

    def _get_provider(self) -> LLMProvider:
        if self._provider is None:
            if settings.DEEPSEEK_API_KEY and settings.DEEPSEEK_API_KEY != "sk-xxx":
                from app.providers.llm.deepseek import DeepSeekProvider
                self._provider = DeepSeekProvider(
                    api_key=settings.DEEPSEEK_API_KEY,
                    base_url=settings.DEEPSEEK_BASE_URL,
                )
            else:
                self._provider = MockLLMProvider()
        return self._provider

    async def generate(self, request: ScriptGenerateRequest) -> ScriptGenerateResponse:
        provider = self._get_provider()
        start_time = time.monotonic()

        user_prompt = self._build_prompt(request)
        raw_json = await provider.generate(PROMPT_SYSTEM, user_prompt)
        data = json.loads(raw_json)

        latency_ms = int((time.monotonic() - start_time) * 1000)
        script_id = str(uuid.uuid4())

        scripts_json = data.get("scripts", [])
        titles = data.get("titles", [])
        cover_text = data.get("cover_text", "")
        hashtags = data.get("hashtags", [])

        total_words = sum(s.get("word_count", 0) for s in scripts_json)
        cost = provider.calculate_cost(input_tokens=len(user_prompt) // 2, output_tokens=total_words * 2)

        db_script = ScriptORM(
            id=script_id,
            user_id=_DEFAULT_USER_ID,
            industry=request.industry,
            scene=request.scene,
            style=request.style,
            product_info={
                "name": request.product_name,
                "selling_points": request.selling_points,
                "target_audience": request.target_audience,
                "promotion": request.promotion,
                "price": request.price,
            },
            scripts=scripts_json,
            titles=titles,
            cover_text=cover_text,
            hashtags=hashtags,
            cost={"total": cost, "input_tokens": len(user_prompt) // 2, "output_tokens": total_words * 2},
            model=type(provider).__name__,
            latency_ms=latency_ms,
        )
        self.db.add(db_script)
        await self.db.commit()
        await self.db.refresh(db_script)

        return ScriptGenerateResponse(
            id=script_id,
            scripts=[
                Script(
                    version=s.get("version", "A"),
                    title=s.get("title", ""),
                    hook=s.get("hook", ""),
                    body=s.get("body", ""),
                    cta=s.get("cta", ""),
                    duration_estimate=s.get("duration_estimate", "30秒"),
                    word_count=s.get("word_count", 100),
                    keywords_highlight=s.get("keywords_highlight", []),
                )
                for s in scripts_json
            ],
            titles=titles,
            cover_text=cover_text,
            hashtags=hashtags,
            cost=cost,
            latency_ms=latency_ms,
        )

    async def get_script(self, script_id: str) -> ScriptGenerateResponse:
        result = await self.db.execute(select(ScriptORM).where(ScriptORM.id == script_id))
        row = result.scalar_one_or_none()
        if not row:
            raise ValueError("Script not found")
        return self._orm_to_response(row)

    async def get_history(self, user_id: str = None, page: int = 1, limit: int = 20,
                          search: str = "") -> tuple[list[ScriptGenerateResponse], int]:
        uid = user_id or _DEFAULT_USER_ID
        from sqlalchemy import func, cast, String, or_

        base = select(ScriptORM).where(ScriptORM.user_id == uid)
        if search:
            pattern = f"%{search}%"
            base = base.where(
                or_(
                    cast(ScriptORM.titles, String).ilike(pattern),
                    cast(ScriptORM.scripts, String).ilike(pattern),
                    ScriptORM.product_info.cast(String).ilike(pattern),
                )
            )

        # Count total
        count_q = select(func.count()).select_from(base.subquery())
        total = (await self.db.execute(count_q)).scalar() or 0

        # Paginated query
        query = base.order_by(ScriptORM.created_at.desc()).offset((page - 1) * limit).limit(limit)
        rows = (await self.db.execute(query)).scalars().all()
        return [self._orm_to_response(row) for row in rows], total

    async def favorite(self, script_id: str) -> None:
        result = await self.db.execute(select(ScriptORM).where(ScriptORM.id == script_id))
        row = result.scalar_one_or_none()
        if not row:
            raise ValueError("Script not found")
        row.is_favorite = not row.is_favorite
        row.updated_at = __import__("datetime").datetime.utcnow()
        await self.db.commit()

    async def delete(self, script_id: str) -> None:
        result = await self.db.execute(select(ScriptORM).where(ScriptORM.id == script_id))
        row = result.scalar_one_or_none()
        if not row:
            raise ValueError("Script not found")
        await self.db.delete(row)
        await self.db.commit()

    async def get_templates(self, category: str | None = None) -> list[ScriptTemplate]:
        if category:
            return [t for t in MOCK_TEMPLATES if t.category == category]
        return MOCK_TEMPLATES

    def _build_prompt(self, request: ScriptGenerateRequest) -> str:
        style_info = STYLES.get(request.style, STYLES["种草型"])
        forbidden_words = INDUSTRY_FORBIDDEN.get(request.industry, [])

        prompt = f"""请为以下商品/服务生成 {request.version_count} 个不同角度的口播短视频脚本：

【行业】{request.industry}
【场景】{request.scene}
【风格】{request.style} — {style_info['description']}
【语调】{style_info['tone']}
【结构参考】{style_info['structure']}

【商品信息】
- 商品名称：{request.product_name}
- 核心卖点：{request.selling_points}"""
        if request.target_audience:
            prompt += f"\n- 目标受众：{request.target_audience}"
        if request.promotion:
            prompt += f"\n- 促销信息：{request.promotion}"
        if request.price:
            prompt += f"\n- 价格信息：{request.price}"

        prompt += f"""

【约束条件】
1. 口播正文控制在 80-200 字，朗读时长 30-60 秒
2. 语言口语化、接地气，避免书面语
3. 禁止使用绝对化用语：{', '.join(forbidden_words) if forbidden_words else '无特殊限制'}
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
  "hashtags": ["#标签1", "#标签2"]
}}"""
        return prompt

    @staticmethod
    def _orm_to_response(row: ScriptORM) -> ScriptGenerateResponse:
        created_at = row.created_at.isoformat() if row.created_at else ""
        return ScriptGenerateResponse(
            id=row.id,
            scripts=[
                Script(
                    version=s.get("version", "A"),
                    title=s.get("title", ""),
                    hook=s.get("hook", ""),
                    body=s.get("body", ""),
                    cta=s.get("cta", ""),
                    duration_estimate=s.get("duration_estimate", "30秒"),
                    word_count=s.get("word_count", 100),
                    keywords_highlight=s.get("keywords_highlight", []),
                )
                for s in (row.scripts or [])
            ],
            titles=row.titles or [],
            cover_text=row.cover_text or "",
            hashtags=row.hashtags or [],
            cost=(row.cost or {}).get("total", 0.0) if isinstance(row.cost, dict) else 0.0,
            latency_ms=row.latency_ms or 0,
            style=row.style or "",
            created_at=created_at,
        )
