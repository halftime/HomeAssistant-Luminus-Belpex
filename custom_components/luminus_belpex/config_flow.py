"""Set up Luminus Belpex from the user interface."""

from homeassistant import config_entries

from .const import DOMAIN


class LuminusBelpexConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Configure the public Luminus price page."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        """Create a single, credential-free entry."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        if user_input is not None:
            return self.async_create_entry(title="Luminus Belpex", data={})
        return self.async_show_form(step_id="user")
