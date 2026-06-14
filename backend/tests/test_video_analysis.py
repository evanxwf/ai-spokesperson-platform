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


# ── Task 7: VideoAnalysisService 编排 ───────────────────────────────────────

@pytest.mark.asyncio
async def test_analyze_rejects_long_video():
    from app.services.video_analysis_service import VideoAnalysisService
    svc = VideoAnalysisService()
    result = await svc.analyze(video_id="123", video_url="u", duration=400,
                               user_id="u1")
    assert result["status"] == "failed"
    assert "5分钟" in result["error_message"]


async def _fake_frames(video_url, max_frames):
    return ["http://minio/ai-video/frames/123/frame_001.jpg"]


@pytest.mark.asyncio
async def test_analyze_happy_path_builds_script():
    from app.services.video_analysis_service import VideoAnalysisService
    from app.providers.asr.mock import MockASRProvider
    from app.providers.vision.mock import MockVisionProvider
    class FakeFusion:
        async def generate(self, sp, up, **k):
            return '{"title":"火锅","hook":"家人们","body":"正文","cta":"下单",'\
                   '"selling_points":["立减20"],"visual_points":["产品特写"]}'
        def calculate_cost(self, i, o): return 0.01
    svc = VideoAnalysisService(asr=MockASRProvider(), vision=MockVisionProvider(),
                               fusion=FakeFusion(), frame_extractor=_fake_frames)
    out = await svc.analyze(video_id="123", video_url="u", duration=30, user_id="u1")
    assert out["status"] == "completed"
    assert out["parsed_script"]["hook"] == "家人们"
    assert out["transcript"]["text"]


@pytest.mark.asyncio
async def test_analyze_default_mock_fusion_has_correct_fields():
    from app.services.video_analysis_service import VideoAnalysisService, _MockFusionProvider
    from app.providers.asr.mock import MockASRProvider
    from app.providers.vision.mock import MockVisionProvider
    svc = VideoAnalysisService(asr=MockASRProvider(), vision=MockVisionProvider(),
                               fusion=_MockFusionProvider(), frame_extractor=_fake_frames)
    out = await svc.analyze(video_id="1", video_url="u", duration=30, user_id="u1")
    assert out["status"] == "completed"
    assert out["parsed_script"]["hook"]
    assert isinstance(out["parsed_script"]["selling_points"], list)
