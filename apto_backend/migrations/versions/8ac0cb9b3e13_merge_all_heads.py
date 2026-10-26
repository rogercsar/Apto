"""merge_all_heads

Revision ID: 8ac0cb9b3e13
Revises: 08cdfc2a5244, add_checklist_indexes, add_descricao_sessao, add_empresa_id_to_formularios
Create Date: 2026-03-03 23:21:38.328109

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8ac0cb9b3e13'
down_revision: Union[str, Sequence[str], None] = ('08cdfc2a5244', 'add_checklist_indexes', 'add_descricao_sessao', 'add_empresa_id_to_formularios')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
