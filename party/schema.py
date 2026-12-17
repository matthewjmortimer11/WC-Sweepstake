from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Key = Annotated[str, StringConstraints(pattern=r"^[a-z0-9][a-z0-9-]{0,47}$")]
Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
Alcohol = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Choice(Payload):
    id: Key
    label: Short
    available: bool = True
    stockIds: list[Key] = Field(default_factory=list, max_length=12)


class Group(Payload):
    id: Key
    label: Short
    required: bool = False
    choices: list[Choice] = Field(min_length=1, max_length=16)

    @model_validator(mode="after")
    def unique_choices(self):
        if len({item.id for item in self.choices}) != len(self.choices):
            raise ValueError("Choice IDs must be unique")
        return self


class Drink(Payload):
    id: Key
    name: Short
    category: Short
    description: Note = ""
    serve: Annotated[str, StringConstraints(strip_whitespace=True, max_length=24)] = ""
    available: bool = True
    groups: list[Group] = Field(default_factory=list, max_length=8)
    alcohols: list[Alcohol] = Field(default_factory=list, max_length=8)
    stockIds: list[Key] = Field(default_factory=list, max_length=12)

    @model_validator(mode="after")
    def unique_groups(self):
        if len({item.id for item in self.groups}) != len(self.groups):
            raise ValueError("Option group IDs must be unique")
        unique_alcohols: dict[str, str] = {}
        for alcohol in self.alcohols:
            unique_alcohols.setdefault(alcohol.casefold(), alcohol)
        self.alcohols = list(unique_alcohols.values())
        return self


class MenuUpdate(Payload):
    revision: int = Field(ge=1)
    drinks: list[Drink] = Field(max_length=150)

    @model_validator(mode="after")
    def unique_drinks(self):
        if len({item.id for item in self.drinks}) != len(self.drinks):
            raise ValueError("Drink IDs must be unique")
        return self


class StarterApply(Payload):
    revision: int = Field(ge=1)
    drinks: list[Key] = Field(default_factory=list, max_length=150)
    options: bool = True
    remove: list[Key] = Field(default_factory=list, max_length=20)


class IngredientCreate(Payload):
    label: Short


class StockUpdate(Payload):
    available: bool
    expected: bool


class BulkDrinkAvailability(Payload):
    """Flip drink availability for tonight’s bar. Omit ids to change every drink."""
    available: bool
    ids: list[Key] | None = Field(default=None, max_length=150)


class MenuSettings(Payload):
    mode: Literal["schedule", "always", "off"] = "schedule"
    everyMinutes: int = Field(default=30, ge=5, le=120, multiple_of=5)
    openForMinutes: float = Field(default=2.5, ge=0.5, le=10, multiple_of=0.5)

    @model_validator(mode="after")
    def validate_schedule(self):
        if self.openForMinutes >= self.everyMinutes:
            raise ValueError("The menu must close before the next scheduled opening")
        return self


class SnowSettings(Payload):
    enabled: bool = True
    style: Literal["gentle", "flurry", "bokeh", "crystal"] = "gentle"
    density: int = Field(default=100, ge=20, le=200, multiple_of=10)


class PhotoSettings(Payload):
    everyMinutes: int = Field(default=10, ge=1, le=30)
    hidden: list[Key] = Field(default_factory=list, max_length=50)


class ScreenWidgets(Payload):
    clock: bool = True
    title: bool = True
    countdown: bool = True
    captions: bool = True
    orders: bool = True


class LookSettings(Payload):
    """Interchangeable TV designs. Every older design stays available as an option."""
    rules: Literal["presentation", "spotlight", "card"] = "presentation"
    intro: Literal["crystal", "frost", "none"] = "crystal"
    transition: Literal["crystal", "iris", "slices", "blur", "crossfade"] = "crystal"


class SongSettings(Payload):
    """How many songs each guest can request, and how long before a used request comes back (0 means never)."""
    perGuest: int = Field(default=5, ge=1, le=20)
    resetMinutes: int = Field(default=30, ge=0, le=240, multiple_of=5)


class SnowRequest(Payload):
    label: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] = ""


class GuestSnowSettings(Payload):
    """Guests can set off a snow burst on the TV from their phones."""
    enabled: bool = True
    cooldown: int = Field(default=45, ge=15, le=600, multiple_of=5)


class DisplaySettings(Payload):
    menu: MenuSettings = Field(default_factory=MenuSettings)
    snow: SnowSettings = Field(default_factory=SnowSettings)
    photos: PhotoSettings = Field(default_factory=PhotoSettings)
    accent: str = Field(default="#e7c27d", pattern=r"^#[0-9a-fA-F]{6}$")
    showDrinksButton: bool = True
    showQr: bool = True
    quizLayout: Literal["feature", "centre"] = "centre"
    widgets: ScreenWidgets = Field(default_factory=ScreenWidgets)
    look: LookSettings = Field(default_factory=LookSettings)
    guestSnow: GuestSnowSettings = Field(default_factory=GuestSnowSettings)
    songs: SongSettings = Field(default_factory=SongSettings)
    spotifyDisplay: Literal["off", "current", "2", "3", "5"] = "5"
    tvOrderLimit: int = Field(default=1, ge=1, le=4)
    maxPerOrder: int = Field(default=3, ge=1, le=8)
    maxPerGuest: int = Field(default=1, ge=1, le=4)
    maxActiveOrders: int = Field(default=10, ge=1, le=60)


class SettingsUpdate(Payload):
    revision: int = Field(ge=1)
    settings: DisplaySettings


class OrderLine(Payload):
    drink: Key
    quantity: int = Field(ge=1, le=8)
    choices: dict[Key, Key] = Field(default_factory=dict, max_length=8)


class OrderDraft(Payload):
    menuVersion: int = Field(ge=1)
    label: Label
    note: Note = ""
    items: list[OrderLine] = Field(min_length=1, max_length=8)


class OrderRequest(OrderDraft):
    key: UUID


class OrderEdit(OrderDraft):
    revision: int = Field(ge=1)


class OrderAction(Payload):
    revision: int = Field(ge=1)
    action: Literal["accepted", "making", "ready", "served", "rejected", "cancelled", "needs_change"]
    reason: Note = ""


class Login(Payload):
    secret: str = Field(min_length=1, max_length=256)


class PairCode(Payload):
    code: str = Field(min_length=8, max_length=40)


class EventState(Payload):
    state: Literal["open", "paused", "closed"]


class LastOrdersChange(Payload):
    action: Literal["start", "extend", "cancel", "close"]
    expectedUntil: datetime | None = None


class NoticeDelivery(Payload):
    ids: list[int] = Field(max_length=100)
