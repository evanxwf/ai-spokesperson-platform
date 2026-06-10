"""Database schema verification tests — validates tables, columns, constraints, and indices."""

import pytest


REQUIRED_TABLES = [
    "users",
    "workspaces",
    "scripts",
    "video_jobs",
    "batch_jobs",
    "assets",
    "alembic_version",
]


EXPECTED_COLUMNS = {
    "scripts": {
        "id": "uuid",
        "user_id": "uuid",
        "workspace_id": "uuid",
        "industry": "character varying",
        "scene": "character varying",
        "style": "character varying",
        "product_info": "jsonb",
        "scripts": "jsonb",
        "titles": "jsonb",
        "cover_text": "text",
        "hashtags": "jsonb",
        "cost": "jsonb",
        "model": "character varying",
        "latency_ms": "integer",
        "is_favorite": "boolean",
        "created_at": "timestamp with time zone",
        "updated_at": "timestamp with time zone",
    },
    "video_jobs": {
        "id": "uuid",
        "batch_id": "uuid",
        "user_id": "uuid",
        "workspace_id": "uuid",
        "status": "character varying",
        "priority": "integer",
        "script_config": "jsonb",
        "tts_config": "jsonb",
        "avatar_config": "jsonb",
        "template_config": "jsonb",
        "script_result": "jsonb",
        "audio_url": "text",
        "avatar_video_url": "text",
        "subtitle_url": "text",
        "final_video_url": "text",
        "cover_image_url": "text",
        "progress": "double precision",
        "cost_total": "double precision",
        "latency_ms": "integer",
        "error_message": "text",
        "retry_count": "integer",
        "created_at": "timestamp with time zone",
        "updated_at": "timestamp with time zone",
        "completed_at": "timestamp with time zone",
    },
    "batch_jobs": {
        "id": "uuid",
        "name": "character varying",
        "status": "character varying",
        "user_id": "uuid",
        "workspace_id": "uuid",
        "source_file": "text",
        "source_data": "jsonb",
        "field_mapping": "jsonb",
        "default_config": "jsonb",
        "total_jobs": "integer",
        "completed_jobs": "integer",
        "failed_jobs": "integer",
        "processing_jobs": "integer",
        "total_cost": "double precision",
        "started_at": "timestamp with time zone",
        "completed_at": "timestamp with time zone",
        "created_at": "timestamp with time zone",
        "updated_at": "timestamp with time zone",
    },
    "assets": {
        "id": "uuid",
        "user_id": "uuid",
        "workspace_id": "uuid",
        "name": "character varying",
        "type": "character varying",
        "category": "character varying",
        "mime_type": "character varying",
        "size_bytes": "bigint",
        "storage_provider": "character varying",
        "bucket": "text",
        "object_key": "text",
        "url": "text",
        "thumbnail_url": "text",
        "width": "integer",
        "height": "integer",
        "duration": "double precision",
        "usage_count": "integer",
        "last_used_at": "timestamp with time zone",
        "tags": "jsonb",
        "metadata": "jsonb",
        "created_at": "timestamp with time zone",
        "updated_at": "timestamp with time zone",
    },
}

REQUIRED_INDICES = [
    "ix_scripts_user_created",
    "ix_scripts_user_id",
    "ix_video_jobs_status",
    "ix_video_jobs_batch",
    "ix_video_jobs_user_created",
    "ix_batch_jobs_user_created",
    "ix_assets_user_category",
    "ix_assets_type",
]

REQUIRED_FOREIGN_KEYS = {
    "scripts": ["scripts_user_id_fkey", "scripts_workspace_id_fkey"],
    "video_jobs": ["video_jobs_user_id_fkey", "video_jobs_batch_id_fkey"],
    "batch_jobs": ["batch_jobs_user_id_fkey"],
    "assets": ["assets_user_id_fkey"],
}

REQUIRED_CHECK_CONSTRAINTS = [
    "ck_scripts_industry",
    "valid_status",
    "ck_assets_type",
    "ck_assets_category",
]


@pytest.mark.asyncio
async def test_all_tables_exist(db_session):
    result = await db_session.execute(
        __import__("sqlalchemy").text(
            "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename"
        )
    )
    tables = [row[0] for row in result.fetchall()]
    for required in REQUIRED_TABLES:
        assert required in tables, f"Table '{required}' not found in {tables}"


@pytest.mark.asyncio
async def test_scripts_columns(db_session):
    await _assert_columns_match(db_session, "scripts")


@pytest.mark.asyncio
async def test_video_jobs_columns(db_session):
    await _assert_columns_match(db_session, "video_jobs")


@pytest.mark.asyncio
async def test_batch_jobs_columns(db_session):
    await _assert_columns_match(db_session, "batch_jobs")


@pytest.mark.asyncio
async def test_assets_columns(db_session):
    await _assert_columns_match(db_session, "assets")


@pytest.mark.asyncio
async def test_performance_indices_exist(db_session):
    result = await db_session.execute(
        __import__("sqlalchemy").text(
            "SELECT indexname FROM pg_indexes WHERE schemaname='public' ORDER BY indexname"
        )
    )
    indices = [row[0] for row in result.fetchall()]
    for required in REQUIRED_INDICES:
        assert required in indices, f"Index '{required}' not found in {indices}"


@pytest.mark.asyncio
async def test_foreign_keys_exist(db_session):
    for table, expected_fks in REQUIRED_FOREIGN_KEYS.items():
        result = await db_session.execute(
            __import__("sqlalchemy").text(
                f"SELECT conname FROM pg_constraint WHERE conrelid = '{table}'::regclass AND contype = 'f'"
            )
        )
        fks = [row[0] for row in result.fetchall()]
        for fk in expected_fks:
            assert fk in fks, f"FK '{fk}' not found on '{table}', got: {fks}"


@pytest.mark.asyncio
async def test_check_constraints_exist(db_session):
    result = await db_session.execute(
        __import__("sqlalchemy").text(
            "SELECT conname FROM pg_constraint WHERE contype = 'c' ORDER BY conname"
        )
    )
    constraints = [row[0] for row in result.fetchall()]
    for required in REQUIRED_CHECK_CONSTRAINTS:
        assert required in constraints, f"Check constraint '{required}' not found in {constraints}"


@pytest.mark.asyncio
async def test_titles_not_nullable(db_session):
    result = await db_session.execute(
        __import__("sqlalchemy").text(
            "SELECT is_nullable FROM information_schema.columns "
            "WHERE table_name='scripts' AND column_name='titles'"
        )
    )
    is_nullable = result.scalar()
    assert is_nullable == "NO", f"scripts.titles should be NOT NULL, got nullable={is_nullable}"


async def _assert_columns_match(db_session, table):
    result = await db_session.execute(
        __import__("sqlalchemy").text(
            f"SELECT column_name, data_type FROM information_schema.columns "
            f"WHERE table_name='{table}' ORDER BY ordinal_position"
        )
    )
    actual = {row[0]: row[1] for row in result.fetchall()}
    expected = EXPECTED_COLUMNS[table]
    for col, dtype in expected.items():
        assert col in actual, f"Column '{table}.{col}' missing. Actual: {list(actual.keys())}"
        assert actual[col] == dtype, f"Column '{table}.{col}' type mismatch: expected {dtype}, got {actual[col]}"
