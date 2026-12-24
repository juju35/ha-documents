"""Diagnostics: counts and what is set up. No address, token, title or name: these are personal documents."""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant

from .const import CONF_USERS, FIELD_TYPES, VERSION
from .coordinator import DocumentsConfigEntry


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: DocumentsConfigEntry) -> dict[str, Any]:
    """The state of the account, in figures."""
    coordinator = entry.runtime_data
    names, data = coordinator.names, coordinator.data
    return {
        "version": VERSION,
        "https": coordinator.api.url.startswith("https:"),
        "last_update_success": coordinator.last_update_success,
        "last_error": type(coordinator.last_exception).__name__ if coordinator.last_exception else None,
        "fields": {
            key: {
                "set": coordinator.settings.get(key) is not None,
                "found": coordinator.settings.get(key) in names.fields,
            }
            for key in FIELD_TYPES
        },
        "field_types": sorted(str(f["type"]) for f in names.fields.values()),
        "users": len(coordinator.settings.get(CONF_USERS, ())),
        "names": {
            "tags": len(names.tags),
            "inbox_tags": len(names.inbox),
            "correspondents": len(names.correspondents),
            "types": len(names.types),
        },
        "total": data.total,
        "to_sort": data.to_sort,
        "deadlines": [d["due"] for d in data.deadlines],
        "last_added": data.last_added,
    }
