"""Reads Paperless-ngx: the documents to sort, those with a deadline, and the names they use."""

from __future__ import annotations

import asyncio
import json
import logging
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any

from homeassistant.auth.models import User
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_TOKEN, CONF_URL, CONF_VERIFY_SSL
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from .analysis import Names, document, names_of
from .api import PaperlessApi, PaperlessAuthError, PaperlessError
from .const import (
    CONF_AMOUNT,
    CONF_DUE,
    CONF_PAID,
    CONF_USERS,
    DOMAIN,
    DUE_AHEAD,
    DUE_PAST,
    INBOX_SIZE,
    NAMES_INTERVAL,
    SEARCH_SIZE,
    UPDATE_INTERVAL,
)

_LOGGER = logging.getLogger(__name__)

type DocumentsConfigEntry = ConfigEntry[DocumentsCoordinator]


@dataclass
class DocumentsData:
    """What the sensors and the card show."""

    total: int = 0
    to_sort: int = 0
    inbox: list[dict[str, Any]] = field(default_factory=list)
    deadlines: list[dict[str, Any]] = field(default_factory=list)
    # When the last document came in.
    last_added: str | None = None

    @property
    def next_deadline(self) -> date | None:
        """The first deadline to come, or the oldest one missed."""
        return dt_util.parse_date(self.deadlines[0]["due"]) if self.deadlines else None


class DocumentsCoordinator(DataUpdateCoordinator[DocumentsData]):
    """An account of Paperless-ngx."""

    config_entry: DocumentsConfigEntry

    def __init__(self, hass: HomeAssistant, entry: DocumentsConfigEntry) -> None:
        super().__init__(hass, _LOGGER, config_entry=entry, name=DOMAIN, update_interval=UPDATE_INTERVAL)
        session = async_get_clientsession(hass, verify_ssl=entry.data.get(CONF_VERIFY_SSL, True))
        self.api = PaperlessApi(session, entry.data[CONF_URL], entry.data[CONF_TOKEN])
        self.settings: dict[str, Any] = dict(entry.options)
        self.names = Names()
        self._names_read: datetime | None = None
        # Names still unknown after reading them again: the token's user may not see them.
        self._hidden: set[tuple[str, int]] = set()

    def open_to(self, user: User | None) -> bool:
        """Whether a user may see and sort the documents: the administrators, and the users chosen in the options."""
        return user is not None and (user.is_admin or user.id in self.settings.get(CONF_USERS, ()))

    async def _async_read_names(self) -> None:
        self.names = names_of(
            *await asyncio.gather(
                *(self.api.async_all(kind) for kind in ("tags", "correspondents", "document_types", "custom_fields"))
            )
        )
        self._names_read = dt_util.utcnow()

    def _unknown(self, raws: list[dict[str, Any]]) -> set[tuple[str, int]]:
        return set().union(*(self.names.unknown(raw) for raw in raws))

    async def _async_documents(self, raws: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Documents as the card shows them; a name created since is read first."""
        if self._unknown(raws) - self._hidden:
            await self._async_read_names()
            self._hidden |= self._unknown(raws)
        return [document(raw, self.names, self.settings) for raw in raws]

    async def _async_inbox(self) -> tuple[int, list[dict[str, Any]]]:
        if not self.names.inbox:
            return 0, []
        answer = await self.api.async_documents({"is_in_inbox": "true", "ordering": "-added", "page_size": INBOX_SIZE})
        return int(answer.get("count") or 0), answer.get("results") or []

    async def _async_deadlines(self) -> list[dict[str, Any]]:
        due, paid = self.settings.get(CONF_DUE), self.settings.get(CONF_PAID)
        # A field deleted in Paperless-ngx since would make it refuse the whole request.
        if due not in self.names.fields:
            return []
        today = dt_util.now().date()
        # Nothing would ever take a past deadline away without a field that says it is done with.
        past = DUE_PAST if paid in self.names.fields else timedelta(0)
        query: list[Any] = [
            [due, "gte", (today - past).isoformat()],
            [due, "lte", (today + DUE_AHEAD).isoformat()],
        ]
        if paid in self.names.fields:
            query.append(["OR", [[paid, "exists", False], [paid, "isnull", True], [paid, "exact", False]]])
        answer = await self.api.async_documents({"custom_field_query": json.dumps(["AND", query]), "page_size": 100})
        return answer.get("results") or []

    async def _async_update_data(self) -> DocumentsData:
        try:
            if self._names_read is None or dt_util.utcnow() - self._names_read >= NAMES_INTERVAL:
                await self._async_read_names()
            statistics, (to_sort, inbox), deadlines, latest = await asyncio.gather(
                self.api.async_statistics(),
                self._async_inbox(),
                self._async_deadlines(),
                self.api.async_documents({"ordering": "-added", "page_size": 1}),
            )
            last = latest.get("results") or []
            shown = await self._async_documents([*inbox, *deadlines])
        except PaperlessAuthError as err:
            raise ConfigEntryAuthFailed(str(err)) from err
        except PaperlessError as err:
            raise UpdateFailed(str(err)) from err
        return DocumentsData(
            total=int(statistics.get("documents_total") or latest.get("count") or 0),
            to_sort=to_sort,
            inbox=shown[: len(inbox)],
            deadlines=sorted((d for d in shown[len(inbox) :] if d["due"]), key=lambda d: (d["due"], d["id"])),
            last_added=last[0].get("added") if last else None,
        )

    async def async_search(self, text: str) -> dict[str, Any]:
        """The documents that contain a text."""
        answer = await self.api.async_documents({"query": text, "page_size": SEARCH_SIZE})
        return {
            "count": int(answer.get("count") or 0),
            "documents": await self._async_documents(answer.get("results") or []),
        }

    async def async_sort(self, document_id: int, sorted_out: bool, tags: list[int] | None = None) -> list[int]:
        """Take a document out of the inbox, or put it back with the inbox tags it had; returns the tags moved."""
        if sorted_out:
            raw = await self.api.async_document(document_id)
            moved = sorted(self.names.inbox & set(raw.get("tags") or ()))
        else:
            # Only an inbox tag may be put back this way.
            moved = sorted(self.names.inbox & set(tags or ()))
        if moved:
            await self.api.async_bulk_edit(
                document_id,
                "modify_tags",
                {"add_tags": [] if sorted_out else moved, "remove_tags": moved if sorted_out else []},
            )
        await self.async_refresh()
        return moved

    async def async_paid(self, document_id: int, paid: bool) -> None:
        """Tick, or untick, the field that says a deadline is done with."""
        await self.api.async_bulk_edit(
            document_id,
            "modify_custom_fields",
            {"add_custom_fields": {str(self.settings[CONF_PAID]): paid}, "remove_custom_fields": []},
        )
        await self.async_refresh()

    async def async_edit(self, document_id: int, changes: dict[str, Any]) -> None:
        """Change a document's title, correspondent, type, tags, deadline or amount; the rest is left as it is."""
        raw = await self.api.async_document(document_id)
        patch = {key: changes[key] for key in ("title", "correspondent", "document_type") if key in changes}
        if "tags" in changes:
            # The card shows neither the inbox tags nor those it may not see: they stay.
            kept = [t for t in raw.get("tags") or () if t in self.names.inbox or t not in self.names.tags]
            patch["tags"] = [*kept, *(t for t in changes["tags"] if t in self.names.tags and t not in kept)]
        fields = {f["field"]: f["value"] for f in raw.get("custom_fields") or ()}
        before = dict(fields)
        if "due" in changes and self.settings.get(CONF_DUE):
            fields[self.settings[CONF_DUE]] = changes["due"]
        if "amount" in changes and self.settings.get(CONF_AMOUNT):
            fields[self.settings[CONF_AMOUNT]] = self._monetary(changes["amount"], before)
        if fields != before:
            patch["custom_fields"] = [{"field": key, "value": value} for key, value in fields.items()]
        if patch:
            await self.api.async_update(document_id, patch)
        await self.async_refresh()

    def _monetary(self, amount: float | None, before: dict[int, Any]) -> str | None:
        """An amount as Paperless-ngx writes it, in the currency it had, else the field's, else Home Assistant's."""
        if amount is None:
            return None
        field_id = self.settings[CONF_AMOUNT]
        old = str(before.get(field_id) or "")[:3]
        currency = old if old.isalpha() else self.names.fields.get(field_id, {}).get("currency")
        return f"{currency or self.hass.config.currency}{amount:.2f}"
