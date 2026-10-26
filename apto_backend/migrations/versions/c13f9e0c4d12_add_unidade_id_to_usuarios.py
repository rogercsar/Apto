"""add_unidade_id_to_usuarios

Revision ID: c13f9e0c4d12
Revises: 68043b62e2eb
Create Date: 2026-03-13 14:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c13f9e0c4d12'
down_revision: Union[str, Sequence[str], None] = '68043b62e2eb'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('usuarios', sa.Column('unidade_id', sa.Integer(), nullable=True))
    op.create_index('ix_usuarios_unidade_id', 'usuarios', ['unidade_id'], unique=False)
    op.create_foreign_key(
        'fk_usuarios_unidade_id_unidade',
        'usuarios',
        'unidade',
        ['unidade_id'],
        ['id'],
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('fk_usuarios_unidade_id_unidade', 'usuarios', type_='foreignkey')
    op.drop_index('ix_usuarios_unidade_id', table_name='usuarios')
    op.drop_column('usuarios', 'unidade_id')
