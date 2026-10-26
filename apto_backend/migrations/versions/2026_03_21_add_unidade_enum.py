"""Add UNIDADE value to tipoempresaenum

Revision ID: 2026_03_21_add_unidade_enum
Revises: 68043b62e2eb
Create Date: 2026-03-21 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '2026_03_21_add_unidade_enum'
down_revision = '68043b62e2eb'
branch_labels = None
depends_on = None


def upgrade():
    """Adiciona o valor UNIDADE ao enum tipoempresaenum"""
    conn = op.get_bind()
    
    # Para PostgreSQL, adicionar um novo valor ao ENUM
    conn.execute(sa.text("""
        ALTER TYPE tipoempresaenum ADD VALUE 'UNIDADE' BEFORE 'FILIAL';
    """))


def downgrade():
    """Downgrade não é suportado para ENUM alterations em PostgreSQL"""
    # PostgreSQL não suporta remover valores de ENUM diretamente
    # Seria necessário recrear o tipo inteiro, o que é complexo
    pass
