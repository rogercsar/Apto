"""add coluna razao_social em empresa

Revision ID: 154c4c3bc57e
Revises: 9b7f8d2e1a3c
Create Date: 2026-03-12 17:06:52.822622

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '154c4c3bc57e'
down_revision: Union[str, Sequence[str], None] = '9b7f8d2e1a3c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
