"""app_meta table, for one-time setup markers such as the sample quizzes

Revision ID: c3a1f2d4e5b6
Revises: 486eaae05fd9
Create Date: 2026-12-15 10:00:00.000000
"""
from alembic import op
import sqlalchemy as sa


revision = 'c3a1f2d4e5b6'
down_revision = '486eaae05fd9'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('app_meta',
    sa.Column('key', sa.String(length=100), nullable=False),
    sa.Column('value', sa.String(length=500), nullable=False),
    sa.PrimaryKeyConstraint('key')
    )


def downgrade() -> None:
    op.drop_table('app_meta')
