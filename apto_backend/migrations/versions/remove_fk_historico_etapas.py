"""Remove FK constraints from historico_movimentacoes for etapa IDs

Allows etapa_origem_id and etapa_destino_id to reference either:
- etapas_fluxo_modelo.id (template-based stages)
- etapas_processo.id (legacy per-vaga stages)

Revision ID: remove_fk_historico_etapas
Revises: remove_fk_candidato_etapa
Create Date: 2026-03-19

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'remove_fk_historico_etapas'
down_revision = 'remove_fk_candidato_etapa'
branch_labels = None
depends_on = None


def upgrade():
    # Drop the foreign key constraints for etapa IDs in historico_movimentacoes
    op.drop_constraint(
        'fk_historico_movimentacoes_etapa_origem_id',
        'historico_movimentacoes',
        type_='foreignkey'
    )
    op.drop_constraint(
        'fk_historico_movimentacoes_etapa_destino_id',
        'historico_movimentacoes',
        type_='foreignkey'
    )


def downgrade():
    # Recreate the foreign key constraints (for rollback)
    op.create_foreign_key(
        'fk_historico_movimentacoes_etapa_origem_id',
        'historico_movimentacoes',
        'etapas_processo',
        ['etapa_origem_id'],
        ['id']
    )
    op.create_foreign_key(
        'fk_historico_movimentacoes_etapa_destino_id',
        'historico_movimentacoes',
        'etapas_processo',
        ['etapa_destino_id'],
        ['id']
    )
