"""Bring a bottle: what guests brought, TV moments and thank yous."""
from alembic import op
import sqlalchemy as sa

revision = "7b2e9a41c0d3"
down_revision = "4c1f0d2b7a9e"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "party_bottles",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("event_id", sa.String(length=48), nullable=False),
        sa.Column("guest", sa.String(length=72), nullable=False),
        sa.Column("name", sa.String(length=30), nullable=False),
        sa.Column("kind", sa.String(length=12), nullable=False),
        sa.Column("brand", sa.String(length=40), nullable=False),
        sa.Column("type", sa.String(length=48), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("ingredient_id", sa.String(length=48), nullable=False),
        sa.Column("finished", sa.Boolean(), nullable=False),
        sa.Column("created", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["event_id"], ["party_events.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_party_bottles_event_id", "party_bottles", ["event_id"])
    op.create_table(
        "party_moments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("event_id", sa.String(length=48), nullable=False),
        sa.Column("kind", sa.String(length=12), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("detail", sa.String(length=160), nullable=False),
        sa.Column("created", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["event_id"], ["party_events.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_party_moments_event_id", "party_moments", ["event_id"])
    op.create_table(
        "party_thanks",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("event_id", sa.String(length=48), nullable=False),
        sa.Column("order_id", sa.String(length=36), nullable=False),
        sa.Column("sender", sa.String(length=72), nullable=False),
        sa.Column("sender_name", sa.String(length=30), nullable=False),
        sa.Column("recipient", sa.String(length=72), nullable=False),
        sa.Column("recipient_name", sa.String(length=30), nullable=False),
        sa.Column("drink", sa.String(length=80), nullable=False),
        sa.Column("message", sa.String(length=80), nullable=False),
        sa.Column("seen", sa.Boolean(), nullable=False),
        sa.Column("created", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["event_id"], ["party_events.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["order_id"], ["party_orders.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("order_id", "sender", "recipient", name="uq_party_thanks_once"),
    )
    op.create_index("ix_party_thanks_event_id", "party_thanks", ["event_id"])
    op.create_index("ix_party_thanks_recipient", "party_thanks", ["recipient"])


def downgrade():
    op.drop_table("party_thanks")
    op.drop_table("party_moments")
    op.drop_table("party_bottles")
