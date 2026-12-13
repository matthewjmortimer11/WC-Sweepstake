"""Store one current game poll and anonymous ballots per event."""
from alembic import op
import sqlalchemy as sa

revision = "35c1f4a792ed"
down_revision = "c9cb3daa01ba"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("party_events", sa.Column("game_poll", sa.JSON()))
    op.add_column("party_sessions", sa.Column("ballot_key", sa.String(64)))
    op.create_table(
        "party_game_votes",
        sa.Column("event_id", sa.String(48), sa.ForeignKey("party_events.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("poll_id", sa.String(36), primary_key=True),
        sa.Column("voter", sa.String(64), primary_key=True),
        sa.Column("game", sa.String(48), nullable=False),
    )


def downgrade():
    op.drop_table("party_game_votes")
    op.drop_column("party_sessions", "ballot_key")
    op.drop_column("party_events", "game_poll")
