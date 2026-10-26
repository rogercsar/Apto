"""Add candidato_vaga association table for N:N relationship

Revision ID: 20260316101030
Revises: 5d8daf921a0c
Create Date: 2026-03-16 10:10:30.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

# revision identifiers, used by Alembic.
revision: str = '20260316101030'
down_revision: Union[str, Sequence[str], None] = '5d8daf921a0c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create candidato_vaga association table and migrate existing data."""
    
    # Create candidato_vaga table with explicit type to avoid enum recreation
    op.execute("""
        CREATE TABLE candidato_vaga (
            id SERIAL PRIMARY KEY,
            candidato_id INTEGER NOT NULL REFERENCES candidatos(id),
            vaga_id INTEGER NOT NULL REFERENCES vagas(id),
            status statuscandidatoenum NOT NULL DEFAULT 'INSCRITO',
            data_inscricao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            data_atualizacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT uq_candidato_vaga UNIQUE (candidato_id, vaga_id)
        )
    """)
    
    # Create indexes
    op.create_index('ix_candidato_vaga_candidato_id', 'candidato_vaga', ['candidato_id'], unique=False)
    op.create_index('ix_candidato_vaga_vaga_id', 'candidato_vaga', ['vaga_id'], unique=False)
    op.create_index('ix_candidato_vaga_data_inscricao', 'candidato_vaga', ['data_inscricao'], unique=False)
    
    # Backfill existing data: copy vaga_id relationships from candidatos table
    # This preserves all existing candidatures
    op.execute("""
        INSERT INTO candidato_vaga (candidato_id, vaga_id, status, data_inscricao, data_atualizacao)
        SELECT id, vaga_id, status, data_inscricao, data_atualizacao 
        FROM candidatos 
        WHERE vaga_id IS NOT NULL
        ON CONFLICT (candidato_id, vaga_id) DO UPDATE SET
            status = EXCLUDED.status,
            data_atualizacao = EXCLUDED.data_atualizacao
    """)


def downgrade() -> None:
    """Drop candidato_vaga table and restore vaga_id direct relationship."""
    
    # Drop indexes
    op.drop_index('ix_candidato_vaga_data_inscricao', table_name='candidato_vaga')
    op.drop_index('ix_candidato_vaga_vaga_id', table_name='candidato_vaga')
    op.drop_index('ix_candidato_vaga_candidato_id', table_name='candidato_vaga')
    
    # Drop table using raw SQL
    op.execute('DROP TABLE candidato_vaga CASCADE')
