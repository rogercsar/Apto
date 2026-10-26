"""Add email index to usuarios for login performance

Revision ID: 001_email_index
Revises:
Create Date: 2024-01-15

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '001_email_index'
down_revision = 'c13f9e0c4d12'
branch_labels = None
depends_on = None


def upgrade():
    # Add index to email column for faster login queries
    op.create_index('ix_usuario_email', 'usuarios', ['email'])


def downgrade():
    # Remove the index
    op.drop_index('ix_usuario_email', table_name='usuarios')
