"""Add score_match column to candidato_vaga

Revision ID: add_score_match_cv
Revises: remove_fk_candidatos_etapa
Create Date: 2026-03-19

"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "add_score_match_cv"
down_revision = "remove_fk_candidatos_etapa"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "candidato_vaga",
        sa.Column("score_match", sa.Float(), nullable=True),
    )
    op.create_index(
        "ix_candidato_vaga_score_match",
        "candidato_vaga",
        ["score_match"],
        unique=False,
    )
    op.execute("UPDATE candidato_vaga SET score_match = 0 WHERE score_match IS NULL")


def downgrade():
    op.drop_index("ix_candidato_vaga_score_match", table_name="candidato_vaga")
    op.drop_column("candidato_vaga", "score_match")
