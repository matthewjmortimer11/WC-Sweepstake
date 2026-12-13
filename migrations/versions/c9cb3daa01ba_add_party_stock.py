"""Keep recipe revisions separate from immediately published stock changes."""
from alembic import op
import sqlalchemy as sa

revision = "c9cb3daa01ba"
down_revision = "09af7fe6403a"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("party_events", sa.Column("ingredients", sa.JSON()))
    op.add_column("party_events", sa.Column("recipe_revision", sa.Integer()))


def downgrade():
    op.drop_column("party_events", "recipe_revision")
    op.drop_column("party_events", "ingredients")
