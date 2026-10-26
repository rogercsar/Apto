"""merge_heads

Revision ID: fca4183beb03
Revises: 2026_03_21_add_unidade_enum, a2b4c623a15d
Create Date: 2026-04-21 20:14:54.243791

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'fca4183beb03'
down_revision: Union[str, Sequence[str], None] = ('2026_03_21_add_unidade_enum', 'a2b4c623a15d')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
