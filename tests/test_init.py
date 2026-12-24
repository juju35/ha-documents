"""What is read, who may see it, and what the card may change."""

from __future__ import annotations

import json
import traceback

import pytest
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.setup import async_setup_component

from custom_components.documents import http
from custom_components.documents.api import PaperlessApi, PaperlessError
from custom_components.documents.diagnostics import async_get_config_entry_diagnostics

from .common import AMOUNT, BILL, CITY, DUE, HOUSE, INBOX, PAID, TAXES, TOKEN, account, day, setup


async def subscribe(client) -> tuple[int, dict]:
    """Subscribe; the subscription's id and the first message."""
    await client.send_json_auto_id({"type": "documents/subscribe"})
    answer = await client.receive_json()
    assert answer["success"]
    return answer["id"], (await client.receive_json())["event"]


async def call(client, kind: str, **more) -> dict:
    """Send a command, passing over the events in between."""
    await client.send_json_auto_id({"type": f"documents/{kind}", "account": "account", **more})
    while (answer := await client.receive_json())["type"] == "event":
        pass
    return answer


async def test_sensors_say_no_title(hass: HomeAssistant, paperless) -> None:
    await setup(hass, account(paperless.url))
    assert hass.states.get("sensor.alex_documents_to_sort").state == "2"
    assert hass.states.get("sensor.alex_documents").state == "1284"
    assert hass.states.get("sensor.alex_next_deadline").state == day(4)
    states = json.dumps([s.as_dict() for s in hass.states.async_all()], default=str)
    assert "Water" not in states and "tax" not in states.lower()


async def test_no_deadline_field_no_deadline_sensor(hass: HomeAssistant, paperless) -> None:
    await setup(hass, account(paperless.url, due_field=None))
    assert hass.states.get("sensor.alex_next_deadline") is None


async def test_a_field_deleted_since(hass: HomeAssistant, paperless) -> None:
    """Paperless-ngx would refuse a query on it: the deadlines are left out, the rest goes on."""
    paperless.fields = []
    coordinator = await setup(hass, account(paperless.url))
    assert coordinator.data.deadlines == []
    assert coordinator.data.to_sort == 2


async def test_a_past_deadline_needs_a_paid_field(hass: HomeAssistant, paperless) -> None:
    """Without one, nothing would take it away: it is left out once past."""
    paperless.documents[3]["custom_fields"][0]["value"] = day(-3)
    coordinator = await setup(hass, account(paperless.url))
    assert coordinator.data.deadlines[0]["title"] == "Property tax"
    other = await setup(hass, account(paperless.url, "other", paid_field=None))
    assert all(d["due"] >= day(0) for d in other.data.deadlines)
    assert other.data.deadlines


async def test_the_address_is_not_logged(hass: HomeAssistant, caplog: pytest.LogCaptureFixture, socket_enabled) -> None:
    entry = account("http://127.0.0.1:9")
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    assert "could not be reached" in entry.reason
    assert "127.0.0.1" not in entry.reason + caplog.text
    # Recent versions of Home Assistant log the whole trace.
    with pytest.raises(PaperlessError) as raised:
        await PaperlessApi(async_get_clientsession(hass), "http://127.0.0.1:9", TOKEN).async_statistics()
    assert "127.0.0.1" not in "".join(traceback.format_exception(raised.value))


async def test_down_then_back(hass: HomeAssistant, paperless) -> None:
    entry = account(paperless.url)
    paperless.status = 500
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_RETRY
    paperless.status = None
    await hass.config_entries.async_reload(entry.entry_id)
    assert entry.state is ConfigEntryState.LOADED
    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_the_card_gets_the_documents(hass: HomeAssistant, hass_ws_client, paperless) -> None:
    await setup(hass, account(paperless.url))
    _, event = await subscribe(await hass_ws_client(hass))
    (shown,) = event["accounts"]
    assert shown["has"] == {"due_field": True, "amount_field": True, "paid_field": True}
    assert (shown["total"], shown["to_sort"]) == (1284, 2)
    assert [d["title"] for d in shown["inbox"]] == ["Insurance", "Water bill"]
    bill = shown["inbox"][1]
    assert bill["from"] == "Water company"
    assert bill["kind"] == "Bill"
    assert bill["amount"] == {"value": 84.2, "currency": "EUR"}
    # The inbox tag is not shown as a tag; a colour that is none is dropped.
    assert bill["tags"] == [{"id": HOUSE, "name": "House", "color": "#33a02c"}]
    # Neither the one paid nor the one too far.
    assert [d["title"] for d in shown["deadlines"]] == ["Property tax", "Water bill"]
    assert shown["deadlines"][0]["tags"][0]["color"] is None
    assert shown["deadlines"][0]["amount"] == {"value": 612.0, "currency": "EUR"}
    assert "content" not in bill


async def test_only_the_users_chosen(
    hass: HomeAssistant, hass_ws_client, hass_read_only_access_token, paperless
) -> None:
    """Another user sees nothing, not even that the account exists."""
    entry = account(paperless.url)
    await setup(hass, entry)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    _, event = await subscribe(client)
    assert event == {"accounts": []}
    count = len(paperless.requests)
    for kind, more in (
        ("search", {"query": "bill"}),
        ("choices", {}),
        ("sort", {"document": 1}),
        ("paid", {"document": 3}),
        ("edit", {"document": 1, "title": "x"}),
    ):
        answer = await call(client, kind, **more)
        assert answer["error"]["code"] == "not_found", kind
    assert len(paperless.requests) == count
    user = next(u for u in await hass.auth.async_get_users() if not u.is_admin and not u.system_generated)
    hass.config_entries.async_update_entry(entry, options={**entry.options, "users": [user.id]})
    await hass.config_entries.async_reload(entry.entry_id)
    assert (await call(client, "choices"))["success"]


async def test_sorting_and_putting_back(hass: HomeAssistant, hass_ws_client, paperless) -> None:
    await setup(hass, account(paperless.url))
    client = await hass_ws_client(hass)
    answer = await call(client, "sort", document=1)
    assert answer["result"] == {"tags": [INBOX]}
    assert paperless.documents[1]["tags"] == [HOUSE]
    assert hass.states.get("sensor.alex_documents_to_sort").state == "1"
    # Only the inbox tags can be put back this way.
    await call(client, "sort", document=1, sorted=False, tags=[INBOX, TAXES])
    assert paperless.documents[1]["tags"] == [HOUSE, INBOX]
    assert (await call(client, "sort", document=99))["error"]["code"] == "not_found"


async def test_a_deadline_done_with(hass: HomeAssistant, hass_ws_client, paperless) -> None:
    entry = account(paperless.url)
    await setup(hass, entry)
    client = await hass_ws_client(hass)
    assert (await call(client, "paid", document=3))["success"]
    assert {"field": PAID, "value": True} in paperless.documents[3]["custom_fields"]
    assert hass.states.get("sensor.alex_next_deadline").state == day(19)
    await call(client, "paid", document=3, paid=False)
    assert hass.states.get("sensor.alex_next_deadline").state == day(4)
    hass.config_entries.async_update_entry(entry, options={**entry.options, "paid_field": None})
    await hass.config_entries.async_reload(entry.entry_id)
    assert (await call(client, "paid", document=3))["error"]["code"] == "paperless_error"


async def test_an_edit_leaves_the_rest(hass: HomeAssistant, hass_ws_client, paperless) -> None:
    """The inbox tag, the tags unknown to the card and the other custom fields stay."""
    paperless.documents[1]["tags"].append(77)
    paperless.documents[1]["custom_fields"].append({"field": 99, "value": "kept"})
    await setup(hass, account(paperless.url))
    client = await hass_ws_client(hass)
    answer = await call(
        client,
        "edit",
        document=1,
        title=" Water ",
        correspondent=CITY,
        document_type=None,
        tags=[TAXES],
        due=day(9),
        amount=90,
    )
    assert answer["success"]
    changed = paperless.documents[1]
    assert (changed["title"], changed["correspondent"], changed["document_type"]) == ("Water", CITY, None)
    assert changed["tags"] == [INBOX, 77, TAXES]
    assert {f["field"]: f["value"] for f in changed["custom_fields"]} == {DUE: day(9), AMOUNT: "EUR90.00", 99: "kept"}
    # Nothing changed: nothing written.
    count = sum(m == "PATCH" for m, _, _ in paperless.requests)
    await call(client, "edit", document=1, due=day(9), amount=90)
    assert sum(m == "PATCH" for m, _, _ in paperless.requests) == count
    for bad in ({"title": ""}, {"due": "soon"}, {"amount": "nan?"}, {"tags": ["x"]}):
        assert not (await call(client, "edit", document=1, **bad))["success"], bad


async def test_search(hass: HomeAssistant, hass_ws_client, paperless) -> None:
    await setup(hass, account(paperless.url))
    client = await hass_ws_client(hass)
    result = (await call(client, "search", query=" bill "))["result"]
    assert result["count"] == 2
    assert result["documents"][0]["excerpt"] == [["…the ", False], ["bill", True], [" & x…", False]]
    assert not (await call(client, "search", query="  "))["success"]
    paperless.status = 500
    assert (await call(client, "search", query="bill"))["error"]["code"] == "paperless_error"


async def test_choices(hass: HomeAssistant, hass_ws_client, paperless) -> None:
    await setup(hass, account(paperless.url))
    result = (await call(await hass_ws_client(hass), "choices"))["result"]
    assert [c["name"] for c in result["correspondents"]] == ["City", "Water company"]
    assert [t["id"] for t in result["tags"]] == [HOUSE, TAXES]
    assert result["types"] == [{"id": BILL, "name": "Bill"}]


async def test_files_need_a_signed_link_of_a_user_who_may_see_them(
    hass: HomeAssistant, hass_ws_client, hass_client, hass_client_no_auth, hass_read_only_access_token, paperless
) -> None:
    await setup(hass, account(paperless.url))
    _, event = await subscribe(await hass_ws_client(hass))
    document = event["accounts"][0]["inbox"][1]
    anyone = await hass_client_no_auth()
    path = document["thumb"].split("?")[0]
    assert (await anyone.get(path)).status == 401
    answer = await anyone.get(document["thumb"])
    assert answer.status == 200
    assert await answer.read() == b"picture"
    assert answer.headers["X-Content-Type-Options"] == "nosniff"
    # The link opens this picture alone.
    assert (await anyone.get(document["thumb"].replace("/thumb", "/preview"))).status == 401
    other = await hass_client(hass_read_only_access_token)
    assert (await other.get(path)).status == 404
    administrator = await hass_client()
    assert (await administrator.get(path.replace("/1/", "/99/"))).status == 404
    assert (await administrator.get(path.replace("thumb", "metadata"))).status == 404
    # A page is never passed on, and nothing endless.
    paperless.file_type = "text/html"
    assert (await administrator.get(path)).status == 415
    paperless.file_type = "image/webp"
    paperless.status = 500
    assert (await administrator.get(path)).status == 502


async def test_a_file_too_large_is_cut(
    hass: HomeAssistant, hass_client, paperless, monkeypatch: pytest.MonkeyPatch
) -> None:
    await setup(hass, account(paperless.url))
    monkeypatch.setitem(http.MAX_SIZE, "thumb", 100_000)
    paperless.file = b"x" * 300_000
    client = await hass_client()
    with pytest.raises(Exception):  # noqa: B017, PT011 - the connection is closed half-way
        await (await client.get("/api/documents/account/1/thumb")).read()


async def test_a_new_name_is_read_at_once(hass: HomeAssistant, paperless) -> None:
    coordinator = await setup(hass, account(paperless.url))
    paperless.tags.append({"id": 8, "name": "New", "color": None, "is_inbox_tag": False})
    paperless.documents[2]["tags"].append(8)
    await coordinator.async_refresh()
    assert coordinator.data.inbox[0]["tags"][0]["name"] == "New"


async def test_a_hidden_name_is_not_asked_for_each_time(hass: HomeAssistant, paperless) -> None:
    paperless.documents[2]["tags"].append(77)
    coordinator = await setup(hass, account(paperless.url))
    count = sum(path == "tags/" for _, path, _ in paperless.requests)
    await coordinator.async_refresh()
    assert sum(path == "tags/" for _, path, _ in paperless.requests) == count


async def test_diagnostics_name_nothing(hass: HomeAssistant, paperless) -> None:
    entry = account(paperless.url)
    await setup(hass, entry)
    text = json.dumps(await async_get_config_entry_diagnostics(hass, entry))
    for secret in (TOKEN, "127.0.0.1", "Water", "Property", "House", "alex", "Due date", "612"):
        assert secret not in text, secret


async def test_the_card_is_served(hass: HomeAssistant, hass_client) -> None:
    assert await async_setup_component(hass, "documents", {})
    await hass.async_block_till_done()
    (resource,) = hass.data["lovelace"].resources.async_items()
    assert resource["url"].startswith("/documents_static/documents-card.js?v=")
    assert (await (await hass_client()).get(resource["url"])).status == 200
