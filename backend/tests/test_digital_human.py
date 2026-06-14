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
