"""Persist host-controlled TV rules and timers."""
from alembic import op
import sqlalchemy as sa

revision = "0da8ae64f3c0"
down_revision = "5ad09239e9e4"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("party_events", sa.Column("screen", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("party_events", "screen")
