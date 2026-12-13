from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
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
    settings: Mapped[dict[str, Any]] = mapped_column(JSON)
    settings_version: Mapped[int] = mapped_column(Integer, default=1)
    open_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    next_order: Mapped[int] = mapped_column(Integer, default=1)
    screen: Mapped[dict[str, Any] | None] = mapped_column(JSON)


class PartySession(Base):
    __tablename__ = "party_sessions"

    digest: Mapped[str] = mapped_column(String(64), primary_key=True)
    event_id: Mapped[str] = mapped_column(ForeignKey("party_events.id", ondelete="CASCADE"), index=True)
    role: Mapped[str] = mapped_column(String(12))
    expires: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    last_seen: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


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
