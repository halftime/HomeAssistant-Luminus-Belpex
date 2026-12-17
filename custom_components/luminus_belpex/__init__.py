"""Luminus Belpex integration."""

import asyncio
from datetime import datetime, timedelta
import logging
from pathlib import Path

import aiohttp
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import Platform
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import CARD_URL, DOMAIN, SOURCE_URL
from .parser import BRUSSELS, parse_prices

PLATFORMS = [Platform.SENSOR]
_LOGGER = logging.getLogger(__name__)


async def async_setup(hass, config):
    """Expose the included dashboard card."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(CARD_URL, str(Path(__file__).parent / "luminus-belpex-card.js"), True)]
    )
    return True


async def async_setup_entry(hass, entry):
    """Fetch prices and set up the sensor."""
    session = async_get_clientsession(hass)

    async def fetch_prices():
        try:
            async with asyncio.timeout(30):
                async with session.get(SOURCE_URL) as response:
                    response.raise_for_status()
                    html = await response.text()
            today = datetime.now(BRUSSELS).date()
            return await hass.async_add_executor_job(parse_prices, html, today)
        except (aiohttp.ClientError, TimeoutError, ValueError) as err:
            raise UpdateFailed(f"Could not retrieve Luminus prices: {err}") from err

    coordinator = DataUpdateCoordinator(
        hass, _LOGGER, name=DOMAIN, update_method=fetch_prices, update_interval=timedelta(minutes=15)
    )
    await coordinator.async_config_entry_first_refresh()
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass, entry):
    """Unload the integration."""
    if await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        hass.data[DOMAIN].pop(entry.entry_id)
        return True
    return False
