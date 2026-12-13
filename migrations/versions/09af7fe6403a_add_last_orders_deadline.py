"""Persist the guest ordering cutoff."""
from alembic import op
import sqlalchemy as sa

revision = "09af7fe6403a"
down_revision = "88ef72d361ae"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("party_events", sa.Column("last_orders_until", sa.DateTime(timezone=True)))


def downgrade():
    op.drop_column("party_events", "last_orders_until")
