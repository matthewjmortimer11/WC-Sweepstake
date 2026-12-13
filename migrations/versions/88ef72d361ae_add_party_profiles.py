"""Add separate Christmas guest profiles and event-scoped messages."""
from alembic import op
import sqlalchemy as sa

revision = "88ef72d361ae"
down_revision = "0da8ae64f3c0"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "party_profiles",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("google_sub", sa.String(255), unique=True, nullable=False),
        sa.Column("name", sa.String(30), nullable=False),
        sa.Column("avatar", sa.String(16), nullable=False),
        sa.Column("photo", sa.LargeBinary()),
        sa.Column("photo_version", sa.Integer(), nullable=False),
    )
    with op.batch_alter_table("party_sessions") as batch:
        batch.add_column(sa.Column("profile_id", sa.String(36)))
        batch.create_foreign_key("fk_party_sessions_profile", "party_profiles", ["profile_id"], ["id"], ondelete="CASCADE")
        batch.add_column(sa.Column("google_challenge", sa.String(64)))
        batch.add_column(sa.Column("google_expires", sa.DateTime(timezone=True)))
    op.add_column("party_events", sa.Column("messages_enabled", sa.Boolean(), nullable=False, server_default=sa.true()))
    op.create_table(
        "party_members",
        sa.Column("event_id", sa.String(48), sa.ForeignKey("party_events.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("profile_id", sa.String(36), sa.ForeignKey("party_profiles.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("accepts_messages", sa.Boolean(), nullable=False),
    )
    op.create_table(
        "party_messages",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("event_id", sa.String(48), sa.ForeignKey("party_events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sender", sa.String(36), sa.ForeignKey("party_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("recipient", sa.String(36), sa.ForeignKey("party_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("key", sa.String(36), nullable=False),
        sa.Column("body", sa.String(500), nullable=False),
        sa.Column("created", sa.DateTime(timezone=True), nullable=False),
        sa.Column("read", sa.Boolean(), nullable=False),
        sa.UniqueConstraint("event_id", "sender", "key", name="uq_party_message_intent"),
    )
    op.create_index("ix_party_message_recipient", "party_messages", ["event_id", "recipient", "id"])


def downgrade():
    op.drop_table("party_messages")
    op.drop_table("party_members")
    op.drop_column("party_events", "messages_enabled")
    with op.batch_alter_table("party_sessions") as batch:
        batch.drop_constraint("fk_party_sessions_profile", type_="foreignkey")
        batch.drop_column("profile_id")
        batch.drop_column("google_challenge")
        batch.drop_column("google_expires")
    op.drop_table("party_profiles")
