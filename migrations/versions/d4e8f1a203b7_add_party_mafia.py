"""Store the Mafia / Werewolf game for a party."""
from alembic import op
import sqlalchemy as sa

revision = "d4e8f1a203b7"
down_revision = "b8c4e2a91f07"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "party_mafia",
        sa.Column("event_id", sa.String(length=48), nullable=False),
        sa.Column("game", sa.JSON(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["event_id"], ["party_events.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("event_id"),
    )


def downgrade():
    op.drop_table("party_mafia")