from app.models.db_models import DigitalHumanVideo


def test_digital_human_video_columns():
    cols = {c.name for c in DigitalHumanVideo.__table__.columns}
    assert {"id","user_id","source_video_id","image_url","script_text","voice_id",
            "status","audio_url","video_url","did_talk_id","error_message","cost",
            "created_at","updated_at"} <= cols
    assert DigitalHumanVideo.__tablename__ == "digital_human_video"


def test_cosyvoice_cost_and_factory():
    from app.providers.tts.dashscope import CosyVoiceTTS
    p = CosyVoiceTTS(api_key="test")
    assert p.calculate_cost(10000) == round(10000/10000*2, 4)
    from app.providers.tts.base import TTSProvider
    assert isinstance(p, TTSProvider)


import pytest

@pytest.mark.asyncio
async def test_mock_avatar_provider():
    from app.providers.avatar.mock import MockAvatarProvider
    p = MockAvatarProvider()
    tid = await p.create_video(audio_url="http://a/x.mp3", avatar_id="http://a/img.jpg")
    assert tid
    url = await p.wait_for_completion(tid)
    assert url.endswith(".mp4")


@pytest.mark.asyncio
async def test_dh_rejects_long_script():
    from app.services.digital_human_service import DigitalHumanService
    svc = DigitalHumanService()
    out = await svc.generate(job_id="1", image_url="http://i/x.jpg",
                             script_text="字"*2000, voice_id="longxiaochun")
    assert out["status"] == "failed" and "过长" in out["error_message"]

@pytest.mark.asyncio
async def test_dh_happy_path():
    from app.services.digital_human_service import DigitalHumanService
    from app.providers.tts.mock import MockTTS
    from app.providers.avatar.mock import MockAvatarProvider
    class FakeStorage:
        async def upload(self, key, data, content_type="application/octet-stream"):
            return f"https://oss/{key}"
    async def fake_fetch(url):
        return b"fakevideo"
    svc = DigitalHumanService(tts=MockTTS(), avatar=MockAvatarProvider(),
                              storage=FakeStorage(), video_fetcher=fake_fetch)
    out = await svc.generate(job_id="1", image_url="http://i/x.jpg",
                             script_text="家人们这款产品真的绝了", voice_id="zh_female_gentle")
    assert out["status"] == "completed"
    assert out["audio_url"].startswith("https://oss/")
    assert out["video_url"].endswith(".mp4")  # 直接用 D-ID/mock 的 result_url，不再转存 OSS


# ── Task 7: API 端点测试 ─────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_dh_endpoint(monkeypatch):
    from httpx import AsyncClient, ASGITransport
    from app.main import app
    import app.api.digital_human as dh
    from app.database import get_db
    from unittest.mock import AsyncMock, MagicMock
    mock_db = MagicMock()
    mock_db.add = MagicMock()
    mock_db.commit = AsyncMock()
    async def override_db():
        yield mock_db
    app.dependency_overrides[get_db] = override_db
    async def fake_run(*a, **k): pass
    monkeypatch.setattr(dh, "run_digital_human", fake_run)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
            r = await c.post("/api/v1/digital-human/create",
                             json={"image_url":"http://i/x.jpg","script_text":"测试口播","voice_id":"longxiaochun"})
        assert r.status_code == 200
        assert r.json()["status"] == "pending"
    finally:
        app.dependency_overrides.clear()
