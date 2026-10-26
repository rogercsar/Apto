"""Add modelos_mensagem table

Revision ID: add_modelo_mensagem
Revises: add_score_match_cv
Create Date: 2026-03-19

"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'add_modelo_mensagem'
down_revision = 'add_score_match_cv'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'modelos_mensagem',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('nome', sa.String(length=255), nullable=False),
        sa.Column('status', sa.String(length=20), nullable=False, server_default='ATIVO'),
        sa.Column('descricao', sa.Text(), nullable=False),
        sa.Column('tags_json', sa.Text(), nullable=True),
        sa.Column('empresa_id', sa.Integer(), nullable=False),
        sa.Column('criado_por', sa.Integer(), nullable=True),
        sa.Column('data_criacao', sa.DateTime(), nullable=False),
        sa.Column('data_atualizacao', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['empresa_id'], ['empresa.id']),
        sa.ForeignKeyConstraint(['criado_por'], ['usuarios.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('empresa_id', 'nome', name='uq_modelos_mensagem_empresa_nome'),
    )
    op.create_index('ix_modelos_mensagem_nome', 'modelos_mensagem', ['nome'], unique=False)
    op.create_index('ix_modelos_mensagem_status', 'modelos_mensagem', ['status'], unique=False)
    op.create_index('ix_modelos_mensagem_empresa_id', 'modelos_mensagem', ['empresa_id'], unique=False)


def downgrade():
    op.drop_index('ix_modelos_mensagem_empresa_id', table_name='modelos_mensagem')
    op.drop_index('ix_modelos_mensagem_status', table_name='modelos_mensagem')
    op.drop_index('ix_modelos_mensagem_nome', table_name='modelos_mensagem')
    op.drop_table('modelos_mensagem')
