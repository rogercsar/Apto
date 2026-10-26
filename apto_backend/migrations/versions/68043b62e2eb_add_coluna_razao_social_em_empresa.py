"""add coluna razao_social em empresa

Revision ID: 68043b62e2eb
Revises: 154c4c3bc57e
Create Date: 2026-03-12 17:09:16.746740

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '68043b62e2eb'
down_revision: Union[str, Sequence[str], None] = '154c4c3bc57e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    conn = op.get_bind()

    # Garante enum antes de criar a coluna tipo.
    conn.execute(sa.text("""
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipoempresaenum') THEN
                CREATE TYPE tipoempresaenum AS ENUM ('MATRIZ', 'FILIAL');
            END IF;
        END $$;
    """))

    # Migração resiliente para bases parcialmente atualizadas.
    op.execute("ALTER TABLE empresa ADD COLUMN IF NOT EXISTS razao_social VARCHAR(255)")
    op.execute("ALTER TABLE empresa ADD COLUMN IF NOT EXISTS nome_fantasia VARCHAR(255)")
    op.execute("ALTER TABLE empresa ADD COLUMN IF NOT EXISTS tipo tipoempresaenum")
    op.execute("ALTER TABLE empresa ADD COLUMN IF NOT EXISTS empresa_mae_id INTEGER")
    op.execute("ALTER TABLE empresa ADD COLUMN IF NOT EXISTS bairro VARCHAR(100)")
    op.execute("ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cargo_responsavel VARCHAR(100)")
    op.execute("ALTER TABLE empresa ADD COLUMN IF NOT EXISTS descricao TEXT")
    op.execute("ALTER TABLE empresa ADD COLUMN IF NOT EXISTS logo_url VARCHAR(255)")
    op.execute("ALTER TABLE empresa ADD COLUMN IF NOT EXISTS carreiras_url VARCHAR(255)")
    op.execute("ALTER TABLE empresa ADD COLUMN IF NOT EXISTS carreiras_descricao TEXT")
    op.execute("ALTER TABLE empresa ADD COLUMN IF NOT EXISTS carreiras_banner_url VARCHAR(255)")

    op.execute("CREATE INDEX IF NOT EXISTS ix_empresa_razao_social ON empresa (razao_social)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_empresa_nome_fantasia ON empresa (nome_fantasia)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_empresa_bairro ON empresa (bairro)")


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("DROP INDEX IF EXISTS ix_empresa_bairro")
    op.execute("DROP INDEX IF EXISTS ix_empresa_nome_fantasia")
    op.execute("DROP INDEX IF EXISTS ix_empresa_razao_social")

    op.execute("ALTER TABLE empresa DROP COLUMN IF EXISTS carreiras_banner_url")
    op.execute("ALTER TABLE empresa DROP COLUMN IF EXISTS carreiras_descricao")
    op.execute("ALTER TABLE empresa DROP COLUMN IF EXISTS carreiras_url")
    op.execute("ALTER TABLE empresa DROP COLUMN IF EXISTS logo_url")
    op.execute("ALTER TABLE empresa DROP COLUMN IF EXISTS descricao")
    op.execute("ALTER TABLE empresa DROP COLUMN IF EXISTS cargo_responsavel")
    op.execute("ALTER TABLE empresa DROP COLUMN IF EXISTS bairro")
    op.execute("ALTER TABLE empresa DROP COLUMN IF EXISTS empresa_mae_id")
    op.execute("ALTER TABLE empresa DROP COLUMN IF EXISTS tipo")
    op.execute("ALTER TABLE empresa DROP COLUMN IF EXISTS nome_fantasia")
    op.execute("ALTER TABLE empresa DROP COLUMN IF EXISTS razao_social")
