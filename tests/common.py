"""A small Paperless-ngx, served over HTTP, shared by the tests."""

from __future__ import annotations

import json
from datetime import timedelta
from typing import Any

from aiohttp import web
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.documents.const import DOMAIN

TOKEN = "good-token"
INBOX, HOUSE, TAXES = 1, 2, 3
WATER, CITY = 10, 11
BILL = 20
DUE, AMOUNT, PAID = 30, 31, 32


def day(days: int) -> str:
    return (dt_util.now().date() + timedelta(days=days)).isoformat()


def raw(document_id: int, title: str, tags: list[int], **more: Any) -> dict[str, Any]:
    """A document as the API gives it."""
    fields = {DUE: more.pop("due", None), AMOUNT: more.pop("amount", None), PAID: more.pop("paid", None)}
    return {
        "id": document_id,
        "title": title,
        "correspondent": more.pop("correspondent", None),
        "document_type": more.pop("document_type", None),
        "tags": tags,
        "created": day(-2),
        "added": f"2026-06-{10 + document_id:02d}T08:00:00+02:00",
        "page_count": 2,
        "content": "the text",
        "custom_fields": [{"field": k, "value": v} for k, v in fields.items() if v is not None],
        **more,
    }


class Paperless:
    """What the server holds, and what it was asked."""

    def __init__(self) -> None:
        self.documents = {
            d["id"]: d
            for d in (
                raw(
                    1,
                    "Water bill",
                    [INBOX, HOUSE],
                    correspondent=WATER,
                    document_type=BILL,
                    due=day(19),
                    amount="EUR84.20",
                ),
                raw(2, "Insurance", [INBOX]),
                raw(3, "Property tax", [TAXES], correspondent=CITY, due=day(4), amount="612.00"),
                raw(4, "Old bill", [HOUSE], due=day(2), paid=True),
                raw(5, "Far away", [HOUSE], due=day(200)),
            )
        }
        self.tags = [
            {"id": INBOX, "name": "Inbox", "color": "#a6cee3", "is_inbox_tag": True},
            {"id": HOUSE, "name": "House", "color": "#33a02c", "is_inbox_tag": False},
            {"id": TAXES, "name": "Taxes", "color": "red;x", "is_inbox_tag": False},
        ]
        self.fields = [
            {"id": DUE, "name": "Due date", "data_type": "date", "extra_data": {}},
            {"id": AMOUNT, "name": "Amount", "data_type": "monetary", "extra_data": {"default_currency": "EUR"}},
            {"id": PAID, "name": "Paid", "data_type": "boolean", "extra_data": {}},
        ]
        self.requests: list[tuple[str, str, Any]] = []
        # A status answered instead of anything else.
        self.status: int | None = None
        self.file_type = "image/webp"
        self.file = b"picture"

    def app(self) -> web.Application:
        app = web.Application()
        app.router.add_route("*", "/{path:.*}", self.handle)
        return app

    def _find(self, query: Any) -> list[dict[str, Any]]:
        found = list(self.documents.values())
        if query.get("is_in_inbox") == "true":
            found = [d for d in found if INBOX in d["tags"]]
        if "custom_field_query" in query:
            _, conditions = json.loads(query["custom_field_query"])
            (_, _, low), (_, _, high), *paid = conditions
            values = {d["id"]: {f["field"]: f["value"] for f in d["custom_fields"]} for d in found}
            found = [d for d in found if low <= (values[d["id"]].get(DUE) or "") <= high]
            if paid:
                found = [d for d in found if not values[d["id"]].get(PAID)]
        if "query" in query:
            found = [
                {
                    **d,
                    "__search_hit__": {
                        "score": 1,
                        "rank": 0,
                        "highlights": '…the <span class="match">bill</span> &amp; <b>x</b>…',
                    },
                }
                for d in found
                if query["query"].lower() in d["title"].lower()
            ]
        return sorted(found, key=lambda d: d["added"], reverse=True)

    async def handle(self, request: web.Request) -> web.Response:
        path = request.match_info["path"].removeprefix("api/")
        body = await request.json() if request.can_read_body else None
        self.requests.append((request.method, path, body if body is not None else dict(request.query)))
        if self.status:
            return web.Response(status=self.status)
        if request.headers.get("Authorization") != f"Token {TOKEN}":
            return web.Response(status=401)
        assert request.headers["Accept"] == "application/json; version=9"
        lists = {
            "tags/": self.tags,
            "custom_fields/": self.fields,
            "correspondents/": [{"id": WATER, "name": "Water company"}, {"id": CITY, "name": "City"}],
            "document_types/": [{"id": BILL, "name": "Bill"}],
        }
        if path in lists:
            return web.json_response({"count": len(lists[path]), "next": None, "results": lists[path]})
        if path == "statistics/":
            return web.json_response({"documents_total": 1284, "documents_inbox": 2})
        if path == "ui_settings/":
            return web.json_response({"user": {"username": "alex"}})
        if path == "documents/":
            found = self._find(request.query)
            return web.json_response({"count": len(found), "results": found[: int(request.query["page_size"])]})
        if path == "documents/bulk_edit/":
            for document_id in body["documents"]:
                document, p = self.documents[document_id], body["parameters"]
                if body["method"] == "modify_tags":
                    kept = [t for t in document["tags"] if t not in p["remove_tags"]]
                    document["tags"] = [*kept, *p["add_tags"]]
                else:
                    added = {int(k): v for k, v in p["add_custom_fields"].items()}
                    kept = [f for f in document["custom_fields"] if f["field"] not in added]
                    document["custom_fields"] = [*kept, *({"field": k, "value": v} for k, v in added.items())]
            return web.json_response({"result": "OK"})
        parts = path.strip("/").split("/")
        if parts[0] != "documents" or (document := self.documents.get(int(parts[1]))) is None:
            return web.Response(status=404)
        if len(parts) == 3:
            return web.Response(body=self.file, content_type=self.file_type)
        if request.method == "PATCH":
            document.update(body)
        return web.json_response(document)


def account(url: str, entry_id: str = "account", **options: Any) -> MockConfigEntry:
    """An account's entry."""
    settings = {"due_field": DUE, "amount_field": AMOUNT, "paid_field": PAID, "users": [], **options}
    return MockConfigEntry(
        domain=DOMAIN,
        title="alex",
        entry_id=entry_id,
        data={"url": url, "token": TOKEN, "verify_ssl": True},
        options=settings,
    )


async def setup(hass: HomeAssistant, entry: MockConfigEntry) -> Any:
    """Add the entry and load it; returns its coordinator."""
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry.runtime_data
