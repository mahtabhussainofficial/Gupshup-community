from sqlalchemy import Column, Integer, String, Boolean, CheckConstraint, ForeignKey, Index, func
from sqlalchemy.sql.expression import text
from sqlalchemy.sql.sqltypes import TIMESTAMP
from sqlalchemy.orm import relationship
from .database import Base


class Users(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, nullable=False, autoincrement=True)
    email = Column(String, nullable=False, unique=True)
    username = Column(String(30), nullable=False)
    password = Column(String, nullable=False)
    bio = Column(String(300), nullable=True)
    # Only the generated file name is stored, never a path or the user's own file name.
    image_file = Column(String, nullable=True)
    created_at = Column(TIMESTAMP(timezone=True), nullable=False, server_default=text('now()'))

    posts = relationship("Post", back_populates="owner", passive_deletes=True)

    # Usernames are unique ignoring case: "Ali" and "ali" cannot both exist.
    __table_args__ = (Index("uq_users_username_lower", func.lower(username), unique=True),)


class Post(Base):
    __tablename__ = "posts"

    id = Column(Integer, primary_key=True, nullable=False, autoincrement=True)
    title = Column(String, nullable=False)
    content = Column(String, nullable=False)
    kind = Column(String(20), nullable=False, server_default="discussion")
    topic = Column(String(30), nullable=False, server_default="general")
    project_url = Column(String(500), nullable=True)
    published = Column(Boolean, server_default='TRUE', nullable=False)
    created_at = Column(TIMESTAMP(timezone=True), nullable=False, server_default=text('now()'))
    owner_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    owner = relationship("Users", back_populates="posts")
    comments = relationship("Comment", back_populates="post", passive_deletes=True)

    __table_args__ = (
        CheckConstraint("kind IN ('discussion', 'question', 'project')", name="ck_posts_kind"),
        CheckConstraint("topic IN ('general', 'web-dev', 'ai-ml', 'data', 'career')", name="ck_posts_topic"),
        Index("ix_posts_created_at_id", "created_at", "id"),
        Index("ix_posts_kind_created_at_id", "kind", "created_at", "id"),
        Index("ix_posts_topic_created_at_id", "topic", "created_at", "id"),
        Index("ix_posts_owner_created_at_id", "owner_id", "created_at", "id"),
    )


class Votes(Base):
    __tablename__ = "votes"
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    post_id = Column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), primary_key=True, index=True)


class Comment(Base):
    __tablename__ = "comments"

    id = Column(Integer, primary_key=True, nullable=False, autoincrement=True)
    content = Column(String, nullable=False)
    post_id = Column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    accepted = Column(Boolean, nullable=False, server_default=text("false"))
    created_at = Column(TIMESTAMP(timezone=True), nullable=False, server_default=text('now()'))

    post = relationship("Post", back_populates="comments")
    author = relationship("Users")

    __table_args__ = (
        Index("ix_comments_post_created_at_id", "post_id", "created_at", "id"),
        Index(
            "uq_comments_one_accepted_per_post", "post_id", unique=True,
            postgresql_where=text("accepted IS TRUE"),
        ),
    )


class PasswordResetToken(Base):
    """One row per reset request. We store only a hash of the token, so a database
    leak does not give an attacker working reset links."""
    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, nullable=False, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String(64), nullable=False, unique=True)
    expires_at = Column(TIMESTAMP(timezone=True), nullable=False)
    created_at = Column(TIMESTAMP(timezone=True), nullable=False, server_default=text('now()'))
