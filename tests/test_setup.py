"""Verify the integration constructs its Home Assistant coordinator correctly."""

import importlib.util
import logging
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import AsyncMock, patch


class SetupTests(unittest.IsolatedAsyncioTestCase):
    async def test_setup_entry_passes_logger_and_refreshes(self):
        created = []

        class Coordinator:
            def __init__(self, hass, logger, *, name, update_method, update_interval):
                self.logger = logger
                self.async_config_entry_first_refresh = AsyncMock()
                created.append(self)

        modules = {
            name: types.ModuleType(name)
            for name in (
                "aiohttp",
                "homeassistant",
                "homeassistant.components",
                "homeassistant.components.http",
                "homeassistant.const",
                "homeassistant.helpers",
                "homeassistant.helpers.aiohttp_client",
                "homeassistant.helpers.update_coordinator",
            )
        }
        modules["homeassistant.components.http"].StaticPathConfig = object
        modules["homeassistant.const"].Platform = types.SimpleNamespace(SENSOR="sensor")
        modules["homeassistant.helpers.aiohttp_client"].async_get_clientsession = lambda hass: object()
        modules["homeassistant.helpers.update_coordinator"].DataUpdateCoordinator = Coordinator
        modules["homeassistant.helpers.update_coordinator"].UpdateFailed = type(
            "UpdateFailed", (Exception,), {}
        )
        modules["aiohttp"].ClientError = type("ClientError", (Exception,), {})
        directory = Path(__file__).parents[1] / "custom_components" / "luminus_belpex"
        spec = importlib.util.spec_from_file_location(
            "test_luminus_belpex", directory / "__init__.py",
            submodule_search_locations=[str(directory)],
        )
        module = importlib.util.module_from_spec(spec)
        entry = types.SimpleNamespace(entry_id="test")
        hass = types.SimpleNamespace(
            data={},
            config_entries=types.SimpleNamespace(async_forward_entry_setups=AsyncMock()),
        )
        with patch.dict(sys.modules, modules):
            sys.modules[spec.name] = module
            spec.loader.exec_module(module)
            self.assertTrue(await module.async_setup_entry(hass, entry))
            self.assertIsInstance(created[0].logger, logging.Logger)
            created[0].async_config_entry_first_refresh.assert_awaited_once()
            self.assertIs(hass.data["luminus_belpex"]["test"], created[0])
            hass.config_entries.async_forward_entry_setups.assert_awaited_once_with(
                entry, ["sensor"]
            )
