"""Add Christmas song requests and Spotify connection.

Revision ID: c2894bd1bdce
Revises: b5a3652627f4
"""
from alembic import op
import sqlalchemy as sa

revision = "c2894bd1bdce"
down_revision = "b5a3652627f4"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "party_music",
        sa.Column("event_id", sa.String(48), sa.ForeignKey("party_events.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("accepting", sa.Boolean(), nullable=False),
        sa.Column("credentials", sa.Text()),
    )
    op.create_table(
        "party_songs",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("event_id", sa.String(48), sa.ForeignKey("party_events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("guest", sa.String(64), nullable=False),
        sa.Column("key", sa.String(36), nullable=False),
        sa.Column("label", sa.String(30), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("track_id", sa.String(22)),
        sa.Column("state", sa.String(16), nullable=False),
        sa.Column("updated", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("event_id", "guest", "key", name="uq_party_song_intent"),
    )
    op.create_index("ix_party_songs_event_id", "party_songs", ["event_id"])


def downgrade():
    op.drop_table("party_songs")
    op.drop_table("party_music")
