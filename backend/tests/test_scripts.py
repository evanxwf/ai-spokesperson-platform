"""Script generation API integration tests — uses MockLLMProvider, no real API calls."""

import pytest

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_generate_script(async_client):
    response = await async_client.post(
        "/api/v1/scripts/generate",
        json={
            "industry": "餐饮美食",
            "scene": "门店推广",
            "style": "种草型",
            "product_name": "招牌奶茶",
            "selling_points": "鲜奶现煮 口感醇厚",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["id"]
    assert len(data["scripts"]) == 3
    assert data["scripts"][0]["version"] == "A"
    assert data["scripts"][0]["hook"]
    assert data["scripts"][0]["body"]
    assert data["scripts"][0]["cta"]
    assert data["scripts"][0]["word_count"] > 0
    assert len(data["titles"]) == 3
    assert data["cover_text"]
    assert len(data["hashtags"]) >= 1


async def test_generate_different_styles(async_client):
    for style, version_count in [("获客型", 2), ("成交型", 4), ("知识型", 3)]:
        response = await async_client.post(
            "/api/v1/scripts/generate",
            json={
                "industry": "电商零售",
                "scene": "新品上市",
                "style": style,
                "product_name": "智能手表",
                "selling_points": "超长续航",
                "version_count": version_count,
            },
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data["scripts"]) == version_count


async def test_script_history(async_client):
    # Generate one first
    await async_client.post(
        "/api/v1/scripts/generate",
        json={
            "industry": "金融服务",
            "scene": "品牌宣传",
            "style": "知识型",
            "product_name": "理财产品",
            "selling_points": "稳健收益",
        },
    )

    response = await async_client.get("/api/v1/scripts/history?limit=10")
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
    assert all("id" in item for item in data)


async def test_get_script_not_found(async_client):
    response = await async_client.get("/api/v1/scripts/00000000-0000-0000-0000-000000000000")
    assert response.status_code == 404


async def test_get_templates(async_client):
    response = await async_client.get("/api/v1/scripts/templates")
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
    assert all("id" in t and "name" in t for t in data)


async def test_get_templates_by_category(async_client):
    response = await async_client.get("/api/v1/scripts/templates?category=餐饮美食")
    assert response.status_code == 200
    data = response.json()
    assert all(t["category"] == "餐饮美食" for t in data)


async def test_favorite_script(async_client):
    # Generate first
    gen_resp = await async_client.post(
        "/api/v1/scripts/generate",
        json={
            "industry": "房产销售",
            "scene": "品牌宣传",
            "style": "获客型",
            "product_name": "花园洋房",
            "selling_points": "地铁口 精装修",
        },
    )
    script_id = gen_resp.json()["id"]

    # Favorite
    fav_resp = await async_client.post(f"/api/v1/scripts/{script_id}/favorite")
    assert fav_resp.status_code == 200
    assert fav_resp.json()["status"] == "ok"


async def test_favorite_nonexistent(async_client):
    response = await async_client.post("/api/v1/scripts/00000000-0000-0000-0000-000000000001/favorite")
    assert response.status_code == 404


async def test_delete_script(async_client):
    # Generate first
    gen_resp = await async_client.post(
        "/api/v1/scripts/generate",
        json={
            "industry": "医疗健康",
            "scene": "门店推广",
            "style": "知识型",
            "product_name": "体检套餐",
            "selling_points": "全面检查 优惠价格",
        },
    )
    script_id = gen_resp.json()["id"]

    # Delete
    del_resp = await async_client.delete(f"/api/v1/scripts/{script_id}")
    assert del_resp.status_code == 200
    assert del_resp.json()["status"] == "deleted"

    # Verify gone
    get_resp = await async_client.get(f"/api/v1/scripts/{script_id}")
    assert get_resp.status_code == 404


async def test_delete_nonexistent(async_client):
    response = await async_client.delete("/api/v1/scripts/00000000-0000-0000-0000-000000000002")
    assert response.status_code == 404


async def test_generate_with_optional_fields(async_client):
    response = await async_client.post(
        "/api/v1/scripts/generate",
        json={
            "industry": "电商零售",
            "scene": "促销活动",
            "style": "成交型",
            "product_name": "蓝牙耳机",
            "selling_points": "降噪 长续航",
            "target_audience": "年轻白领",
            "promotion": "双11限时特惠",
            "price": "199元",
            "duration": 60,
            "version_count": 5,
            "tone": "热情活泼",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data["scripts"]) == 5


async def test_history_pagination(async_client):
    page1 = await async_client.get("/api/v1/scripts/history?page=1&limit=3")
    assert page1.status_code == 200
    data1 = page1.json()
    assert len(data1) <= 3
