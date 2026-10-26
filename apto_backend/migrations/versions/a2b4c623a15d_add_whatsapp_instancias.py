"""add whatsapp_instancias

Revision ID: a2b4c623a15d
Revises: add_modelo_mensagem
Create Date: 2026-03-19 21:48:29.707936

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'a2b4c623a15d'
down_revision: Union[str, Sequence[str], None] = 'add_modelo_mensagem'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'whatsapp_instancias',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('empresa_id', sa.Integer(), nullable=False),
        sa.Column('numero_telefone', sa.String(length=30), nullable=False),
        sa.Column('instance_name', sa.String(length=255), nullable=False),
        sa.Column('status', sa.String(length=50), nullable=False),
        sa.Column('evolution_data', sa.Text(), nullable=True),
        sa.Column('criado_por', sa.Integer(), nullable=True),
        sa.Column('data_criacao', sa.DateTime(), nullable=False),
        sa.Column('data_atualizacao', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['criado_por'], ['usuarios.id']),
        sa.ForeignKeyConstraint(['empresa_id'], ['empresa.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_whatsapp_instancias_empresa_id'), 'whatsapp_instancias', ['empresa_id'], unique=False)
    op.create_index(op.f('ix_whatsapp_instancias_instance_name'), 'whatsapp_instancias', ['instance_name'], unique=True)


def downgrade() -> None:
    op.drop_index(op.f('ix_whatsapp_instancias_instance_name'), table_name='whatsapp_instancias')
    op.drop_index(op.f('ix_whatsapp_instancias_empresa_id'), table_name='whatsapp_instancias')
    op.drop_table('whatsapp_instancias')
