# Luminus Belpex for Home Assistant

An unofficial Home Assistant custom integration and dashboard card showing
today's and tomorrow's hourly Belpex H prices from
[Luminus](https://my.luminusbusiness.be/market-info/nl/dynamic-prices/).
No account or additional graph card is needed.

The sensor and graph show **€/kWh**, converted from the published €/MWh by
dividing by 1,000. These are wholesale market prices, **not your electricity
bill**: VAT, grid charges, taxes, and your contract's price formula are not
included. Tomorrow's prices normally appear after 14:00 Brussels time.

## Install with HACS

This folder is not yet a published GitHub repository. To make it installable:

1. Create a public GitHub repository, upload these files to its root, and replace
   the placeholder `issue_tracker` URL in
   `custom_components/luminus_belpex/manifest.json` with that repository's
   actual issues URL. Update `documentation` to your repository's README.
2. In HACS, choose **Custom repositories**, add the repository URL with category
   **Integration**, and download **Luminus Belpex**.
3. Restart Home Assistant. Under **Settings → Devices & services → Add
   integration**, add **Luminus Belpex**.

It will be available via that custom repository; listing in the public HACS
catalog requires a separate submission and approval. Alternatively, copy
`custom_components/luminus_belpex` into Home Assistant's
`config/custom_components` directory and restart.

## Add the graph

1. In **Settings → Dashboards → Resources**, add the following URL as a
   **JavaScript module**. The integration serves this file after setup:

   ```text
   /luminus_belpex/luminus-belpex-card.js?v=1.0.0
   ```

   If resources are managed in YAML, add it under `lovelace.resources` instead.
   Reload the browser after adding the resource.
2. Add a **Manual** card to your dashboard:

   ```yaml
   type: custom:luminus-belpex-card
   entity: sensor.luminus_belpex_price
   ```

   Use the actual entity ID shown in Home Assistant if yours differs. Hover over
   a bar to see its hour and exact price. Hours are in Europe/Brussels time.

The current-price sensor refreshes on the hour; source data is polled every
15 minutes. Its `today` and `tomorrow` attributes contain timestamped prices
for automations. `tomorrow_available` is false until a complete set is published.
If the page changes or today's prices cannot be read, the sensor becomes
unavailable instead of reporting old prices. On daylight-saving transition days,
ambiguous or incomplete source data is rejected rather than guessed.
