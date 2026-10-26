"""Add kanban fields to candidato_vaga and historico_movimentacoes

Revision ID: 20260316114500
Revises: 20260316101030
Create Date: 2026-03-16 11:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20260316114500'
down_revision: Union[str, Sequence[str], None] = '20260316101030'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add kanban tracking fields to candidacies and movement history."""
    op.add_column('candidato_vaga', sa.Column('etapa_atual_id', sa.Integer(), nullable=True))
    op.add_column('candidato_vaga', sa.Column('etapa_atual_nome', sa.String(length=255), nullable=True))
    op.add_column('candidato_vaga', sa.Column('resultado_etapa', sa.String(length=50), nullable=True))
    op.add_column('candidato_vaga', sa.Column('ultima_movimentacao_em', sa.DateTime(), nullable=True))
    op.create_index('ix_candidato_vaga_etapa_atual_id', 'candidato_vaga', ['etapa_atual_id'], unique=False)
    op.create_foreign_key(
        'fk_candidato_vaga_etapa_atual_id',
        'candidato_vaga',
        'etapas_processo',
        ['etapa_atual_id'],
        ['id'],
    )

    op.add_column('historico_movimentacoes', sa.Column('candidato_vaga_id', sa.Integer(), nullable=True))
    op.add_column('historico_movimentacoes', sa.Column('vaga_id', sa.Integer(), nullable=True))
    op.add_column('historico_movimentacoes', sa.Column('etapa_origem_id', sa.Integer(), nullable=True))
    op.add_column('historico_movimentacoes', sa.Column('etapa_destino_id', sa.Integer(), nullable=True))
    op.create_index('ix_historico_movimentacoes_candidato_vaga_id', 'historico_movimentacoes', ['candidato_vaga_id'], unique=False)
    op.create_index('ix_historico_movimentacoes_vaga_id', 'historico_movimentacoes', ['vaga_id'], unique=False)
    op.create_foreign_key(
        'fk_historico_movimentacoes_candidato_vaga_id',
        'historico_movimentacoes',
        'candidato_vaga',
        ['candidato_vaga_id'],
        ['id'],
    )
    op.create_foreign_key(
        'fk_historico_movimentacoes_vaga_id',
        'historico_movimentacoes',
        'vagas',
        ['vaga_id'],
        ['id'],
    )
    op.create_foreign_key(
        'fk_historico_movimentacoes_etapa_origem_id',
        'historico_movimentacoes',
        'etapas_processo',
        ['etapa_origem_id'],
        ['id'],
    )
    op.create_foreign_key(
        'fk_historico_movimentacoes_etapa_destino_id',
        'historico_movimentacoes',
        'etapas_processo',
        ['etapa_destino_id'],
        ['id'],
    )

    op.execute("""
        UPDATE candidato_vaga cv
        SET etapa_atual_id = c.etapa_atual_id,
            etapa_atual_nome = COALESCE(c.etapa_atual, ep.titulo),
            resultado_etapa = c.resultado_etapa,
            ultima_movimentacao_em = COALESCE(c.data_atualizacao, c.data_inscricao)
        FROM candidatos c
        LEFT JOIN etapas_processo ep ON ep.id = c.etapa_atual_id
        WHERE cv.candidato_id = c.id
          AND cv.vaga_id = c.vaga_id
    """)

    op.execute("""
        UPDATE historico_movimentacoes hm
        SET candidato_vaga_id = cv.id,
            vaga_id = cv.vaga_id
        FROM candidatos c
        JOIN candidato_vaga cv ON cv.candidato_id = c.id AND cv.vaga_id = c.vaga_id
        WHERE hm.candidato_id = c.id
          AND hm.candidato_vaga_id IS NULL
    """)

    op.execute("""
        UPDATE historico_movimentacoes hm
        SET etapa_origem_id = ep.id
        FROM etapas_processo ep
        WHERE hm.vaga_id = ep.vaga_id
          AND hm.etapa_origem = ep.titulo
          AND hm.etapa_origem_id IS NULL
    """)

    op.execute("""
        UPDATE historico_movimentacoes hm
        SET etapa_destino_id = ep.id
        FROM etapas_processo ep
        WHERE hm.vaga_id = ep.vaga_id
          AND hm.etapa_destino = ep.titulo
          AND hm.etapa_destino_id IS NULL
    """)


def downgrade() -> None:
    """Remove kanban tracking fields from candidacies and movement history."""
    op.drop_constraint('fk_historico_movimentacoes_etapa_destino_id', 'historico_movimentacoes', type_='foreignkey')
    op.drop_constraint('fk_historico_movimentacoes_etapa_origem_id', 'historico_movimentacoes', type_='foreignkey')
    op.drop_constraint('fk_historico_movimentacoes_vaga_id', 'historico_movimentacoes', type_='foreignkey')
    op.drop_constraint('fk_historico_movimentacoes_candidato_vaga_id', 'historico_movimentacoes', type_='foreignkey')
    op.drop_index('ix_historico_movimentacoes_vaga_id', table_name='historico_movimentacoes')
    op.drop_index('ix_historico_movimentacoes_candidato_vaga_id', table_name='historico_movimentacoes')
    op.drop_column('historico_movimentacoes', 'etapa_destino_id')
    op.drop_column('historico_movimentacoes', 'etapa_origem_id')
    op.drop_column('historico_movimentacoes', 'vaga_id')
    op.drop_column('historico_movimentacoes', 'candidato_vaga_id')

    op.drop_constraint('fk_candidato_vaga_etapa_atual_id', 'candidato_vaga', type_='foreignkey')
    op.drop_index('ix_candidato_vaga_etapa_atual_id', table_name='candidato_vaga')
    op.drop_column('candidato_vaga', 'ultima_movimentacao_em')
    op.drop_column('candidato_vaga', 'resultado_etapa')
    op.drop_column('candidato_vaga', 'etapa_atual_nome')
    op.drop_column('candidato_vaga', 'etapa_atual_id')
