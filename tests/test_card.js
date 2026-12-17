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
