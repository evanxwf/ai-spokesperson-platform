"""
SQLAlchemy ORM models — corresponds to TECH_SPEC Appendix C database schema.
"""

import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()


def _new_uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.utcnow()


# ---------------------------------------------------------------------------
# Minimal User / Workspace tables (referenced by core tables)
# ---------------------------------------------------------------------------

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    phone = Column(String(11), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    nickname = Column(String(50))
    points_balance = Column(Integer, nullable=False, default=0)
    role = Column(String(10), nullable=False, default='user')

    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)

    __table_args__ = (
        CheckConstraint("role IN ('user','admin')", name="ck_users_role"),
    )


class PointTransaction(Base):
    __tablename__ = "point_transactions"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    type = Column(String(10), nullable=False)
    amount = Column(Integer, nullable=False)
    balance_after = Column(Integer, nullable=False)
    reference_type = Column(String(20))
    reference_id = Column(UUID(as_uuid=False))
    description = Column(String(200))

    created_at = Column(DateTime(timezone=True), default=_now)

    __table_args__ = (
        CheckConstraint(
            "type IN ('recharge','consume','refund')",
            name="ck_pt_type",
        ),
        CheckConstraint(
            "reference_type IN ('admin_recharge','video_job') OR reference_type IS NULL",
            name="ck_pt_reference_type",
        ),
        Index("idx_pt_user_created", "user_id", text("created_at DESC")),
    )


class AdminOperationLog(Base):
    __tablename__ = "admin_operation_logs"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    admin_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    target_user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    operation_type = Column(String(20), nullable=False)
    amount = Column(Integer, nullable=False)
    balance_after = Column(Integer, nullable=False, default=0)
    reason = Column(String(200), nullable=False)

    created_at = Column(DateTime(timezone=True), default=_now)

    __table_args__ = (
        CheckConstraint(
            "operation_type = 'recharge'",
            name="ck_aol_operation_type",
        ),
        Index("idx_aol_admin", "admin_id", text("created_at DESC")),
    )


class Workspace(Base):
    __tablename__ = "workspaces"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    name = Column(String(100), nullable=False)
    slug = Column(String(50), unique=True, nullable=False)
    created_by = Column(UUID(as_uuid=False), ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True), default=_now)


# ---------------------------------------------------------------------------
# Core tables
# ---------------------------------------------------------------------------

class Script(Base):
    __tablename__ = "scripts"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False, index=True)
    workspace_id = Column(UUID(as_uuid=False), ForeignKey("workspaces.id"), nullable=True)

    industry = Column(String(50), nullable=False)
    scene = Column(String(50), nullable=False)
    style = Column(String(20), nullable=False)
    product_info = Column(JSONB, nullable=False, default=dict)
    scripts = Column(JSONB, nullable=False, default=list)
    titles = Column(JSONB, nullable=False, default=list)
    cover_text = Column(Text)
    hashtags = Column(JSONB, default=list)
    cost = Column(JSONB, default=dict)
    model = Column(String(50))
    latency_ms = Column(Integer)
    is_favorite = Column(Boolean, default=False)

    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)

    __table_args__ = (
        CheckConstraint("industry != ''", name="ck_scripts_industry"),
        Index("ix_scripts_user_created", text("user_id"), text("created_at DESC")),
    )


class VideoJob(Base):
    __tablename__ = "video_jobs"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    workspace_id = Column(UUID(as_uuid=False), nullable=True)
    batch_id = Column(UUID(as_uuid=False), ForeignKey("batch_jobs.id"), nullable=True)

    status = Column(String(20), nullable=False, default="pending")
    priority = Column(Integer, default=5)

    script_config = Column(JSONB, nullable=False, default=dict)
    tts_config = Column(JSONB, nullable=False, default=dict)
    avatar_config = Column(JSONB, nullable=False, default=dict)
    template_config = Column(JSONB, nullable=False, default=dict)

    script_result = Column(JSONB)
    audio_url = Column(Text)
    avatar_video_url = Column(Text)
    subtitle_url = Column(Text)
    final_video_url = Column(Text)
    cover_image_url = Column(Text)

    progress = Column(Float, default=0.0)
    cost_total = Column(Float, default=0.0)
    latency_ms = Column(Integer)
    error_message = Column(Text)
    retry_count = Column(Integer, default=0)

    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)
    completed_at = Column(DateTime(timezone=True))

    __table_args__ = (
        CheckConstraint(
            """status IN (
                'pending','queued','script_generating','tts_synthesizing',
                'avatar_rendering','subtitle_generating','video_composing',
                'completed','failed','cancelled','retrying'
            )""",
            name="ck_video_jobs_status",
        ),
        Index("ix_video_jobs_status", "status"),
        Index("ix_video_jobs_batch", "batch_id"),
        Index("ix_video_jobs_user_created", text("user_id"), text("created_at DESC")),
    )


class BatchJob(Base):
    __tablename__ = "batch_jobs"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    name = Column(String(200), nullable=False)
    status = Column(String(20), nullable=False, default="pending")
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    workspace_id = Column(UUID(as_uuid=False), nullable=True)

    source_file = Column(Text, nullable=False)
    source_data = Column(JSONB, nullable=False, default=dict)
    field_mapping = Column(JSONB, nullable=False, default=dict)
    default_config = Column(JSONB, nullable=False, default=dict)

    total_jobs = Column(Integer, nullable=False, default=0)
    completed_jobs = Column(Integer, default=0)
    failed_jobs = Column(Integer, default=0)
    processing_jobs = Column(Integer, default=0)
    total_cost = Column(Float, default=0.0)

    started_at = Column(DateTime(timezone=True))
    completed_at = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)

    # Relationships
    video_jobs = relationship("VideoJob", backref="batch", lazy="dynamic")

    __table_args__ = (
        Index("ix_batch_jobs_user_created", text("user_id"), text("created_at DESC")),
    )


class Avatar(Base):
    """Digital human avatar catalog — see TECH_SPEC §4.4."""

    __tablename__ = "avatars"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    name = Column(String(100), nullable=False)
    provider = Column(String(20), nullable=False, default="builtin")
    provider_avatar_id = Column(String(100), nullable=False, default="")
    gender = Column(String(10), nullable=False)
    style = Column(String(20), nullable=False)
    age_range = Column(String(20), nullable=False, default="20-30")
    clothing = Column(String(50), nullable=False, default="商务装")
    description = Column(Text, default="")
    preview_image_url = Column(Text, nullable=False)
    preview_video_url = Column(Text, default="")
    supported_languages = Column(JSONB, default=list)
    is_active = Column(Boolean, default=True)
    usage_count = Column(Integer, default=0)
    cost_per_minute = Column(Float, default=0.0)
    is_custom = Column(Boolean, default=False)
    trained_by = Column(UUID(as_uuid=False), nullable=True)
    training_status = Column(String(20), nullable=True)

    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)

    __table_args__ = (
        CheckConstraint(
            "gender IN ('male','female')",
            name="ck_avatars_gender",
        ),
        CheckConstraint(
            "provider IN ('builtin','heygen','did','guiji','custom')",
            name="ck_avatars_provider",
        ),
        Index("ix_avatars_active_style", "is_active", "style"),
    )


class VideoTemplate(Base):
    """Video composition template — see TECH_SPEC §6.4 Template DSL."""

    __tablename__ = "video_templates"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    name = Column(String(100), nullable=False)
    category = Column(String(50), nullable=False)
    thumbnail_url = Column(Text, nullable=False)
    duration = Column(Integer, nullable=False, default=15)
    aspect_ratio = Column(String(10), nullable=False, default="9:16")
    tags = Column(JSONB, default=list)
    is_active = Column(Boolean, default=True)

    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)

    __table_args__ = (
        CheckConstraint(
            "aspect_ratio IN ('9:16','16:9','1:1')",
            name="ck_video_templates_aspect_ratio",
        ),
        Index("ix_video_templates_active_category", "is_active", "category"),
    )


class DownloadCache(Base):
    """Cached Douyin video downloads — avoids re-downloading the same video."""

    __tablename__ = "download_cache"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    video_id = Column(String(19), unique=True, nullable=False)
    share_url = Column(Text, nullable=False)
    video_url = Column(Text, nullable=False)
    cover_url = Column(Text)
    title = Column(String(500))
    author = Column(String(100))
    duration = Column(Integer)

    created_at = Column(DateTime(timezone=True), default=_now)

    __table_args__ = (
        Index("ix_download_cache_video_id", "video_id", unique=True),
    )


class VideoAnalysis(Base):
    __tablename__ = "video_analysis"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    video_id = Column(String(19), nullable=False)   # 软关联 download_cache.video_id
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    status = Column(String(12), nullable=False, default="pending")
    transcript = Column(JSONB)        # { text, segments:[{begin_ms,end_ms,text}] }
    visual_summary = Column(JSONB)    # { frames:[{url,desc}], summary }
    parsed_script = Column(JSONB)     # { title,hook,body,cta,selling_points[],visual_points[] }
    error_message = Column(String(500))
    cost = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)

    __table_args__ = (
        CheckConstraint(
            "status IN ('pending','processing','completed','failed')",
            name="ck_video_analysis_status",
        ),
        Index("ix_video_analysis_video_id", "video_id"),
    )


class DigitalHumanVideo(Base):
    __tablename__ = "digital_human_video"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    source_video_id = Column(String(19))
    image_url = Column(Text, nullable=False)
    script_text = Column(Text, nullable=False)
    voice_id = Column(String(40), nullable=False)
    status = Column(String(12), nullable=False, default="pending")
    audio_url = Column(Text)
    video_url = Column(Text)
    did_talk_id = Column(String(64))
    error_message = Column(String(500))
    cost = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)

    __table_args__ = (
        CheckConstraint("status IN ('pending','processing','completed','failed')", name="ck_dhv_status"),
        Index("ix_dhv_user_created", "user_id", text("created_at DESC")),
    )


class Asset(Base):
    __tablename__ = "assets"

    id = Column(UUID(as_uuid=False), primary_key=True, default=_new_uuid)
    user_id = Column(UUID(as_uuid=False), ForeignKey("users.id"), nullable=False)
    workspace_id = Column(UUID(as_uuid=False), nullable=True)

    name = Column(String(255), nullable=False)
    type = Column(String(20), nullable=False)
    category = Column(String(30), nullable=False)
    mime_type = Column(String(100))
    size_bytes = Column(BigInteger)
    storage_provider = Column(String(20))
    bucket = Column(Text)
    object_key = Column(Text)
    url = Column(Text, nullable=False)
    thumbnail_url = Column(Text)
    width = Column(Integer)
    height = Column(Integer)
    duration = Column(Float)
    usage_count = Column(Integer, default=0)
    last_used_at = Column(DateTime(timezone=True))
    tags = Column(JSONB, default=list)
    metadata_ = Column("metadata", JSONB, default=dict)

    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now)

    __table_args__ = (
        CheckConstraint(
            "type IN ('image','video','audio')",
            name="ck_assets_type",
        ),
        CheckConstraint(
            "category IN ('avatar','background','product','bgm','sticker','cover')",
            name="ck_assets_category",
        ),
        Index("ix_assets_user_category", "user_id", "category"),
        Index("ix_assets_type", "type"),
    )
