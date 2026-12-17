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
assert.match(card.shadowRoot.innerHTML, /-0.013/);
assert.match(card.shadowRoot.innerHTML, /Prices not available yet/);
let graph = card.shadowRoot.innerHTML.match(/<svg[\s\S]*?<\/svg>/)[0];
assert.match(graph, /viewBox="0 0 500 250"/);
assert.match(graph, /class="day-divider" x1="20"/);
assert.equal([...graph.matchAll(/<rect /g)].length, 1);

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
assert.match(card.shadowRoot.innerHTML, /Min 0\.100 \(-50\.0%\)/);
assert.match(card.shadowRoot.innerHTML, /Max 0\.300 \(\+50\.0%\)/);
assert.match(card.shadowRoot.innerHTML, /Average 0\.200/);
assert.match(card.shadowRoot.innerHTML, /Min -0\.300 \(-50\.0%\)/);
assert.match(card.shadowRoot.innerHTML, /Max -0\.100 \(\+50\.0%\)/);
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
assert.match(card.shadowRoot.innerHTML, /Min -1\.000 \(n\/a\)/);
assert.match(card.shadowRoot.innerHTML, /Max 1\.000 \(n\/a\)/);

card.hass = {
  locale: { language: "en" },
  states: {
    "sensor.test": {
      state: "0.12345",
      attributes: {
        today: [price("00", 0.1), price("01", 0.2)],
        tomorrow: [price("02", -0.1), price("03", 0.1), price("04", 0.4)],
      },
    },
  },
};
const html = card.shadowRoot.innerHTML;
assert.match(html, /0\.123 <span>€/);
const graphs = [...html.matchAll(/<svg[\s\S]*?<\/svg>/g)].map((match) => match[0]);
assert.equal(graphs.length, 1);
assert.match(graphs[0], /viewBox="0 0 100 250"/);
assert.match(graphs[0], /class="day-divider" x1="40"/);
const heights = (graph) => [...graph.matchAll(/<rect[^>]* height="([^"]+)"/g)].map((match) => Number(match[1]));
assert.equal(heights(graphs[0])[0], heights(graphs[0])[3]);
assert.ok(heights(graphs[0])[1] < heights(graphs[0])[4]);

const realNow = Date.now;
try {
  Date.now = () => Date.parse("2026-12-17T00:30:00+01:00");
  card._render();
  const markedGraph = card.shadowRoot.innerHTML.match(/<svg[\s\S]*?<\/svg>/)[0];
  const marker = markedGraph.match(/class="now-line" x1="([^"]+)"/);
  assert.ok(marker);
  assert.equal(Number(marker[1]), 10);
  assert.equal([...markedGraph.matchAll(/class="now-line"/g)].length, 1);

  Date.now = () => Date.parse("2026-12-17T01:15:00+01:00");
  card._render();
  const moved = card.shadowRoot.innerHTML.match(/class="now-line" x1="([^"]+)"/);
  assert.equal(Number(moved[1]), 25);
} finally {
  Date.now = realNow;
}

const dstDay = Array.from({ length: 23 }, (_, i) => price("00", i / 100));
const nextDay = Array.from({ length: 25 }, (_, i) => price("01", i / 100));
graph = card._chart(dstDay, nextDay).match(/<svg[\s\S]*?<\/svg>/)[0];
assert.match(graph, /viewBox="0 0 960 250"/);
assert.match(graph, /class="day-divider" x1="460"/);
assert.equal([...graph.matchAll(/<rect /g)].length, 48);
