"""Add modulo_sistema and acao_permissao tables.

Revision ID: 8a3f5d7e9c2b
Revises: 7f2c1e9a4b11
Create Date: 2026-03-16 12:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '8a3f5d7e9c2b'
down_revision = '7f2c1e9a4b11'
branch_labels = None
depends_on = None


def upgrade():
    # Create modulo_sistema table
    op.create_table(
        'modulo_sistema',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('codigo', sa.String(50), nullable=False),
        sa.Column('nome', sa.String(120), nullable=False),
        sa.Column('descricao', sa.Text(), nullable=True),
        sa.Column('icone', sa.String(50), nullable=True),
        sa.Column('ordem', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('ativo', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('data_criacao', sa.DateTime(), nullable=False),
        sa.Column('data_atualizacao', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_modulo_sistema_codigo', 'modulo_sistema', ['codigo'], unique=True)

    # Create acao_permissao table
    op.create_table(
        'acao_permissao',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('codigo', sa.String(50), nullable=False),
        sa.Column('nome', sa.String(120), nullable=False),
        sa.Column('descricao', sa.Text(), nullable=True),
        sa.Column('ordem', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('ativo', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('data_criacao', sa.DateTime(), nullable=False),
        sa.Column('data_atualizacao', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_acao_permissao_codigo', 'acao_permissao', ['codigo'], unique=True)

    # Add foreign key columns to permissao_acesso
    op.add_column('permissao_acesso', sa.Column('modulo_id', sa.Integer(), nullable=True))
    op.add_column('permissao_acesso', sa.Column('acao_id', sa.Integer(), nullable=True))
    op.add_column('permissao_acesso', sa.Column('data_atualizacao', sa.DateTime(), nullable=True))

    # Create foreign keys
    op.create_foreign_key('fk_permissao_modulo', 'permissao_acesso', 'modulo_sistema', ['modulo_id'], ['id'])
    op.create_foreign_key('fk_permissao_acao', 'permissao_acesso', 'acao_permissao', ['acao_id'], ['id'])
    op.create_index('ix_permissao_modulo_id', 'permissao_acesso', ['modulo_id'])
    op.create_index('ix_permissao_acao_id', 'permissao_acesso', ['acao_id'])
    op.create_index('idx_permissao_modulo_acao', 'permissao_acesso', ['modulo_id', 'acao_id'])

    # Remove old modulo column (if exists)
    try:
        op.drop_column('permissao_acesso', 'modulo')
    except:
        pass


def downgrade():
    # Revert FK columns and tables
    op.drop_index('idx_permissao_modulo_acao', table_name='permissao_acesso')
    op.drop_index('ix_permissao_acao_id', table_name='permissao_acesso')
    op.drop_index('ix_permissao_modulo_id', table_name='permissao_acesso')
    op.drop_constraint('fk_permissao_acao', 'permissao_acesso', type_='foreignkey')
    op.drop_constraint('fk_permissao_modulo', 'permissao_acesso', type_='foreignkey')
    op.drop_column('permissao_acesso', 'data_atualizacao')
    op.drop_column('permissao_acesso', 'acao_id')
    op.drop_column('permissao_acesso', 'modulo_id')

    op.drop_index('ix_acao_permissao_codigo', table_name='acao_permissao')
    op.drop_table('acao_permissao')

    op.drop_index('ix_modulo_sistema_codigo', table_name='modulo_sistema')
    op.drop_table('modulo_sistema')
