"""Add draft workflow fields to candidates (doc.txt 6.2)

Revision ID: 20260316102030
Revises: 5d8daf921a0c
Create Date: 2026-03-16 10:20:30.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '20260316102030'
down_revision: Union[str, Sequence[str], None] = '5d8daf921a0c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add draft workflow fields for pre-submission candidate editing (doc.txt 6.2)."""
    
    # Add RASCUNHO status to enum
    op.execute("ALTER TYPE statuscandidatoenum ADD VALUE 'RASCUNHO'")
    
    # Add new columns for draft workflow
    op.add_column('candidatos', sa.Column('token_inscrição', sa.String(255), nullable=True))
    op.add_column('candidatos', sa.Column('data_envio', sa.DateTime(), nullable=True))
    
    # Add unique index on token
    op.create_index('ix_candidatos_token_inscrição', 'candidatos', ['token_inscrição'], unique=True)


def downgrade() -> None:
    """Remove draft workflow fields."""
    
    # Drop index
    op.drop_index('ix_candidatos_token_inscrição', table_name='candidatos')
    
    # Drop columns
    op.drop_column('candidatos', 'data_envio')
    op.drop_column('candidatos', 'token_inscrição')
    
    # Note: Cannot drop RASCUNHO from enum in PostgreSQL without recreating type
    # This migration is effectively one-way
