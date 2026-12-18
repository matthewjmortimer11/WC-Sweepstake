from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Index, Integer, LargeBinary, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class PartyEvent(Base):
    __tablename__ = "party_events"

    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    public_id: Mapped[str] = mapped_column(String(48), unique=True)
    name: Mapped[str] = mapped_column(String(90))
    state: Mapped[str] = mapped_column(String(12), default="paused")
    menu: Mapped[list[dict[str, Any]]] = mapped_column(JSON)
    menu_version: Mapped[int] = mapped_column(Integer, default=1)
    recipe_revision: Mapped[int | None] = mapped_column(Integer)
    ingredients: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    settings: Mapped[dict[str, Any]] = mapped_column(JSON)
    settings_version: Mapped[int] = mapped_column(Integer, default=1)
    open_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_orders_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    next_order: Mapped[int] = mapped_column(Integer, default=1)
    screen: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    game_poll: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    quiz: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    quiz_used: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    messages_enabled: Mapped[bool] = mapped_column(Boolean, default=True)


class PartySession(Base):
    __tablename__ = "party_sessions"

    digest: Mapped[str] = mapped_column(String(64), primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), index=True)
    role: Mapped[str] = mapped_column(String(12))
    expires: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    last_seen: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    profile_id: Mapped[str | None] = mapped_column(ForeignKey("party_profiles.id", ondelete="CASCADE"))
    google_challenge: Mapped[str | None] = mapped_column(String(64))
    google_expires: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ballot_key: Mapped[str | None] = mapped_column(String(64))

    @property
    def guest_key(self) -> str:
        return self.profile_id or self.digest

    @property
    def vote_key(self) -> str:
        return self.ballot_key or self.digest


class PartyGameVote(Base):
    __tablename__ = "party_game_votes"

    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), primary_key=True)
    poll_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    voter: Mapped[str] = mapped_column(String(64), primary_key=True)
    game: Mapped[str] = mapped_column(String(48))


class PartyQuizAnswer(Base):
    __tablename__ = "party_quiz_answers"

    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), primary_key=True)
    quiz_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    question_id: Mapped[str] = mapped_column(String(48), primary_key=True)
    voter: Mapped[str] = mapped_column(String(64), primary_key=True)
    choice: Mapped[str] = mapped_column(String(8))
    name: Mapped[str] = mapped_column(String(30))
    answered: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PartyPairing(Base):
    __tablename__ = "party_pairings"

    digest: Mapped[str] = mapped_column(String(64), primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), index=True)
    expires: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class PartyOrder(Base):
    __tablename__ = "party_orders"
    __table_args__ = (
        UniqueConstraint("event_id", "number", name="uq_party_order_number"),
        UniqueConstraint("event_id", "guest", "idempotency_key", name="uq_party_order_intent"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), index=True)
    guest: Mapped[str] = mapped_column(String(72))
    number: Mapped[int] = mapped_column(Integer)
    idempotency_key: Mapped[str] = mapped_column(String(36))
    payload_hash: Mapped[str] = mapped_column(String(64))
    label: Mapped[str] = mapped_column(String(30))
    note: Mapped[str] = mapped_column(String(200))
    items: Mapped[list[dict[str, Any]]] = mapped_column(JSON)
    snapshots: Mapped[list[dict[str, Any]]] = mapped_column(JSON)
    state: Mapped[str] = mapped_column(String(20), default="new")
    revision: Mapped[int] = mapped_column(Integer, default=1)
    reason: Mapped[str] = mapped_column(String(200), default="")
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PartyOrderAction(Base):
    __tablename__ = "party_order_actions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    order_id: Mapped[str] = mapped_column(ForeignKey("party_orders.id", ondelete="CASCADE"), index=True)
    actor: Mapped[str] = mapped_column(String(12))
    state: Mapped[str] = mapped_column(String(20))
    reason: Mapped[str] = mapped_column(String(200), default="")
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PartyNotice(Base):
    __tablename__ = "party_notices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), index=True)
    order_id: Mapped[str] = mapped_column(ForeignKey("party_orders.id", ondelete="CASCADE"), index=True)
    order_number: Mapped[int] = mapped_column(Integer)
    kind: Mapped[str] = mapped_column(String(12))
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    acknowledged: Mapped[bool] = mapped_column(Boolean, default=False)
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class PartyMusic(Base):
    __tablename__ = "party_music"

    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), primary_key=True)
    accepting: Mapped[bool] = mapped_column(Boolean, default=False)
    credentials: Mapped[str | None] = mapped_column(Text)


class PartySong(Base):
    __tablename__ = "party_songs"
    __table_args__ = (UniqueConstraint("event_id", "guest", "key", name="uq_party_song_intent"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), index=True)
    guest: Mapped[str] = mapped_column(String(64))
    key: Mapped[str] = mapped_column(String(36))
    label: Mapped[str] = mapped_column(String(30))
    title: Mapped[str] = mapped_column(String(160))
    track_id: Mapped[str | None] = mapped_column(String(22))
    state: Mapped[str] = mapped_column(String(16), default="pending")
    queue_departed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PartyProfile(Base):
    __tablename__ = "party_profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    google_sub: Mapped[str] = mapped_column(String(255), unique=True)
    name: Mapped[str] = mapped_column(String(30))
    avatar: Mapped[str] = mapped_column(String(16), default="initial")
    photo: Mapped[bytes | None] = mapped_column(LargeBinary)
    photo_version: Mapped[int] = mapped_column(Integer, default=0)


class PartyMember(Base):
    __tablename__ = "party_members"

    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), primary_key=True)
    profile_id: Mapped[str] = mapped_column(ForeignKey("party_profiles.id", ondelete="CASCADE"), primary_key=True)
    accepts_messages: Mapped[bool] = mapped_column(Boolean, default=False)


class PartyMessage(Base):
    __tablename__ = "party_messages"
    __table_args__ = (
        UniqueConstraint("event_id", "sender", "key", name="uq_party_message_intent"),
        Index("ix_party_message_recipient", "event_id", "recipient", "id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"))
    sender: Mapped[str] = mapped_column(ForeignKey("party_profiles.id", ondelete="CASCADE"))
    recipient: Mapped[str] = mapped_column(ForeignKey("party_profiles.id", ondelete="CASCADE"))
    key: Mapped[str] = mapped_column(String(36))
    body: Mapped[str] = mapped_column(String(500))
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    read: Mapped[bool] = mapped_column(Boolean, default=False)


class PartyCoup(Base):
    """The Naughty or Nice table: one game of Coup per party, hidden cards included."""

    __tablename__ = "party_coup"

    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), primary_key=True)
    game: Mapped[dict[str, Any]] = mapped_column(JSON)
    version: Mapped[int] = mapped_column(Integer, default=1)


class PartyMafia(Base):
    """One Mafia / Werewolf game per party — roles stay server-side until revealed to each phone."""

    __tablename__ = "party_mafia"

    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), primary_key=True)
    game: Mapped[dict[str, Any]] = mapped_column(JSON)
    version: Mapped[int] = mapped_column(Integer, default=1)


class PartyBottle(Base):
    """Something a guest brought to the party: a pack of beer, a bottle of wine or a spirit."""

    __tablename__ = "party_bottles"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), index=True)
    guest: Mapped[str] = mapped_column(String(72))
    name: Mapped[str] = mapped_column(String(30))
    kind: Mapped[str] = mapped_column(String(12))
    brand: Mapped[str] = mapped_column(String(40))
    type: Mapped[str] = mapped_column(String(48), default="")
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    ingredient_id: Mapped[str] = mapped_column(String(48))
    finished: Mapped[bool] = mapped_column(Boolean, default=False)
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PartyMoment(Base):
    """A short line for the TV: someone brought something, it opened up a drink, someone said thanks."""

    __tablename__ = "party_moments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(12))
    title: Mapped[str] = mapped_column(String(120))
    detail: Mapped[str] = mapped_column(String(160), default="")
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PartyThanks(Base):
    """A thank you from a guest who ordered a drink to the guest whose bottle made it."""

    __tablename__ = "party_thanks"
    __table_args__ = (UniqueConstraint("order_id", "sender", "recipient", name="uq_party_thanks_once"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), index=True)
    order_id: Mapped[str] = mapped_column(ForeignKey("party_orders.id", ondelete="CASCADE"))
    sender: Mapped[str] = mapped_column(String(72))
    sender_name: Mapped[str] = mapped_column(String(30))
    recipient: Mapped[str] = mapped_column(String(72), index=True)
    recipient_name: Mapped[str] = mapped_column(String(30))
    drink: Mapped[str] = mapped_column(String(80))
    message: Mapped[str] = mapped_column(String(80))
    seen: Mapped[bool] = mapped_column(Boolean, default=False)
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
