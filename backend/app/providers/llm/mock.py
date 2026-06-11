"""
Mock LLM provider — returns realistic mock script JSON without calling real APIs.
Used during development until real LLM API integration is complete.
"""

import json
import random
import time
from typing import List

from app.providers.llm.base import LLMProvider

# Deterministic seed per session for consistent test results
_MOCK_SEED = 42
_random = random.Random(_MOCK_SEED)

HOOKS_BY_STYLE = {
    "种草型": [
        "姐妹们，我发现了一个宝藏！",
        "最近被种草了这款，真的绝了！",
        "朋友推荐的这个，用了一次就爱上了",
        "这个真的太适合我了，忍不住分享给大家",
    ],
    "获客型": [
        "如果你也在为XX烦恼，一定要看完这条视频",
        "今天的内容可能会改变你的选择",
        "别划走，这条视频价值很高",
        "注意了！这个方法你一定要知道",
    ],
    "成交型": [
        "今天这个价格，我自己都震惊了",
        "平时299，今天只要这个数",
        "最后的机会了，千万别错过",
        "这个福利，只有看到最后的才能领到",
    ],
    "知识型": [
        "90%的人都不知道这个知识点",
        "从业10年，今天告诉你真相",
        "这些常识你可能一直都理解错了",
        "一个容易被忽视但很重要的提醒",
    ],
    "招商型": [
        "2026年最火爆的赛道，你看懂了吗",
        "我们的合作伙伴已经月入十万了",
        "这个市场机会，看懂的人已经在行动了",
        "零基础也能做，关键是找对方向",
    ],
}

CTAS_BY_STYLE = {
    "种草型": ["赶紧去试试吧！", "链接在评论区，自己看！", "真的好用，相信我！"],
    "获客型": ["私信我，给你详细方案", "评论区扣1，免费领取资料", "点关注，不迷路"],
    "成交型": ["点击下方链接下单", "扫码立即购买", "手慢无，快冲！"],
    "知识型": ["想知道更多干货，关注我", "觉得有用就点个赞", "转发给需要的人"],
    "招商型": ["私信了解招商政策", "欢迎来公司实地考察", "评论区留城市，发你资料"],
}

BODY_TEMPLATES = {
    "种草型": "{hook} 最近我一直在用{product_name}，真的是太{keyword}了！{selling_points}。我已经连续用了一段时间，效果真的{keyword}，朋友们都在问我用的什么。{cta}",
    "获客型": "{hook} 你是不是也经常遇到{problem}？我们{product_name}专为{target}设计，{selling_points}。现在还有{promotion_text}。{cta}",
    "成交型": "{hook} {product_name}今天给大家带来福利！{selling_points}。原来要{original_price}，今天只要{price_text}！{cta}",
    "知识型": "{hook} 很多人以为{myth}，其实{truth}。{selling_points}。专业知识就是价值，{cta}",
    "招商型": "{hook} {product_name}正在寻找合作伙伴。{selling_points}。我们有{advantages}。{cta}",
}

KEYWORDS_BY_INDUSTRY = {
    "餐饮美食": ["好吃", "打卡", "优惠", "套餐", "美味", "招牌"],
    "房产销售": ["地段", "户型", "精装", "优惠", "品质", "配套"],
    "电商零售": ["秒杀", "限量", "正品", "福利", "包邮", "好评"],
    "医疗健康": ["专业", "检查", "优惠", "健康", "安心", "服务"],
    "金融服务": ["额度", "利率", "审批快", "灵活", "安全", "便捷"],
}

HASHTAGS_BY_INDUSTRY = {
    "餐饮美食": ["#美食推荐", "#种草", "#探店", "#必吃", "#美食打卡"],
    "房产销售": ["#买房攻略", "#好房推荐", "#看房日记", "#理想家"],
    "电商零售": ["#好物分享", "#必买清单", "#性价比", "#限时优惠"],
    "医疗健康": ["#健康科普", "#体检", "#健康生活", "#医疗保障"],
    "金融服务": ["#金融知识", "#理财", "#贷款攻略", "#资金周转"],
}


class MockLLMProvider(LLMProvider):
    """Returns realistic mock script JSON. No real API calls."""

    def __init__(self):
        self._models = ["mock-deepseek-v3", "mock-qwen-max"]

    async def generate(self, system_prompt: str, user_prompt: str, **kwargs) -> str:
        # Simulate network latency
        await self._mock_latency()

        # Parse key info from user_prompt
        import re
        product_match = re.search(r"商品名称：(.+)", user_prompt)
        product_name = product_match.group(1) if product_match else "商品"
        industry_match = re.search(r"【行业】(.+)", user_prompt)
        industry = industry_match.group(1) if industry_match else "电商零售"
        scene_match = re.search(r"【场景】(.+)", user_prompt)
        scene = scene_match.group(1) if scene_match else "门店推广"
        style_match = re.search(r"【风格】(.+)", user_prompt)
        style = style_match.group(1) if style_match else "种草型"
        # Parse version count: "生成 3 个" pattern in the prompt
        vc_match = re.search(r"生成\s*(\d+)\s*个", user_prompt)
        version_count = int(vc_match.group(1)) if vc_match else 3
        version_count = max(1, min(version_count, 5))

        selling_match = re.search(r"核心卖点：(.+)", user_prompt)
        selling_points = selling_match.group(1) if selling_match else "优质品质"
        promo_match = re.search(r"促销信息：(.+)", user_prompt)
        promotion = promo_match.group(1) if promo_match else ""
        price_match = re.search(r"价格信息：(.+)", user_prompt)
        price = price_match.group(1) if price_match else ""

        keywords = KEYWORDS_BY_INDUSTRY.get(industry, ["热门", "推荐", "品质"])

        scripts = []
        headers = ["A", "B", "C", "D", "E"]
        hooks_pool = HOOKS_BY_STYLE.get(style, HOOKS_BY_STYLE["种草型"])
        ctas_pool = CTAS_BY_STYLE.get(style, CTAS_BY_STYLE["种草型"])
        template = BODY_TEMPLATES.get(style, BODY_TEMPLATES["种草型"])

        for i in range(version_count):
            hook = hooks_pool[i % len(hooks_pool)]
            cta = ctas_pool[i % len(ctas_pool)]
            kw = _random.sample(keywords, min(3, len(keywords)))
            word_count = _random.randint(80, 200)

            body = template.format(
                hook=hook,
                product_name=product_name,
                selling_points=selling_points,
                keyword=_random.choice(keywords),
                problem="找不到合适的方案",
                target="追求品质的你",
                promotion_text=promotion if promotion else "超值福利",
                original_price="299元",
                price_text=price if price else "99元",
                myth="贵的就是好的",
                truth="合适的才是最好的",
                advantages="完善的运营支持",
                cta=cta,
            )

            scripts.append({
                "version": headers[i % len(headers)],
                "title": f"{product_name}—{scene}—版本{headers[i % len(headers)]}",
                "hook": hook,
                "body": body,
                "cta": cta,
                "duration_estimate": f"{_random.randint(25, 55)}秒",
                "word_count": word_count,
                "keywords_highlight": kw,
            })

        hashtags_pool = HASHTAGS_BY_INDUSTRY.get(industry, ["#热门", "#推荐"])
        titles = [f"{product_name}的{_random.choice(keywords)}秘诀",
                  f"{scene}必备！{product_name}推荐",
                  f"用了{product_name}才知道什么是{_random.choice(keywords)}"]

        result = {
            "scripts": scripts,
            "titles": titles[:3],
            "cover_text": f"{product_name} | {scene} | 点击查看详情",
            "hashtags": _random.sample(hashtags_pool, min(5, len(hashtags_pool))),
        }
        return json.dumps(result, ensure_ascii=False)

    async def get_available_models(self) -> List[str]:
        return self._models

    def calculate_cost(self, input_tokens: int, output_tokens: int) -> float:
        # Mock pricing: DeepSeek rates
        return (input_tokens * 0.000001 + output_tokens * 0.000002)

    async def _mock_latency(self):
        import asyncio
        await asyncio.sleep(0.05 + _random.random() * 0.1)
