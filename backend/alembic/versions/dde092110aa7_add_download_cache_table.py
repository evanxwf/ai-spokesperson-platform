"""add download cache table

Revision ID: dde092110aa7
Revises: 0ad7b6ce31aa
Create Date: 2026-06-14 15:00:47.142431

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'dde092110aa7'
down_revision: Union[str, None] = '0ad7b6ce31aa'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'download_cache',
        sa.Column('id', postgresql.UUID(as_uuid=False), nullable=False),
        sa.Column('video_id', sa.String(19), nullable=False),
        sa.Column('share_url', sa.Text(), nullable=False),
        sa.Column('video_url', sa.Text(), nullable=False),
        sa.Column('cover_url', sa.Text(), nullable=True),
        sa.Column('title', sa.String(500), nullable=True),
        sa.Column('author', sa.String(100), nullable=True),
        sa.Column('duration', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('video_id'),
    )
    op.create_index('ix_download_cache_video_id', 'download_cache', ['video_id'], unique=True)


def downgrade() -> None:
    op.drop_index('ix_download_cache_video_id', table_name='download_cache')
    op.drop_table('download_cache')
