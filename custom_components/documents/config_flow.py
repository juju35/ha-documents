"""Config flow: the address and the token of Paperless-ngx, then its custom fields and who may see the documents."""

from __future__ import annotations

import logging
from collections.abc import Mapping
from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow, OptionsFlowWithReload
from homeassistant.const import CONF_TOKEN, CONF_URL, CONF_VERIFY_SSL
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import (
    BooleanSelector,
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
)
from yarl import URL

from .analysis import guess, names_of
from .api import (
    PaperlessApi,
    PaperlessAuthError,
    PaperlessError,
    PaperlessForbidden,
    PaperlessNotFound,
    PaperlessVersionError,
)
from .const import CONF_USERS, DOMAIN, FIELD_TYPES

_LOGGER = logging.getLogger(__name__)

type Fields = dict[int, dict[str, Any]]
# No field: an empty value would make the form fall back on the suggested one.
NONE = "none"
EXAMPLE = {"example": "https://paperless.example.com"}

TOKEN = TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD, autocomplete="off"))
ACCOUNT_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_URL): TextSelector(TextSelectorConfig(type=TextSelectorType.URL)),
        vol.Required(CONF_TOKEN): TOKEN,
        vol.Required(CONF_VERIFY_SSL, default=True): BooleanSelector(),
    }
)


def _clean_url(value: str) -> str | None:
    """The address without the end some copy with it (« /dashboard », « /api »), or None when it is not one."""
    try:
        url = URL(value.strip())
    except ValueError:
        return None
    if url.scheme not in ("http", "https") or not url.host or url.user or url.password:
        return None
    path = url.path.rstrip("/")
    for end in ("/api", "/dashboard", "/documents", "/accounts/login"):
        path = path.removesuffix(end)
    return str(url.with_path(path).with_query(None).with_fragment(None)).rstrip("/")


def _api(hass: HomeAssistant, data: Mapping[str, Any]) -> PaperlessApi:
    session = async_get_clientsession(hass, verify_ssl=data[CONF_VERIFY_SSL])
    return PaperlessApi(session, data[CONF_URL], data[CONF_TOKEN])


async def _fields(api: PaperlessApi) -> Fields:
    return names_of([], [], [], await api.async_all("custom_fields")).fields


async def _settings_schema(hass: HomeAssistant, fields: Fields, current: Mapping[str, Any] | None) -> vol.Schema:
    """The custom fields of the right kind, the likely one chosen, and the users of this Home Assistant."""
    schema: dict[Any, Any] = {}
    for key, data_type in FIELD_TYPES.items():
        chosen = guess(fields, key, data_type) if current is None else current.get(key)
        options = [
            SelectOptionDict(value=str(field_id), label=field["name"])
            for field_id, field in fields.items()
            if field["type"] == data_type
        ]
        if not any(option["value"] == str(chosen) for option in options):
            chosen = None
        config = SelectSelectorConfig(
            options=[SelectOptionDict(value=NONE, label="—"), *options], mode=SelectSelectorMode.DROPDOWN
        )
        schema[vol.Required(key, default=str(chosen) if chosen else NONE)] = SelectSelector(config)
    kept = (current or {}).get(CONF_USERS, [])
    users = {
        user.id: user.name or user.id
        for user in await hass.auth.async_get_users()
        if user.is_active and not user.system_generated and not user.is_admin
    }
    config = SelectSelectorConfig(
        options=[SelectOptionDict(value=i, label=users.get(i, i)) for i in dict.fromkeys([*users, *kept])],
        multiple=True,
        mode=SelectSelectorMode.DROPDOWN,
    )
    schema[vol.Optional(CONF_USERS, default=list(kept))] = SelectSelector(config)
    return vol.Schema(schema)


def _settings(user_input: Mapping[str, Any]) -> dict[str, Any]:
    chosen = {key: user_input.get(key, NONE) for key in FIELD_TYPES}
    return {
        **{key: None if value == NONE else int(value) for key, value in chosen.items()},
        CONF_USERS: list(user_input.get(CONF_USERS, ())),
    }


class DocumentsConfigFlow(ConfigFlow, domain=DOMAIN):
    """Add an account of Paperless-ngx."""

    VERSION = 1

    def __init__(self) -> None:
        self._account: dict[str, Any] = {}
        self._title = ""
        self._found: Fields = {}

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """The fields and the users."""
        return DocumentsOptionsFlow()

    async def _async_connect(self, user_input: dict[str, Any]) -> dict[str, str]:
        """Try the account of a form; what is wrong with it, or nothing."""
        if (url := _clean_url(user_input[CONF_URL])) is None:
            return {CONF_URL: "invalid_url"}
        self._account = {**user_input, CONF_URL: url, CONF_TOKEN: user_input[CONF_TOKEN].strip()}
        api = _api(self.hass, self._account)
        try:
            await api.async_statistics()
            self._title = await api.async_username() or "Paperless-ngx"
            self._found = await _fields(api)
        except PaperlessAuthError:
            return {CONF_TOKEN: "invalid_auth"}
        except PaperlessForbidden:
            return {CONF_TOKEN: "forbidden"}
        except PaperlessVersionError:
            return {"base": "too_old"}
        except PaperlessNotFound:
            return {CONF_URL: "not_paperless"}
        except PaperlessError as err:
            _LOGGER.debug("Paperless-ngx could not be reached: %s", err)
            return {"base": "cannot_connect"}
        return {}

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The address and the token."""
        errors: dict[str, str] = {}
        if user_input is not None and not (errors := await self._async_connect(user_input)):
            self._async_abort_entries_match({CONF_URL: self._account[CONF_URL], CONF_TOKEN: self._account[CONF_TOKEN]})
            return await self.async_step_fields()
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(ACCOUNT_SCHEMA, user_input),
            errors=errors,
            description_placeholders=EXAMPLE,
        )

    async def async_step_fields(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The custom fields, and who may see the documents."""
        if user_input is not None:
            return self.async_create_entry(title=self._title, data=self._account, options=_settings(user_input))
        return self.async_show_form(step_id="fields", data_schema=await _settings_schema(self.hass, self._found, None))

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Another address or token."""
        entry = self._get_reconfigure_entry()
        errors: dict[str, str] = {}
        if user_input is not None and not (errors := await self._async_connect(user_input)):
            return self.async_update_reload_and_abort(entry, data=self._account)
        shown = user_input or {**entry.data, CONF_TOKEN: ""}
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=self.add_suggested_values_to_schema(ACCOUNT_SCHEMA, shown),
            errors=errors,
            description_placeholders=EXAMPLE,
        )

    async def async_step_reauth(self, entry_data: Mapping[str, Any]) -> ConfigFlowResult:
        """The token is refused."""
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask for another token."""
        entry = self._get_reauth_entry()
        errors: dict[str, str] = {}
        if user_input is not None and not (errors := await self._async_connect({**entry.data, **user_input})):
            return self.async_update_reload_and_abort(entry, data=self._account)
        return self.async_show_form(
            step_id="reauth_confirm", data_schema=vol.Schema({vol.Required(CONF_TOKEN): TOKEN}), errors=errors
        )


class DocumentsOptionsFlow(OptionsFlowWithReload):
    """Other fields, other users."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The same choices as when the account was added."""
        if user_input is not None:
            return self.async_create_entry(data=_settings(user_input))
        try:
            fields = await _fields(_api(self.hass, self.config_entry.data))
        except PaperlessError:
            return self.async_abort(reason="cannot_connect")
        return self.async_show_form(
            step_id="init", data_schema=await _settings_schema(self.hass, fields, self.config_entry.options)
        )
