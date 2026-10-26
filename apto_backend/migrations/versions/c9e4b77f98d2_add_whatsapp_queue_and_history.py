"""add whatsapp_queue_and_history

Revision ID: c9e4b77f98d2
Revises: fca4183beb03
Create Date: 2026-05-17 02:12:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'c9e4b77f98d2'
down_revision: Union[str, Sequence[str], None] = 'fca4183beb03'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Create whatsapp_message_queue table
    op.create_table(
        'whatsapp_message_queue',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('instance_name', sa.String(length=255), nullable=False),
        sa.Column('empresa_id', sa.Integer(), nullable=False),
        sa.Column('destination', sa.String(length=30), nullable=False),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('candidato_id', sa.Integer(), nullable=True),
        sa.Column('status', sa.String(length=50), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['candidato_id'], ['candidatos.id']),
        sa.ForeignKeyConstraint(['empresa_id'], ['empresa.id']),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_whatsapp_message_queue_candidato_id'), 'whatsapp_message_queue', ['candidato_id'], unique=False)
    op.create_index(op.f('ix_whatsapp_message_queue_empresa_id'), 'whatsapp_message_queue', ['empresa_id'], unique=False)
    op.create_index(op.f('ix_whatsapp_message_queue_instance_name'), 'whatsapp_message_queue', ['instance_name'], unique=False)

    # 2. Create whatsapp_message_history table
    op.create_table(
        'whatsapp_message_history',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('instance_name', sa.String(length=255), nullable=False),
        sa.Column('empresa_id', sa.Integer(), nullable=False),
        sa.Column('destination', sa.String(length=30), nullable=False),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('sent_at', sa.DateTime(), nullable=False),
        sa.Column('instance_number', sa.String(length=255), nullable=True),
        sa.Column('error', sa.Text(), nullable=True),
        sa.Column('candidato_id', sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(['candidato_id'], ['candidatos.id']),
        sa.ForeignKeyConstraint(['empresa_id'], ['empresa.id']),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_whatsapp_message_history_candidato_id'), 'whatsapp_message_history', ['candidato_id'], unique=False)
    op.create_index(op.f('ix_whatsapp_message_history_empresa_id'), 'whatsapp_message_history', ['empresa_id'], unique=False)
    op.create_index(op.f('ix_whatsapp_message_history_instance_name'), 'whatsapp_message_history', ['instance_name'], unique=False)


def downgrade() -> None:
    # 1. Drop whatsapp_message_history table and indexes
    op.drop_index(op.f('ix_whatsapp_message_history_instance_name'), table_name='whatsapp_message_history')
    op.drop_index(op.f('ix_whatsapp_message_history_empresa_id'), table_name='whatsapp_message_history')
    op.drop_index(op.f('ix_whatsapp_message_history_candidato_id'), table_name='whatsapp_message_history')
    op.drop_table('whatsapp_message_history')

    # 2. Drop whatsapp_message_queue table and indexes
    op.drop_index(op.f('ix_whatsapp_message_queue_instance_name'), table_name='whatsapp_message_queue')
    op.drop_index(op.f('ix_whatsapp_message_queue_empresa_id'), table_name='whatsapp_message_queue')
    op.drop_index(op.f('ix_whatsapp_message_queue_candidato_id'), table_name='whatsapp_message_queue')
    op.drop_table('whatsapp_message_queue')
