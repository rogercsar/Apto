"""Access control core tables

Revision ID: 7f2c1e9a4b11
Revises: 001_email_index
Create Date: 2026-03-16

"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '7f2c1e9a4b11'
down_revision = '001_email_index'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'perfil_acesso',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('codigo', sa.String(length=50), nullable=False),
        sa.Column('nome', sa.String(length=120), nullable=False),
        sa.Column('descricao', sa.Text(), nullable=True),
        sa.Column('ativo', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('data_criacao', sa.DateTime(), nullable=False),
        sa.Column('data_atualizacao', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('codigo'),
    )
    op.create_index('ix_perfil_acesso_codigo', 'perfil_acesso', ['codigo'])

    op.create_table(
        'permissao_acesso',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('codigo', sa.String(length=120), nullable=False),
        sa.Column('modulo', sa.String(length=50), nullable=True),
        sa.Column('descricao', sa.Text(), nullable=True),
        sa.Column('ativo', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('data_criacao', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('codigo'),
    )
    op.create_index('ix_permissao_acesso_codigo', 'permissao_acesso', ['codigo'])
    op.create_index('ix_permissao_acesso_modulo', 'permissao_acesso', ['modulo'])

    op.create_table(
        'perfil_permissao',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('perfil_id', sa.Integer(), nullable=False),
        sa.Column('permissao_id', sa.Integer(), nullable=False),
        sa.Column('data_criacao', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['perfil_id'], ['perfil_acesso.id']),
        sa.ForeignKeyConstraint(['permissao_id'], ['permissao_acesso.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('perfil_id', 'permissao_id', name='uq_perfil_permissao'),
    )
    op.create_index('ix_perfil_permissao_perfil_id', 'perfil_permissao', ['perfil_id'])
    op.create_index('ix_perfil_permissao_permissao_id', 'perfil_permissao', ['permissao_id'])

    op.create_table(
        'usuario_perfil',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('usuario_id', sa.Integer(), nullable=False),
        sa.Column('perfil_id', sa.Integer(), nullable=False),
        sa.Column('data_criacao', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['perfil_id'], ['perfil_acesso.id']),
        sa.ForeignKeyConstraint(['usuario_id'], ['usuarios.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('usuario_id', 'perfil_id', name='uq_usuario_perfil'),
    )
    op.create_index('ix_usuario_perfil_usuario_id', 'usuario_perfil', ['usuario_id'])
    op.create_index('ix_usuario_perfil_perfil_id', 'usuario_perfil', ['perfil_id'])

    op.create_table(
        'usuario_permissao',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('usuario_id', sa.Integer(), nullable=False),
        sa.Column('permissao_id', sa.Integer(), nullable=False),
        sa.Column('data_criacao', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['permissao_id'], ['permissao_acesso.id']),
        sa.ForeignKeyConstraint(['usuario_id'], ['usuarios.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('usuario_id', 'permissao_id', name='uq_usuario_permissao'),
    )
    op.create_index('ix_usuario_permissao_usuario_id', 'usuario_permissao', ['usuario_id'])
    op.create_index('ix_usuario_permissao_permissao_id', 'usuario_permissao', ['permissao_id'])

    op.create_table(
        'usuario_empresa_acesso',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('usuario_id', sa.Integer(), nullable=False),
        sa.Column('empresa_id', sa.Integer(), nullable=False),
        sa.Column('data_criacao', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['empresa_id'], ['empresa.id']),
        sa.ForeignKeyConstraint(['usuario_id'], ['usuarios.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('usuario_id', 'empresa_id', name='uq_usuario_empresa_acesso'),
    )
    op.create_index('ix_usuario_empresa_acesso_usuario_id', 'usuario_empresa_acesso', ['usuario_id'])
    op.create_index('ix_usuario_empresa_acesso_empresa_id', 'usuario_empresa_acesso', ['empresa_id'])

    op.create_table(
        'usuario_unidade_acesso',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('usuario_id', sa.Integer(), nullable=False),
        sa.Column('unidade_id', sa.Integer(), nullable=False),
        sa.Column('data_criacao', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['unidade_id'], ['unidade.id']),
        sa.ForeignKeyConstraint(['usuario_id'], ['usuarios.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('usuario_id', 'unidade_id', name='uq_usuario_unidade_acesso'),
    )
    op.create_index('ix_usuario_unidade_acesso_usuario_id', 'usuario_unidade_acesso', ['usuario_id'])
    op.create_index('ix_usuario_unidade_acesso_unidade_id', 'usuario_unidade_acesso', ['unidade_id'])

    op.create_table(
        'auditoria_acesso',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('ator_usuario_id', sa.Integer(), nullable=True),
        sa.Column('alvo_usuario_id', sa.Integer(), nullable=False),
        sa.Column('acao', sa.String(length=100), nullable=False),
        sa.Column('detalhes', sa.JSON(), nullable=True),
        sa.Column('ip_origem', sa.String(length=64), nullable=True),
        sa.Column('user_agent', sa.String(length=255), nullable=True),
        sa.Column('data_evento', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['alvo_usuario_id'], ['usuarios.id']),
        sa.ForeignKeyConstraint(['ator_usuario_id'], ['usuarios.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_auditoria_acesso_ator_usuario_id', 'auditoria_acesso', ['ator_usuario_id'])
    op.create_index('ix_auditoria_acesso_alvo_usuario_id', 'auditoria_acesso', ['alvo_usuario_id'])
    op.create_index('ix_auditoria_acesso_acao', 'auditoria_acesso', ['acao'])
    op.create_index('ix_auditoria_acesso_data_evento', 'auditoria_acesso', ['data_evento'])


def downgrade():
    op.drop_index('ix_auditoria_acesso_data_evento', table_name='auditoria_acesso')
    op.drop_index('ix_auditoria_acesso_acao', table_name='auditoria_acesso')
    op.drop_index('ix_auditoria_acesso_alvo_usuario_id', table_name='auditoria_acesso')
    op.drop_index('ix_auditoria_acesso_ator_usuario_id', table_name='auditoria_acesso')
    op.drop_table('auditoria_acesso')

    op.drop_index('ix_usuario_unidade_acesso_unidade_id', table_name='usuario_unidade_acesso')
    op.drop_index('ix_usuario_unidade_acesso_usuario_id', table_name='usuario_unidade_acesso')
    op.drop_table('usuario_unidade_acesso')

    op.drop_index('ix_usuario_empresa_acesso_empresa_id', table_name='usuario_empresa_acesso')
    op.drop_index('ix_usuario_empresa_acesso_usuario_id', table_name='usuario_empresa_acesso')
    op.drop_table('usuario_empresa_acesso')

    op.drop_index('ix_usuario_permissao_permissao_id', table_name='usuario_permissao')
    op.drop_index('ix_usuario_permissao_usuario_id', table_name='usuario_permissao')
    op.drop_table('usuario_permissao')

    op.drop_index('ix_usuario_perfil_perfil_id', table_name='usuario_perfil')
    op.drop_index('ix_usuario_perfil_usuario_id', table_name='usuario_perfil')
    op.drop_table('usuario_perfil')

    op.drop_index('ix_perfil_permissao_permissao_id', table_name='perfil_permissao')
    op.drop_index('ix_perfil_permissao_perfil_id', table_name='perfil_permissao')
    op.drop_table('perfil_permissao')

    op.drop_index('ix_permissao_acesso_modulo', table_name='permissao_acesso')
    op.drop_index('ix_permissao_acesso_codigo', table_name='permissao_acesso')
    op.drop_table('permissao_acesso')

    op.drop_index('ix_perfil_acesso_codigo', table_name='perfil_acesso')
    op.drop_table('perfil_acesso')
