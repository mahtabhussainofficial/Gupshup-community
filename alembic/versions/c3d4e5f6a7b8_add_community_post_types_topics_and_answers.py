"""add community post types, topics, accepted answers and list indexes

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-12-14
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "c3d4e5f6a7b8"
down_revision: Union[str, Sequence[str], None] = "b2c3d4e5f6a7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "posts",
        sa.Column("kind", sa.String(length=20), server_default="discussion", nullable=False),
    )
    op.add_column(
        "posts",
        sa.Column("topic", sa.String(length=30), server_default="general", nullable=False),
    )
    op.add_column("posts", sa.Column("project_url", sa.String(length=500), nullable=True))
    op.create_check_constraint(
        "ck_posts_kind", "posts", "kind IN ('discussion', 'question', 'project')"
    )
    op.create_check_constraint(
        "ck_posts_topic", "posts", "topic IN ('general', 'web-dev', 'ai-ml', 'data', 'career')"
    )

    op.drop_index("ix_posts_owner_id", table_name="posts")
    op.create_index("ix_posts_created_at_id", "posts", ["created_at", "id"])
    op.create_index("ix_posts_kind_created_at_id", "posts", ["kind", "created_at", "id"])
    op.create_index("ix_posts_topic_created_at_id", "posts", ["topic", "created_at", "id"])
    op.create_index("ix_posts_owner_created_at_id", "posts", ["owner_id", "created_at", "id"])

    op.add_column(
        "comments",
        sa.Column("accepted", sa.Boolean(), server_default=sa.text("false"), nullable=False),
    )
    op.drop_index("ix_comments_post_id", table_name="comments")
    op.create_index(
        "ix_comments_post_created_at_id", "comments", ["post_id", "created_at", "id"]
    )
    op.create_index(
        "uq_comments_one_accepted_per_post",
        "comments",
        ["post_id"],
        unique=True,
        postgresql_where=sa.text("accepted IS TRUE"),
    )


def downgrade() -> None:
    op.drop_index("uq_comments_one_accepted_per_post", table_name="comments")
    op.drop_index("ix_comments_post_created_at_id", table_name="comments")
    op.create_index("ix_comments_post_id", "comments", ["post_id"], unique=False)
    op.drop_column("comments", "accepted")

    op.drop_index("ix_posts_owner_created_at_id", table_name="posts")
    op.drop_index("ix_posts_topic_created_at_id", table_name="posts")
    op.drop_index("ix_posts_kind_created_at_id", table_name="posts")
    op.drop_index("ix_posts_created_at_id", table_name="posts")
    op.create_index("ix_posts_owner_id", "posts", ["owner_id"], unique=False)
    op.drop_constraint("ck_posts_topic", "posts", type_="check")
    op.drop_constraint("ck_posts_kind", "posts", type_="check")
    op.drop_column("posts", "project_url")
    op.drop_column("posts", "topic")
    op.drop_column("posts", "kind")
