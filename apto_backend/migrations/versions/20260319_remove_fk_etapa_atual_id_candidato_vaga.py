"""Remove FK constraint from candidato_vaga.etapa_atual_id

Allows etapa_atual_id to reference either:
- etapas_fluxo_modelo.id (template-based stages)
- etapas_processo.id (legacy per-vaga stages)

Revision ID: remove_fk_candidato_etapa
Revises: 20260319_merge_ats_tags_heads
Create Date: 2026-03-19

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'remove_fk_candidato_etapa'
down_revision = '20260319_merge_ats_tags_heads'
branch_labels = None
depends_on = None


def upgrade():
    # Drop the foreign key constraint that restricted etapa_atual_id to etapas_processo
    op.drop_constraint(
        'fk_candidato_vaga_etapa_atual_id',
        'candidato_vaga',
        type_='foreignkey'
    )


def downgrade():
    # Recreate the foreign key constraint (for rollback)
    op.create_foreign_key(
        'fk_candidato_vaga_etapa_atual_id',
        'candidato_vaga',
        'etapas_processo',
        ['etapa_atual_id'],
        ['id']
    )
