class LuminusBelpexCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  connectedCallback() {
    this._render();
    this._clockTimer = setInterval(() => this._render(), 60000);
  }

  disconnectedCallback() {
    clearInterval(this._clockTimer);
  }

  setConfig(config) {
    if (!config.entity) throw new Error("Specify the Luminus Belpex sensor as entity.");
    this._config = config;
    this._lastState = this._hass?.states[config.entity];
    this._render();
  }

  set hass(hass) {
    const state = hass.states[this._config?.entity];
    const shouldRender = !this._hass || state !== this._lastState;
    this._hass = hass;
    if (shouldRender) {
      this._lastState = state;
      this._render();
    }
  }

  _chart(today, tomorrow) {
    const days = [
      { title: "Today", data: Array.isArray(today) ? today : [] },
      { title: "Tomorrow", data: Array.isArray(tomorrow) ? tomorrow : [] },
    ];
    const allPrices = days.flatMap((day) => day.data.map((item) => Number(item.price)));
    const low = Math.min(0, ...allPrices);
    const high = Math.max(0, ...allPrices);
    const range = high - low || 1;
    const barWidth = 20;
    const top = 10;
    const height = 340;
    const firstWidth = (days[0].data.length || 24) * barWidth;
    const width = firstWidth + (days[1].data.length || 24) * barWidth;
    const zero = top + (high / range) * height;
    const timeFormat = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit",
    });
    const dateFormat = new Intl.DateTimeFormat(this._hass.locale?.language || "en", {
      timeZone: "Europe/Brussels", day: "numeric", month: "short", year: "numeric",
    });
    const now = Date.now();
    const summaries = [];
    const chartParts = [];
    days.forEach(({ title, data }, dayIndex) => {
      if (!data.length) {
        summaries.push(`<section><h3>${title}</h3><p>Prices not available yet.</p></section>`);
        return;
      }
      const offset = dayIndex === 0 ? 0 : firstWidth;
      const prices = data.map((item) => Number(item.price));
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      const average = prices.reduce((sum, price) => sum + price, 0) / prices.length;
      const shownLabels = new Set();
      const difference = (price) => {
        if (average === 0) return "n/a";
        const percent = (price - average) / Math.abs(average) * 100;
        return `${percent > 0 ? "+" : ""}${percent.toFixed(1)}%`;
      };
      summaries.push(`<section>
        <h3>${title} <small>${dateFormat.format(new Date(data[0].start))}</small></h3>
        <div class="range">
          <div><span class="min" title="Minimum price; percentage relative to the daily average" aria-label="Minimum ${min.toFixed(3)} euros per kilowatt-hour, ${difference(min)} relative to the daily average">${min.toFixed(3)} (${difference(min)})</span></div>
          <div><span title="Daily average price" aria-label="Daily average ${average.toFixed(3)} euros per kilowatt-hour">${average.toFixed(3)}</span></div>
          <div><span class="max" title="Maximum price; percentage relative to the daily average" aria-label="Maximum ${max.toFixed(3)} euros per kilowatt-hour, ${difference(max)} relative to the daily average">${max.toFixed(3)} (${difference(max)})</span></div>
        </div>
      </section>`);
      data.forEach((item, index) => {
        const value = prices[index];
        const y = top + ((high - Math.max(value, 0)) / range) * height;
        const barHeight = Math.abs(value) / range * height;
        const label = timeFormat.format(new Date(item.start));
        const kind = min === max ? "" : value === min ? "min" : value === max ? "max" : "";
        const x = offset + index * barWidth;
        chartParts.push(`<rect class="${kind}" x="${x + 1}" y="${y}" width="${barWidth - 2}" height="${barHeight}" rx="1"><title>${label}: ${value.toFixed(3)} €/kWh</title></rect>`);
        const hour = Number(label.slice(0, 2));
        if (label.endsWith(":00") && hour % 2 === 0 && !shownLabels.has(label)) {
          const labelY = hour % 4 === 0 ? 380 : 406;
          chartParts.push(`<text x="${x}" y="${labelY}">${label.slice(0, 2)}</text>`);
          shownLabels.add(label);
        }
        const start = Date.parse(item.start);
        if (now >= start && now < start + 3600000) {
          const currentX = x + (now - start) / 3600000 * barWidth;
          chartParts.push(`<line class="now-line" x1="${currentX}" x2="${currentX}" y1="${top}" y2="${top + height}"><title>Current time</title></line>`);
        }
      });
    });
    return `<div class="day-summaries" style="grid-template-columns: ${firstWidth}fr ${width - firstWidth}fr; --day-divider-position: ${firstWidth / width * 100}%">${summaries.join("")}</div>
      <svg viewBox="0 0 ${width} 420" role="img" aria-label="Today and tomorrow hourly prices, euros per kilowatt-hour">
        <line x1="0" x2="${width}" y1="${zero}" y2="${zero}"></line>
        <line class="day-divider" x1="${firstWidth}" x2="${firstWidth}" y1="0" y2="${top + height}"></line>
        ${chartParts.join("")}
      </svg>
    `;
  }

  _render() {
    if (!this._config || !this._hass) return;
    const state = this._lastState;
    let content;
    if (!state) {
      content = "<p>Sensor not found. Check the entity ID in the card configuration.</p>";
    } else if (state.state === "unavailable" || state.state === "unknown") {
      content = "<p>Prices are currently unavailable. Check the integration and its logs.</p>";
    } else {
      const current = Number(state.state);
      const today = state.attributes.today;
      const tomorrow = state.attributes.tomorrow;
      content = `<div class="current">${Number.isFinite(current) ? current.toFixed(3) : "—"} <span>€/kWh now</span></div>
        ${this._chart(today, tomorrow)}`;
    }
    this.shadowRoot.innerHTML = `<style>
      ha-card { padding: 20px; color: var(--primary-text-color); }
      h2 { font-size: 20px; margin: 0 0 16px; }
      h3 { font-size: 16px; margin: 18px 0 4px; }
      small, .range, .current span { color: var(--secondary-text-color); font-size: 12px; font-weight: normal; }
      .current { font-size: 24px; font-weight: 600; }
      .day-summaries { display: grid; gap: 8px; position: relative; }
      .day-summaries::after { content: ""; position: absolute; top: 0; bottom: -8px; left: var(--day-divider-position); border-left: 2px solid #fff; transform: translateX(-50%); pointer-events: none; }
      .day-summaries section { min-width: 0; }
      section p, p { color: var(--secondary-text-color); }
      svg { display: block; width: 100%; overflow: visible; margin-top: 8px; }
      rect { fill: var(--primary-color, #03a9f4); }
      .min { color: var(--success-color, #4caf50); }
      .max { color: var(--error-color, #f44336); }
      rect.min { fill: var(--success-color, #4caf50); }
      rect.max { fill: var(--error-color, #f44336); }
      line { stroke: var(--secondary-text-color, #888); stroke-width: 1; }
      .now-line { stroke: var(--primary-text-color, #fff); stroke-width: 2; stroke-dasharray: 4 3; }
      .day-divider { stroke: #fff; stroke-width: 2; stroke-dasharray: none; vector-effect: non-scaling-stroke; }
      text { fill: var(--secondary-text-color, #888); font-size: 22px; }
    </style><ha-card><h2>Luminus Belpex</h2>${content}</ha-card>`;
  }

  getCardSize() { return 8; }
}

if (!customElements.get("luminus-belpex-card")) {
  customElements.define("luminus-belpex-card", LuminusBelpexCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === "luminus-belpex-card")) {
  window.customCards.push({
    type: "luminus-belpex-card",
    name: "Luminus Belpex",
    description: "Today and tomorrow's wholesale electricity prices.",
  });
}
