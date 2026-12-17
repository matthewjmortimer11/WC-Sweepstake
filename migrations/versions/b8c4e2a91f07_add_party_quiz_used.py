"""Track which Christmas quiz questions have already been played."""
from alembic import op
import sqlalchemy as sa

revision = "b8c4e2a91f07"
down_revision = "a1b2c3d4e5f6"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("party_events", sa.Column("quiz_used", sa.JSON()))


def downgrade():
    op.drop_column("party_events", "quiz_used")
