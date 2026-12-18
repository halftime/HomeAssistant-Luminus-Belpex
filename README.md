# Luminus Belpex for Home Assistant

<img width="394" height="341" alt="image" src="https://github.com/user-attachments/assets/66fe6fb2-8453-4caa-903a-2cdbdeff6784" />


An unofficial Home Assistant custom integration and dashboard card showing
today's and tomorrow's hourly Belpex H prices from [Luminus](https://my.luminusbusiness.be/market-info/nl/dynamic-prices/).
No account or additional graph card is needed.

The sensor and graph show **€/kWh**, converted from the published €/MWh. 
These are wholesale market prices, **not your electricity bill**: (VAT, grid charges, taxes, and your contract's price formula are not included.)

Tomorrow's prices normally appear after 14:00 Brussels time.


## Install with HACS

1. In HACS, choose **Custom repositories**, add
   `https://github.com/halftime/HomeAssistant-Luminus-Belpex` with category
   **Integration**, and download **Luminus Belpex**.
2. Restart Home Assistant. Under **Settings → Devices & services → Add
   integration**, add **Luminus Belpex**.

It will be available via that custom repository; listing in the public HACS
catalog requires a separate submission and approval. Alternatively, copy
`custom_components/luminus_belpex` into Home Assistant's
`config/custom_components` directory and restart.

## Add the graph

1. In **Settings → Dashboards → Resources**, add the following URL as a
   **JavaScript module**. The integration serves this file after setup:

   ```text
   /luminus_belpex/luminus-belpex-card.js?v=1.0.12
   ```

   If resources are managed in YAML, add it under `lovelace.resources` instead.
   Reload the browser after adding the resource.
2. Add a **Manual** card to your dashboard:

   ```yaml
   type: custom:luminus-belpex-card
   entity: sensor.luminus_belpex_price
   ```

   Use the actual entity ID shown in Home Assistant if yours differs. Hover over
   a bar to see its hour and price. Hours are in Europe/Brussels time.

The card rounds displayed prices to three decimal places; the sensor attributes
retain their original precision. Today and tomorrow share one timeline and
vertical scale; tomorrow's half remains empty until its prices are available.
A solid white divider runs between the days through the summaries and graph.
The time axis shows hours (such as `02` for 02:00) every two hours. A dotted
vertical line marks the current time and updates every minute.

For each day, the minimum is green, the daily average is neutral, and the
maximum is red, in that order. All are in €/kWh. Hover over the values for their
descriptions.
Percentages compare each extreme with that day's hourly average:
`(price - average) / |average|`.
When the average is zero, the percentage is not available. If all hourly prices
are equal, the bars keep their normal color.

After upgrading an existing installation, change the resource URL's version to
`?v=1.0.12` and reload the browser to avoid a cached card.

The current-price sensor refreshes on the hour; source data is polled every
15 minutes. Its `today` and `tomorrow` attributes contain timestamped prices
for automations. `tomorrow_available` is false until a complete set is published.
If the page changes or today's prices cannot be read, the sensor becomes
unavailable instead of reporting old prices. Luminus's `tbd` placeholders are
treated as unpublished, so today's prices remain available before tomorrow's
are released. On daylight-saving transition days,
ambiguous or incomplete source data is rejected rather than guessed.
