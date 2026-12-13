"""Store the Naughty or Nice (Coup) table for a party."""
from alembic import op
import sqlalchemy as sa

revision = "4c1f0d2b7a9e"
down_revision = "35c1f4a792ed"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "party_coup",
        sa.Column("event_id", sa.String(length=48), nullable=False),
        sa.Column("game", sa.JSON(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["event_id"], ["party_events.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("event_id"),
    )


def downgrade():
    op.drop_table("party_coup")
