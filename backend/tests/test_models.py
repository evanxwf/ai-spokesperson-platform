"""Pydantic model validation and serialization tests."""

import pytest
from pydantic import ValidationError

from app.models.script import ScriptGenerateRequest, ScriptGenerateResponse, Script, ScriptTemplate
from app.models.tts import TTSSynthesizeRequest, TTSSynthesizeResponse, Voice
from app.models.avatar import Avatar, AvatarVideoRequest, AvatarVideoResponse
from app.models.video import VideoCompositionConfig, VideoComposeResponse, BackgroundLayer, AvatarLayer
from app.models.batch import BatchJob, BatchJobCreate, VideoJob, VideoJobStatus
from app.models.asset import Asset, AssetType, AssetCategory


# --- Script models ---

class TestScriptGenerateRequest:
    def test_valid_request(self):
        req = ScriptGenerateRequest(
            industry="餐饮美食",
            scene="门店推广",
            style="种草型",
            product_name="招牌奶茶",
            selling_points="鲜奶现煮",
        )
        assert req.industry == "餐饮美食"
        assert req.duration == 30  # default
        assert req.version_count == 3  # default

    def test_duration_boundaries(self):
        with pytest.raises(ValidationError):
            ScriptGenerateRequest(
                industry="餐饮美食", scene="门店推广", style="种草型",
                product_name="x", selling_points="y", duration=10,
            )
        with pytest.raises(ValidationError):
            ScriptGenerateRequest(
                industry="餐饮美食", scene="门店推广", style="种草型",
                product_name="x", selling_points="y", duration=100,
            )

    def test_missing_required_fields(self):
        with pytest.raises(ValidationError):
            ScriptGenerateRequest(industry="餐饮美食")  # missing scene, style, product_name, selling_points


class TestScriptGenerateResponse:
    def test_valid_response(self):
        resp = ScriptGenerateResponse(
            id="550e8400-e29b-41d4-a716-446655440000",
            scripts=[Script(
                version="A",
                title="爆款标题",
                hook="前3秒hook",
                body="口播正文内容",
                cta="点击购买",
                duration_estimate="30s",
                word_count=150,
            )],
            titles=["标题1", "标题2"],
            cover_text="封面文案",
            hashtags=["#餐饮", "#奶茶"],
            cost=0.05,
            latency_ms=1200,
        )
        assert resp.scripts[0].version == "A"
        assert len(resp.titles) == 2


# --- TTS models ---

class TestTTSSynthesizeRequest:
    def test_valid_request(self):
        req = TTSSynthesizeRequest(voice_id="voice-001", text="测试文本")
        assert req.speed == 1.0
        assert req.pitch == 0
        assert req.emotion == "neutral"
        assert req.provider == "volcano"

    def test_invalid_speed(self):
        with pytest.raises(ValidationError):
            TTSSynthesizeRequest(voice_id="v1", text="test", speed=3.0)
        with pytest.raises(ValidationError):
            TTSSynthesizeRequest(voice_id="v1", text="test", speed=0.1)


class TestTTSSynthesizeResponse:
    def test_valid_response(self):
        resp = TTSSynthesizeResponse(
            id="audio-001",
            audio_url="https://cdn.example.com/audio.mp3",
            duration=15.5,
            waveform_data=[0.1, 0.5, 0.3],
            cost=0.02,
            latency_ms=800,
        )
        assert resp.duration == 15.5


# --- Avatar models ---

class TestAvatar:
    def test_valid_avatar(self):
        avatar = Avatar(
            id="av-001",
            name="专业主播-小美",
            provider="heygen",
            provider_avatar_id="h-123",
            gender="female",
            style="professional",
            age_range="20-30",
            clothing="商务装",
            preview_image_url="https://cdn.example.com/preview.jpg",
            preview_video_url="https://cdn.example.com/preview.mp4",
        )
        assert avatar.is_active is True
        assert avatar.usage_count == 0


class TestAvatarVideoRequest:
    def test_valid_request(self):
        req = AvatarVideoRequest(
            script_id="script-001",
            audio_id="audio-001",
            avatar_id="av-001",
        )
        assert req.background_config == {}


# --- Video composition models ---

class TestVideoCompositionConfig:
    def test_default_background(self):
        config = VideoCompositionConfig(output_id="output-001")
        assert config.background.type == "image"
        assert config.background.color == "#000000"

    def test_full_config(self):
        config = VideoCompositionConfig(
            background=BackgroundLayer(type="color", color="#FFFFFF"),
            avatar_video=AvatarLayer(url="https://cdn.example.com/avatar.mp4"),
            output_id="output-002",
        )
        assert config.avatar_video.chroma_key_color == "#00FF00"


# --- Batch models ---

class TestVideoJobStatus:
    def test_all_statuses_defined(self):
        assert VideoJobStatus.PENDING == "pending"
        assert VideoJobStatus.COMPLETED == "completed"
        assert VideoJobStatus.FAILED == "failed"
        assert VideoJobStatus.CANCELLED == "cancelled"
        assert VideoJobStatus.RETRYING == "retrying"

    def test_invalid_status(self):
        with pytest.raises(ValidationError):
            VideoJob(
                id="job-001",
                status="invalid_status",  # type: ignore
                script_config={},
                tts_config={},
                avatar_config={},
                template_config={},
            )


class TestBatchJobCreate:
    def test_valid_create(self):
        req = BatchJobCreate(
            name="批量生成-2024年6月",
            source_file="https://cdn.example.com/data.csv",
            field_mapping={"product_name": "产品名称列"},
        )
        assert req.default_config == {}


# --- Asset models ---

class TestAssetEnums:
    def test_asset_type_values(self):
        assert AssetType.IMAGE == "image"
        assert AssetType.VIDEO == "video"
        assert AssetType.AUDIO == "audio"

    def test_asset_category_values(self):
        assert AssetCategory.AVATAR == "avatar"
        assert AssetCategory.BACKGROUND == "background"
        assert AssetCategory.BGM == "bgm"

    def test_invalid_asset_type(self):
        with pytest.raises(ValidationError):
            Asset(
                id="asset-001",
                user_id="user-001",
                name="test.png",
                type="document",  # not in enum
                category="avatar",
                url="https://cdn.example.com/test.png",
            )


class TestAsset:
    def test_valid_asset(self):
        asset = Asset(
            id="asset-001",
            user_id="user-001",
            name="company-logo.png",
            type=AssetType.IMAGE,
            category=AssetCategory.PRODUCT,
            url="https://cdn.example.com/logo.png",
        )
        assert asset.storage_provider == "minio"
        assert asset.usage_count == 0
        assert asset.tags == []

    def test_asset_with_tags(self):
        asset = Asset(
            id="asset-002",
            user_id="user-001",
            name="bgm.mp3",
            type=AssetType.AUDIO,
            category=AssetCategory.BGM,
            url="https://cdn.example.com/bgm.mp3",
            tags=["舒缓", "纯音乐"],
        )
        assert len(asset.tags) == 2
