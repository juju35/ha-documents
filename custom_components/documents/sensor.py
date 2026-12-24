"""Counts and a date: what everyone may see of the documents. Their titles stay in the card."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorEntityDescription,
    SensorStateClass,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import CONF_DUE, DOMAIN
from .coordinator import DocumentsConfigEntry, DocumentsCoordinator, DocumentsData


@dataclass(frozen=True, kw_only=True)
class DocumentsSensorDescription(SensorEntityDescription):
    """A sensor and where its value comes from."""

    value: Callable[[DocumentsData], int | date | None]


SENSORS = (
    DocumentsSensorDescription(key="to_sort", state_class=SensorStateClass.MEASUREMENT, value=lambda d: d.to_sort),
    DocumentsSensorDescription(key="total", state_class=SensorStateClass.TOTAL, value=lambda d: d.total),
    DocumentsSensorDescription(
        key="next_deadline", device_class=SensorDeviceClass.DATE, value=lambda d: d.next_deadline
    ),
)


async def async_setup_entry(
    hass: HomeAssistant, entry: DocumentsConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Add the sensors; the deadline only when a field holds it."""
    coordinator = entry.runtime_data
    async_add_entities(
        DocumentsSensor(coordinator, description)
        for description in SENSORS
        if description.key != "next_deadline" or coordinator.settings.get(CONF_DUE)
    )


class DocumentsSensor(CoordinatorEntity[DocumentsCoordinator], SensorEntity):
    """A figure of the account."""

    _attr_has_entity_name = True
    entity_description: DocumentsSensorDescription

    def __init__(self, coordinator: DocumentsCoordinator, description: DocumentsSensorDescription) -> None:
        super().__init__(coordinator)
        entry = coordinator.config_entry
        self.entity_description = description
        self._attr_translation_key = description.key
        self._attr_unique_id = f"{entry.entry_id}_{description.key}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)},
            name=entry.title,
            manufacturer="Paperless-ngx",
            entry_type=DeviceEntryType.SERVICE,
            configuration_url=coordinator.api.url,
        )

    @property
    def native_value(self) -> int | date | None:
        return self.entity_description.value(self.coordinator.data)
