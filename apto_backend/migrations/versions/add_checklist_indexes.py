"""Add indexes to improve checklist queries performance

Revision ID: add_checklist_indexes
Revises: 
Create Date: 2025-11-14 12:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'add_checklist_indexes'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    # Index na tabela checklists_diarios para melhorar filtros por empresa e meta
    op.create_index('ix_checklists_diarios_empresa_meta', 'checklists_diarios', ['empresa_id', 'meta_id'])
    
    # Index na tabela checklists_diarios para filtros por data
    op.create_index('ix_checklists_diarios_data', 'checklists_diarios', ['data'])
    
    # Index na tabela checklist_respostas para melhorar joins
    op.create_index('ix_checklist_respostas_checklist', 'checklist_respostas', ['checklist_id'])
    
    # Index na tabela perguntas para melhorar lookups
    op.create_index('ix_perguntas_formulario', 'perguntas', ['formulario_id'])


def downgrade():
    op.drop_index('ix_perguntas_formulario', table_name='perguntas')
    op.drop_index('ix_checklist_respostas_checklist', table_name='checklist_respostas')
    op.drop_index('ix_checklists_diarios_data', table_name='checklists_diarios')
    op.drop_index('ix_checklists_diarios_empresa_meta', table_name='checklists_diarios')
