"""Adding, changing and repairing an account."""

import pytest
from homeassistant.config_entries import SOURCE_USER
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

from custom_components.documents.config_flow import _clean_url
from custom_components.documents.const import DOMAIN

from .common import AMOUNT, DUE, PAID, TOKEN, account, setup


def form(url: str, token: str = TOKEN) -> dict:
    return {"url": url, "token": token, "verify_ssl": True}


@pytest.mark.parametrize(
    ("typed", "url"),
    [
        (" https://p.example.com/ ", "https://p.example.com"),
        ("http://nas:8000/dashboard", "http://nas:8000"),
        ("https://example.com/paperless/api/", "https://example.com/paperless"),
        ("https://p.example.com/documents?page=2#x", "https://p.example.com"),
        ("p.example.com", None),
        ("ftp://p.example.com", None),
        ("https://me:secret@p.example.com", None),
        ("http://[bad", None),
    ],
)
def test_the_address_is_cleaned(typed: str, url: str | None) -> None:
    assert _clean_url(typed) == url


async def test_an_account_is_added(hass: HomeAssistant, paperless) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], form(f"{paperless.url}/dashboard"))
    assert result["step_id"] == "fields"
    # The likely fields are chosen already.
    defaults = {str(k): k.default() for k in result["data_schema"].schema}
    assert defaults == {"due_field": str(DUE), "amount_field": str(AMOUNT), "paid_field": str(PAID), "users": []}
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"due_field": str(DUE), "amount_field": "none", "paid_field": str(PAID)}
    )
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["title"] == "alex"
    assert result["data"] == form(paperless.url)
    assert result["options"] == {"due_field": DUE, "amount_field": None, "paid_field": PAID, "users": []}

    again = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER}, data=form(paperless.url))
    assert again["reason"] == "already_configured"


@pytest.mark.parametrize(
    ("status", "errors"),
    [
        (401, {"token": "invalid_auth"}),
        (403, {"token": "forbidden"}),
        (404, {"url": "not_paperless"}),
        (406, {"base": "too_old"}),
        (302, {"base": "cannot_connect"}),
        (500, {"base": "cannot_connect"}),
    ],
)
async def test_what_is_wrong_is_told(hass: HomeAssistant, paperless, status: int, errors: dict) -> None:
    paperless.status = status
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}, data=form(paperless.url)
    )
    assert result["errors"] == errors
    result = await hass.config_entries.flow.async_configure(result["flow_id"], form("nothing"))
    assert result["errors"] == {"url": "invalid_url"}


async def test_another_token(hass: HomeAssistant, paperless) -> None:
    entry = account(paperless.url)
    entry.add_to_hass(hass)
    hass.config_entries.async_update_entry(entry, data=form(paperless.url, "old"))
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    (flow,) = hass.config_entries.flow.async_progress()
    assert flow["step_id"] == "reauth_confirm"
    result = await hass.config_entries.flow.async_configure(flow["flow_id"], {"token": "bad"})
    assert result["errors"] == {"token": "invalid_auth"}
    result = await hass.config_entries.flow.async_configure(flow["flow_id"], {"token": TOKEN})
    await hass.async_block_till_done()
    assert result["reason"] == "reauth_successful"
    assert entry.data["token"] == TOKEN
    assert hass.states.get("sensor.alex_documents_to_sort").state == "2"


async def test_reconfigure_never_shows_the_token(hass: HomeAssistant, paperless) -> None:
    entry = account(paperless.url)
    await setup(hass, entry)
    result = await entry.start_reconfigure_flow(hass)
    suggested = {str(k): (k.description or {}).get("suggested_value") for k in result["data_schema"].schema}
    assert suggested["url"] == paperless.url
    assert not suggested["token"]
    result = await hass.config_entries.flow.async_configure(result["flow_id"], form(paperless.url + "/"))
    await hass.async_block_till_done()
    assert result["reason"] == "reconfigure_successful"


async def test_options(hass: HomeAssistant, paperless) -> None:
    entry = account(paperless.url, users=["gone"])
    await setup(hass, entry)
    result = await hass.config_entries.options.async_init(entry.entry_id)
    defaults = {str(k): k.default() for k in result["data_schema"].schema}
    assert defaults["users"] == ["gone"]
    assert defaults["due_field"] == str(DUE)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"due_field": "none", "amount_field": "none", "paid_field": "none", "users": []}
    )
    await hass.async_block_till_done()
    assert entry.options == {"due_field": None, "amount_field": None, "paid_field": None, "users": []}
    paperless.status = 500
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["reason"] == "cannot_connect"
