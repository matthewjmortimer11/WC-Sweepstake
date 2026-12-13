"""Remember when a requested song leaves the Spotify queue."""
from alembic import op
import sqlalchemy as sa

revision = "5ad09239e9e4"
down_revision = "c2894bd1bdce"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("party_songs", sa.Column("queue_departed_at", sa.DateTime(timezone=True)))


def downgrade():
    op.drop_column("party_songs", "queue_departed_at")
