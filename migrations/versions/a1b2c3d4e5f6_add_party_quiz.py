"""Persist one live Christmas quiz and per-question answers."""
from alembic import op
import sqlalchemy as sa

revision = "a1b2c3d4e5f6"
down_revision = "7b2e9a41c0d3"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("party_events", sa.Column("quiz", sa.JSON()))
    op.create_table(
        "party_quiz_answers",
        sa.Column("event_id", sa.String(48), sa.ForeignKey("party_events.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("quiz_id", sa.String(36), primary_key=True),
        sa.Column("question_id", sa.String(48), primary_key=True),
        sa.Column("voter", sa.String(64), primary_key=True),
        sa.Column("choice", sa.String(8), nullable=False),
        sa.Column("name", sa.String(30), nullable=False),
        sa.Column("answered", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade():
    op.drop_table("party_quiz_answers")
    op.drop_column("party_events", "quiz")
