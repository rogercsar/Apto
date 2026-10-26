"""Merge ATS draft workflow branch with tags branch

Revision ID: 20260319_merge_ats_tags_heads
Revises: 20260316102030, 20260318_add_tags_module
Create Date: 2026-03-19 09:00:00.000000
"""
from typing import Sequence, Union


# revision identifiers, used by Alembic.
revision: str = '20260319_merge_ats_tags_heads'
down_revision: Union[str, Sequence[str], None] = ('20260316102030', '20260318_add_tags_module')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass