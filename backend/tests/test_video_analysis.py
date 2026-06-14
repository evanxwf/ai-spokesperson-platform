import pytest
from app.models.db_models import VideoAnalysis

def test_video_analysis_table_columns():
    cols = {c.name for c in VideoAnalysis.__table__.columns}
    assert {"id","video_id","user_id","status","transcript",
            "visual_summary","parsed_script","error_message","cost",
            "created_at","updated_at"} <= cols
    assert VideoAnalysis.__tablename__ == "video_analysis"


@pytest.mark.asyncio
async def test_mock_asr_returns_transcript():
    from app.providers.asr.mock import MockASRProvider
    p = MockASRProvider()
    t = await p.transcribe("http://minio/ai-video/downloads/x.mp4")
    assert t.text
    assert isinstance(t.segments, list) and t.segments
    assert {"begin_ms","end_ms","text"} <= set(t.segments[0].keys())


@pytest.mark.asyncio
async def test_mock_vision_describes_frames():
    from app.providers.vision.mock import MockVisionProvider
    p = MockVisionProvider()
    out = await p.analyze_frames(["http://minio/x.jpg"], "描述画面卖点")
    assert isinstance(out, str) and out


def test_qwen_provider_instantiates():
    from app.providers.llm.qwen import QwenProvider
    p = QwenProvider(api_key="test", model="qwen-max")
    assert p.calculate_cost(1000, 1000) == round(0.02+0.06, 4)
