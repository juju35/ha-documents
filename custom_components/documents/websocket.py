"""The card's data and actions. Each command checks that the user may see the account's documents."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from datetime import datetime
from functools import wraps
from typing import Any

import voluptuous as vol
from homeassistant.auth.models import User
from homeassistant.components import websocket_api
from homeassistant.components.http.auth import async_sign_path
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.util import dt as dt_util

from .api import PaperlessError, PaperlessNotFound
from .const import CONF_AMOUNT, CONF_DUE, CONF_PAID, DOMAIN, LINK_LIFE, LINK_RENEW
from .coordinator import DocumentsConfigEntry, DocumentsCoordinator

# Sent when an account is loaded, unloaded or read again.
SIGNAL_CHANGED = f"{DOMAIN}_changed"

type Handler = Callable[[DocumentsCoordinator, websocket_api.ActiveConnection, dict[str, Any]], Awaitable[Any]]


@callback
def async_register(hass: HomeAssistant) -> None:
    """Register the commands."""
    for command in (ws_subscribe, ws_search, ws_choices, ws_sort, ws_paid, ws_edit):
        websocket_api.async_register_command(hass, command)


@callback
def loaded_entry(hass: HomeAssistant, entry_id: str, user: User | None) -> DocumentsConfigEntry | None:
    """The account, when it is loaded and the user may see it."""
    entry = hass.config_entries.async_get_entry(entry_id)
    if entry is None or entry.domain != DOMAIN or entry.state is not ConfigEntryState.LOADED:
        return None
    return entry if entry.runtime_data.open_to(user) else None


@callback
def _signed(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, entry_id: str, documents: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """The documents with links to their picture and their file that this user's browser can open."""

    def link(document_id: int, kind: str) -> str:
        path = f"/api/{DOMAIN}/{entry_id}/{document_id}/{kind}"
        return async_sign_path(hass, path, LINK_LIFE, refresh_token_id=connection.refresh_token_id)

    return [{**d, "thumb": link(d["id"], "thumb"), "file": link(d["id"], "preview")} for d in documents]


@callback
def _snapshot(entry: DocumentsConfigEntry) -> dict[str, Any]:
    coordinator = entry.runtime_data
    data = coordinator.data
    fields = coordinator.names.fields
    return {
        "id": entry.entry_id,
        "title": entry.title,
        "url": coordinator.api.url,
        "online": coordinator.last_update_success,
        "total": data.total,
        "to_sort": data.to_sort,
        "last_added": data.last_added,
        "has": {key: coordinator.settings.get(key) in fields for key in (CONF_DUE, CONF_AMOUNT, CONF_PAID)},
        "inbox": data.inbox,
        "deadlines": data.deadlines,
    }


@websocket_api.websocket_command({vol.Required("type"): "documents/subscribe"})
@callback
def ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Send the accounts now, then again each time they change, and before their links expire."""
    last: list[dict[str, Any]] | None = None
    sent: datetime | None = None

    @callback
    def send() -> None:
        nonlocal last, sent
        entries = [loaded_entry(hass, e.entry_id, connection.user) for e in hass.config_entries.async_entries(DOMAIN)]
        current = [_snapshot(e) for e in sorted(filter(None, entries), key=lambda e: e.title.casefold())]
        now = dt_util.utcnow()
        if current == last and sent is not None and now - sent < LINK_RENEW:
            return
        last, sent = current, now
        accounts = [
            {**a, **{key: _signed(hass, connection, a["id"], a[key]) for key in ("inbox", "deadlines")}}
            for a in current
        ]
        connection.send_message(websocket_api.event_message(msg["id"], {"accounts": accounts}))

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(hass, SIGNAL_CHANGED, send)
    connection.send_result(msg["id"])
    send()


def _command(schema: dict[Any, Any]) -> Callable[[Handler], Any]:
    """A command on one account: finds it, checks the user, and tells what Paperless-ngx refuses."""

    def decorate(handler: Handler) -> Any:
        @websocket_api.async_response
        @wraps(handler)
        async def run(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
            entry = loaded_entry(hass, msg["account"], connection.user)
            if entry is None:
                # The same answer whether it does not exist or is not for this user.
                connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "No such account")
                return
            try:
                result = await handler(entry.runtime_data, connection, msg)
            except PaperlessNotFound:
                connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "No such document")
            except PaperlessError as err:
                connection.send_error(msg["id"], "paperless_error", str(err))
            else:
                connection.send_result(msg["id"], result)

        return websocket_api.websocket_command({vol.Required("account"): str, **schema})(run)

    return decorate


@_command(
    {vol.Required("type"): "documents/search", vol.Required("query"): vol.All(str, vol.Strip, vol.Length(1, 200))}
)
async def ws_search(
    coordinator: DocumentsCoordinator, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Search the title and the text of the documents."""
    found = await coordinator.async_search(msg["query"])
    entry_id = coordinator.config_entry.entry_id
    return {**found, "documents": _signed(coordinator.hass, connection, entry_id, found["documents"])}


@_command({vol.Required("type"): "documents/choices"})
async def ws_choices(
    coordinator: DocumentsCoordinator, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """The names a document can be given, for the form."""
    names = coordinator.names

    def listed(items: dict[int, str]) -> list[dict[str, Any]]:
        return [{"id": i, "name": n} for i, n in sorted(items.items(), key=lambda item: item[1].casefold())]

    return {
        "correspondents": listed(names.correspondents),
        "types": listed(names.types),
        "tags": [
            {"id": i, "name": t["name"], "color": t["color"]}
            for i, t in sorted(names.tags.items(), key=lambda item: item[1]["name"].casefold())
            if not t["inbox"]
        ],
    }


@_command(
    {
        vol.Required("type"): "documents/sort",
        vol.Required("document"): cv.positive_int,
        vol.Optional("sorted", default=True): bool,
        vol.Optional("tags"): [cv.positive_int],
    }
)
async def ws_sort(
    coordinator: DocumentsCoordinator, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> dict[str, Any]:
    """Take a document out of the inbox, or put it back."""
    return {"tags": await coordinator.async_sort(msg["document"], msg["sorted"], msg.get("tags"))}


@_command(
    {
        vol.Required("type"): "documents/paid",
        vol.Required("document"): cv.positive_int,
        vol.Optional("paid", default=True): bool,
    }
)
async def ws_paid(
    coordinator: DocumentsCoordinator, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Say that a deadline is done with, or not."""
    if coordinator.settings.get(CONF_PAID) not in coordinator.names.fields:
        raise PaperlessError("no field says whether a document is paid")
    await coordinator.async_paid(msg["document"], msg["paid"])


@_command(
    {
        vol.Required("type"): "documents/edit",
        vol.Required("document"): cv.positive_int,
        vol.Optional("title"): vol.All(str, vol.Strip, vol.Length(1, 128)),
        vol.Optional("correspondent"): vol.Any(None, cv.positive_int),
        vol.Optional("document_type"): vol.Any(None, cv.positive_int),
        vol.Optional("tags"): [cv.positive_int],
        vol.Optional("due"): vol.Any(None, vol.All(cv.date, lambda value: value.isoformat())),
        vol.Optional("amount"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(-1e9, 1e9))),
    }
)
async def ws_edit(
    coordinator: DocumentsCoordinator, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Correct a document."""
    await coordinator.async_edit(msg["document"], msg)
