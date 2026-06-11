"""
Script generation request/response models.
See TECH_SPEC §2.3 API Design.
"""

from typing import List, Optional
from pydantic import BaseModel, Field


class ScriptGenerateRequest(BaseModel):
    industry: str = Field(..., description="行业枚举：餐饮美食/房产销售/电商零售/医疗健康/金融服务")
    scene: str = Field("门店推广", description="场景：门店推广/新品上市/促销活动/品牌宣传/招商加盟")
    style: str = Field(..., description="风格：种草型/获客型/成交型/知识型/招商型")
    product_name: str = Field(..., description="商品/服务名称")
    selling_points: str = Field(..., description="核心卖点")
    target_audience: Optional[str] = Field(None, description="目标受众")
    promotion: Optional[str] = Field(None, description="促销信息")
    price: Optional[str] = Field(None, description="价格信息")
    duration: int = Field(30, ge=15, le=90, description="目标时长（秒）")
    version_count: int = Field(3, ge=1, le=5, description="生成版本数")
    tone: Optional[str] = Field(None, description="自定义语调")


class Script(BaseModel):
    version: str = Field(..., description="版本标识：A/B/C")
    title: str
    hook: str = Field(..., description="前3秒Hook话术")
    body: str = Field(..., description="完整口播正文")
    cta: str = Field(..., description="行动号召")
    duration_estimate: str = Field(..., description="预估时长")
    word_count: int
    keywords_highlight: List[str] = Field(default_factory=list)


class ScriptGenerateResponse(BaseModel):
    id: str = Field(..., description="脚本批次ID")
    scripts: List[Script]
    titles: List[str]
    cover_text: str
    hashtags: List[str]
    cost: float = Field(..., description="生成成本（元）")
    latency_ms: int = Field(..., description="耗时（毫秒）")
    style: str = Field("", description="脚本风格")
    created_at: str = Field("", description="创建时间")


class ScriptHistoryResponse(BaseModel):
    items: List[ScriptGenerateResponse]
    total: int


class ScriptTemplate(BaseModel):
    id: str
    category: str
    scene: str
    style: str
    name: str
    description: str
    template_body: str
    variables: List[dict] = Field(default_factory=list)
    example_fill: dict = Field(default_factory=dict)
    usage_count: int = 0
    rating: float = 5.0
