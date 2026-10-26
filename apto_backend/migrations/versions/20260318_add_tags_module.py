"""Add tags module: tags table, vagas_tags association, candidato escolaridade/experiencias

Revision ID: 20260318_add_tags_module
Revises: 20260317_cred_candidato
Create Date: 2026-03-18 10:00:00.000000
"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '20260318_add_tags_module'
down_revision = '20260317_cred_candidato'
branch_labels = None
depends_on = None


def upgrade():
    # Tabela de tags
    op.create_table(
        'tags',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('nome', sa.String(length=100), nullable=False),
        sa.Column('descricao', sa.Text(), nullable=True),
        sa.Column('empresa_id', sa.Integer(), nullable=False),
        sa.Column('data_criacao', sa.DateTime(), nullable=False),
        sa.Column('data_atualizacao', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['empresa_id'], ['empresa.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_tags_nome'), 'tags', ['nome'], unique=False)
    op.create_index(op.f('ix_tags_empresa_id'), 'tags', ['empresa_id'], unique=False)

    # Tabela associativa vaga <-> tag (many-to-many)
    op.create_table(
        'vagas_tags',
        sa.Column('vaga_id', sa.Integer(), nullable=False),
        sa.Column('tag_id', sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(['vaga_id'], ['vagas.id']),
        sa.ForeignKeyConstraint(['tag_id'], ['tags.id']),
        sa.PrimaryKeyConstraint('vaga_id', 'tag_id'),
    )

    # Novos campos no candidato
    op.add_column('candidatos', sa.Column('escolaridade', sa.Text(), nullable=True))
    op.add_column('candidatos', sa.Column('experiencias', sa.Text(), nullable=True))


def downgrade():
    op.drop_column('candidatos', 'experiencias')
    op.drop_column('candidatos', 'escolaridade')
    op.drop_table('vagas_tags')
    op.drop_index(op.f('ix_tags_empresa_id'), table_name='tags')
    op.drop_index(op.f('ix_tags_nome'), table_name='tags')
    op.drop_table('tags')
