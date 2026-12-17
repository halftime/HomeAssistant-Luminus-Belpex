"""Current Luminus Belpex price and hourly forecasts."""

from datetime import datetime, timedelta, timezone

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import callback
from homeassistant.helpers.event import async_track_utc_time_change
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .parser import BRUSSELS


async def async_setup_entry(hass, entry, async_add_entities):
    """Add the price sensor."""
    async_add_entities([LuminusPriceSensor(hass.data[DOMAIN][entry.entry_id])])


class LuminusPriceSensor(CoordinatorEntity, SensorEntity):
    """Report the current wholesale price with today and tomorrow as attributes."""

    _attr_name = "Luminus Belpex price"
    _attr_unique_id = "luminus_belpex_price"
    _attr_native_unit_of_measurement = "€/kWh"
    _attr_icon = "mdi:transmission-tower"

    async def async_added_to_hass(self):
        await super().async_added_to_hass()
        self.async_on_remove(
            async_track_utc_time_change(self.hass, self._update_clock, minute=0, second=0)
        )

    @callback
    def _update_clock(self, now):
        self.async_write_ha_state()

    @property
    def native_value(self):
        now = datetime.now(timezone.utc)
        for item in self._today:
            start = datetime.fromisoformat(item["start"]).astimezone(timezone.utc)
            if start <= now < start + timedelta(hours=1):
                return item["price"]
        return None

    @property
    def _today(self):
        today = datetime.now(BRUSSELS).date()
        return self.coordinator.data.get(today.isoformat(), [])

    @property
    def extra_state_attributes(self):
        today = datetime.now(BRUSSELS).date()
        tomorrow = today + timedelta(days=1)
        return {
            "today": self._today,
            "tomorrow": self.coordinator.data.get(tomorrow.isoformat(), []),
            "tomorrow_available": bool(self.coordinator.data.get(tomorrow.isoformat())),
        }
