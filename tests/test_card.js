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
assert.match(graph, /viewBox="0 0 500 420"/);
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
assert.match(card.shadowRoot.innerHTML, />0\.100 \(-50\.0%\)<\/span>/);
assert.match(card.shadowRoot.innerHTML, />0\.300 \(\+50\.0%\)<\/span>/);
assert.match(card.shadowRoot.innerHTML, />0\.200<\/span>/);
assert.match(card.shadowRoot.innerHTML, />-0\.300 \(-50\.0%\)<\/span>/);
assert.match(card.shadowRoot.innerHTML, />-0\.100 \(\+50\.0%\)<\/span>/);
assert.match(card.shadowRoot.innerHTML, /title="Minimum price; percentage relative to the daily average"/);
assert.match(card.shadowRoot.innerHTML, /title="Maximum price; percentage relative to the daily average"/);
assert.match(card.shadowRoot.innerHTML, /title="Daily average price"/);
assert.doesNotMatch(card.shadowRoot.innerHTML, />\s*(Min|Max|Average) /);
const summaries = card.shadowRoot.innerHTML.match(/<div class="day-summaries"[\s\S]*?(?=<svg)/)[0];
assert.doesNotMatch(summaries, /€\/kWh/);
assert.match(summaries, />0\.100 \(-50\.0%\)<\/span><\/div>\s*<div><span[^>]*>0\.200<\/span><\/div>\s*<div><span[^>]*>0\.300 \(\+50\.0%\)<\/span><\/div>/);
assert.match(card.shadowRoot.innerHTML, /<span>€\/kWh now<\/span>/);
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
assert.match(card.shadowRoot.innerHTML, />-1\.000 \(n\/a\)<\/span>/);
assert.match(card.shadowRoot.innerHTML, />1\.000 \(n\/a\)<\/span>/);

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
assert.match(graphs[0], /viewBox="0 0 100 420"/);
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
assert.match(graph, /viewBox="0 0 960 420"/);
assert.match(graph, /class="day-divider" x1="460"/);
assert.equal([...graph.matchAll(/<rect /g)].length, 48);

const day = Array.from({ length: 24 }, (_, hour) => price(String(hour).padStart(2, "0"), 0.1));
for (const tomorrow of [[], undefined, null]) {
  const todayOnly = card._chart(day, tomorrow);
  assert.match(todayOnly, /viewBox="0 0 960 420"/);
  assert.match(todayOnly, /grid-template-columns: 480fr 480fr/);
  assert.equal([...todayOnly.matchAll(/<rect /g)].length, 24);
  assert.equal([...todayOnly.matchAll(/<section>/g)].length, 2);
  assert.match(todayOnly, /<h3>Tomorrow<\/h3><p>Prices not available yet\.<\/p>/);
  assert.match(todayOnly, /class="day-divider" x1="480"/);
  assert.ok([...todayOnly.matchAll(/<rect[^>]* x="([^"]+)"/g)]
    .every((match) => Number(match[1]) < 480));
}

graph = card._chart(day, day).match(/<svg[\s\S]*?<\/svg>/)[0];
assert.match(graph, /viewBox="0 0 960 420"/);
assert.match(graph, /class="day-divider" x1="480"/);
const labels = [...graph.matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map((match) => match[1]);
assert.deepEqual(labels, [
  "00", "02", "04", "06", "08", "10", "12", "14", "16", "18", "20", "22",
  "00", "02", "04", "06", "08", "10", "12", "14", "16", "18", "20", "22",
]);
assert.match(graph, /<text x="0" y="380">00<\/text>/);
assert.match(graph, /<text x="40" y="406">02<\/text>/);
assert.match(graph, /<title>02:00: 0\.100 €/);

const repeatedHour = [
  { start: "2026-10-25T02:00:00+02:00", price: 0.1 },
  { start: "2026-10-25T02:00:00+01:00", price: 0.2 },
];
graph = card._chart(repeatedHour, []).match(/<svg[\s\S]*?<\/svg>/)[0];
assert.equal([...graph.matchAll(/>02<\/text>/g)].length, 1);
assert.equal([...graph.matchAll(/<rect /g)].length, 2);
