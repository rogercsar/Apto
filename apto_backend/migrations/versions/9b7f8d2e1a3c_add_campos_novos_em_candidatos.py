"""add_campos_novos_em_candidatos

Revision ID: 9b7f8d2e1a3c
Revises: 327ef4a128ae
Create Date: 2026-03-08 20:25:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '9b7f8d2e1a3c'
down_revision: Union[str, Sequence[str], None] = '327ef4a128ae'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('candidatos', sa.Column('estado_civil', sa.String(length=50), nullable=True))
    op.add_column('candidatos', sa.Column('nacionalidade', sa.String(length=50), nullable=True))
    op.add_column('candidatos', sa.Column('cep', sa.String(length=10), nullable=True))
    op.add_column('candidatos', sa.Column('github', sa.String(length=255), nullable=True))
    op.add_column('candidatos', sa.Column('foto_url', sa.String(length=255), nullable=True))
    op.add_column('candidatos', sa.Column('modalidade_trabalho', sa.String(length=50), nullable=True))
    op.add_column('candidatos', sa.Column('tipo_contratacao', sa.String(length=50), nullable=True))
    op.add_column('candidatos', sa.Column('disponibilidade_viagem', sa.Boolean(), nullable=True))
    op.add_column('candidatos', sa.Column('origem_candidato', sa.String(length=100), nullable=True))
    op.add_column('candidatos', sa.Column('consentimento_lgpd', sa.Boolean(), nullable=True, server_default=sa.text('false')))
    op.add_column('candidatos', sa.Column('data_consentimento', sa.DateTime(), nullable=True))
    op.add_column('candidatos', sa.Column('banco_talentos', sa.Boolean(), nullable=True, server_default=sa.text('false')))

    op.alter_column('candidatos', 'consentimento_lgpd', server_default=None)
    op.alter_column('candidatos', 'banco_talentos', server_default=None)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('candidatos', 'banco_talentos')
    op.drop_column('candidatos', 'data_consentimento')
    op.drop_column('candidatos', 'consentimento_lgpd')
    op.drop_column('candidatos', 'origem_candidato')
    op.drop_column('candidatos', 'disponibilidade_viagem')
    op.drop_column('candidatos', 'tipo_contratacao')
    op.drop_column('candidatos', 'modalidade_trabalho')
    op.drop_column('candidatos', 'foto_url')
    op.drop_column('candidatos', 'github')
    op.drop_column('candidatos', 'cep')
    op.drop_column('candidatos', 'nacionalidade')
    op.drop_column('candidatos', 'estado_civil')
