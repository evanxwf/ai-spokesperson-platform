"""add_balance_after_to_admin_operation_logs

Revision ID: ac7f6ac3366e
Revises: dde092110aa7
Create Date: 2026-06-14 16:04:19.293236

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ac7f6ac3366e'
down_revision: Union[str, None] = 'dde092110aa7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('admin_operation_logs',
        sa.Column('balance_after', sa.Integer(), nullable=False, server_default='0'))


def downgrade() -> None:
    op.drop_column('admin_operation_logs', 'balance_after')
