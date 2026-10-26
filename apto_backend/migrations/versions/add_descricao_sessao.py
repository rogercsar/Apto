"""Add descricao_sessao to checklists_diarios

Revision ID: add_descricao_sessao
Revises: 
Create Date: 2025-11-15

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'add_descricao_sessao'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    # Adicionar coluna descricao_sessao na tabela checklists_diarios
    op.add_column('checklists_diarios', sa.Column('descricao_sessao', sa.Text(), nullable=True))


def downgrade():
    # Remover coluna descricao_sessao
    op.drop_column('checklists_diarios', 'descricao_sessao')
