"""Remove FK constraint from candidatos.etapa_atual_id

Allows etapa_atual_id to reference either:
- etapas_fluxo_modelo.id (template-based stages)
- etapas_processo.id (legacy per-vaga stages)

Revision ID: remove_fk_candidatos_etapa
Revises: remove_fk_historico_etapas
Create Date: 2026-03-19

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'remove_fk_candidatos_etapa'
down_revision = 'remove_fk_historico_etapas'
branch_labels = None
depends_on = None


def upgrade():
    # Drop the foreign key constraint that restricted etapa_atual_id to etapas_processo
    op.drop_constraint(
        'candidatos_etapa_atual_id_fkey',
        'candidatos',
        type_='foreignkey'
    )


def downgrade():
    # Recreate the foreign key constraint (for rollback)
    op.create_foreign_key(
        'candidatos_etapa_atual_id_fkey',
        'candidatos',
        'etapas_processo',
        ['etapa_atual_id'],
        ['id']
    )
