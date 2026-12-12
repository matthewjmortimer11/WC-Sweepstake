import argparse
import asyncio
import secrets
from pathlib import Path

from db import AsyncSessionLocal
from party.models import PartyEvent
from party.schema import DisplaySettings, MenuUpdate


async def create(event_id: str, name: str, *, if_missing: bool = False) -> None:
    if not event_id or len(event_id) > 48 or any(c not in "abcdefghijklmnopqrstuvwxyz0123456789-" for c in event_id):
        raise SystemExit("Use a short event ID containing lowercase letters, digits or dashes.")
    menu = MenuUpdate.model_validate_json(Path(__file__).with_name("menu.json").read_text())
    async with AsyncSessionLocal.begin() as session:
        if await session.get(PartyEvent, event_id):
            if if_missing:
                return
            raise SystemExit("This event already exists. Edit it in the host controls.")
        session.add(PartyEvent(
            id=event_id, name=name, public_id=secrets.token_urlsafe(18),
            menu=[drink.model_dump() for drink in menu.drinks],
            settings=DisplaySettings().model_dump(),
        ))
    print(f"Event created in paused mode. Host controls: /christmas/host/{event_id}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Create a Wheesht Christmas party event")
    parser.add_argument("--event", default="christmas")
    parser.add_argument("--name", default="Christmas in Edinburgh")
    parser.add_argument("--if-missing", action="store_true", help="Keep an existing event and menu intact")
    args = parser.parse_args()
    asyncio.run(create(args.event, args.name, if_missing=args.if_missing))
