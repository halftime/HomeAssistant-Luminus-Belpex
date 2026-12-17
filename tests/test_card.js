const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

let Card;
global.HTMLElement = class {
  attachShadow() { this.shadowRoot = {}; }
};
global.customElements = {
  get: () => undefined,
  define: (_, element) => { Card = element; },
};
global.window = {};
eval(fs.readFileSync(path.join(__dirname, "..", "custom_components", "luminus_belpex", "luminus-belpex-card.js"), "utf8"));

const card = new Card();
card.setConfig({ entity: "sensor.test" });
card.hass = { locale: { language: "en" }, states: {} };
assert.match(card.shadowRoot.innerHTML, /Sensor not found/);

card.hass = {
  locale: { language: "en" },
  states: {
    "sensor.test": {
      state: "-0.0125",
      attributes: {
        today: [{ start: "2026-12-17T01:00:00+01:00", price: -0.0125 }],
        tomorrow: [],
      },
    },
  },
};
assert.match(card.shadowRoot.innerHTML, /-0.01250/);
assert.match(card.shadowRoot.innerHTML, /Prices not available yet/);

function price(hour, value) {
  return { start: `2026-12-17T${hour}:00:00+01:00`, price: value };
}
card.hass = {
  locale: { language: "en" },
  states: {
    "sensor.test": {
      state: "0.2",
      attributes: {
        today: [price("00", 0.1), price("01", 0.2), price("02", 0.3)],
        tomorrow: [price("03", -0.3), price("04", -0.1)],
      },
    },
  },
};
assert.match(card.shadowRoot.innerHTML, /Min 0\.10000 \(-50\.0%\)/);
assert.match(card.shadowRoot.innerHTML, /Max 0\.30000 \(\+50\.0%\)/);
assert.match(card.shadowRoot.innerHTML, /Average 0\.20000/);
assert.match(card.shadowRoot.innerHTML, /Min -0\.30000 \(-50\.0%\)/);
assert.match(card.shadowRoot.innerHTML, /Max -0\.10000 \(\+50\.0%\)/);
assert.match(card.shadowRoot.innerHTML, /<rect class="min"/);
assert.match(card.shadowRoot.innerHTML, /<rect class="max"/);

card.hass = {
  locale: { language: "en" },
  states: {
    "sensor.test": {
      state: "0",
      attributes: { today: [price("00", -1), price("01", 1)], tomorrow: [] },
    },
  },
};
assert.match(card.shadowRoot.innerHTML, /Min -1\.00000 \(n\/a\)/);
assert.match(card.shadowRoot.innerHTML, /Max 1\.00000 \(n\/a\)/);
