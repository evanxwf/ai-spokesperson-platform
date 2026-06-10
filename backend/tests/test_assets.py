"""Asset API integration tests — requires MinIO running on localhost:9000."""

import io

import pytest

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_upload_asset(async_client):
    file_content = io.BytesIO(b"fake-image-bytes")
    response = await async_client.post(
        "/api/v1/assets/upload",
        files={"file": ("test-image.png", file_content, "image/png")},
        data={"category": "product", "tags": "test,demo"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "test-image.png"
    assert data["type"] == "image"
    assert data["category"] == "product"
    assert data["mime_type"] == "image/png"
    assert data["size_bytes"] == 16
    assert data["url"].startswith("http://")
    assert "test" in data["tags"]
    assert "demo" in data["tags"]


async def test_list_assets_by_category(async_client):
    file_content = io.BytesIO(b"video-data")
    await async_client.post(
        "/api/v1/assets/upload",
        files={"file": ("video.mp4", file_content, "video/mp4")},
        data={"category": "bgm"},
    )

    response = await async_client.get("/api/v1/assets?category=bgm")
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
    assert all(a["category"] == "bgm" for a in data)


async def test_list_assets_by_type(async_client):
    response = await async_client.get("/api/v1/assets?type=image&limit=5")
    assert response.status_code == 200
    data = response.json()
    assert all(a["type"] == "image" for a in data)


async def test_get_asset_detail(async_client):
    file_content = io.BytesIO(b"image-bytes-12345")
    upload_resp = await async_client.post(
        "/api/v1/assets/upload",
        files={"file": ("logo.png", file_content, "image/png")},
        data={"category": "avatar"},
    )
    asset_id = upload_resp.json()["id"]

    response = await async_client.get(f"/api/v1/assets/{asset_id}")
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == asset_id
    assert data["name"] == "logo.png"


async def test_get_asset_not_found(async_client):
    response = await async_client.get("/api/v1/assets/00000000-0000-0000-0000-000000000000")
    assert response.status_code == 404


async def test_delete_asset(async_client):
    file_content = io.BytesIO(b"delete-me")
    upload_resp = await async_client.post(
        "/api/v1/assets/upload",
        files={"file": ("tmp.txt", file_content, "text/plain")},
        data={"category": "background"},
    )
    asset_id = upload_resp.json()["id"]

    response = await async_client.delete(f"/api/v1/assets/{asset_id}")
    assert response.status_code == 200
    assert response.json()["status"] == "deleted"

    response = await async_client.get(f"/api/v1/assets/{asset_id}")
    assert response.status_code == 404


async def test_delete_nonexistent(async_client):
    response = await async_client.delete("/api/v1/assets/00000000-0000-0000-0000-000000000001")
    assert response.status_code == 404
