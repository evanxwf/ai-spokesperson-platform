"""add missing check constraints

Revision ID: 0ad7b6ce31aa
Revises: 213f939cf8e7
Create Date: 2026-06-10 20:18:00.173534

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0ad7b6ce31aa'
down_revision: Union[str, None] = '213f939cf8e7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_check_constraint(
        "ck_scripts_industry",
        "scripts",
        sa.text("industry != ''"),
    )
    op.create_check_constraint(
        "ck_assets_type",
        "assets",
        sa.text("type IN ('image','video','audio')"),
    )
    op.create_check_constraint(
        "ck_assets_category",
        "assets",
        sa.text("category IN ('avatar','background','product','bgm','sticker','cover')"),
    )


def downgrade() -> None:
    op.drop_constraint("ck_assets_category", "assets", type_="check")
    op.drop_constraint("ck_assets_type", "assets", type_="check")
    op.drop_constraint("ck_scripts_industry", "scripts", type_="check")
