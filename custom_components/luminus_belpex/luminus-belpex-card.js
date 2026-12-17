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

  _chart(title, data, scale) {
    if (!Array.isArray(data) || !data.length) {
      return `<section><h3>${title}</h3><p>Prices not available yet.</p></section>`;
    }
    const prices = data.map((item) => Number(item.price));
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const average = prices.reduce((sum, price) => sum + price, 0) / prices.length;
    const difference = (price) => {
      if (average === 0) return "n/a";
      const percent = (price - average) / Math.abs(average) * 100;
      return `${percent > 0 ? "+" : ""}${percent.toFixed(1)}%`;
    };
    const { low, high } = scale;
    const range = high - low || 1;
    const width = 560;
    const top = 10;
    const height = 120;
    const barWidth = width / data.length;
    const zero = top + (high / range) * height;
    const timeFormat = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit",
    });
    const dateFormat = new Intl.DateTimeFormat(this._hass.locale?.language || "en", {
      timeZone: "Europe/Brussels", day: "numeric", month: "short", year: "numeric",
    });
    const bars = data.map((item, index) => {
      const value = prices[index];
      const y = top + ((high - Math.max(value, 0)) / range) * height;
      const barHeight = Math.abs(value) / range * height;
      const label = `${timeFormat.format(new Date(item.start))}: ${value.toFixed(3)} €/kWh`;
      const kind = min === max ? "" : value === min ? "min" : value === max ? "max" : "";
      return `<rect class="${kind}" x="${index * barWidth + 1}" y="${y}" width="${Math.max(1, barWidth - 2)}" height="${barHeight}" rx="1"><title>${label}</title></rect>`;
    }).join("");
    const ticks = data.map((item, index) => {
      const label = timeFormat.format(new Date(item.start));
      if (!["00:00", "06:00", "12:00", "18:00"].includes(label)) return "";
      return `<text x="${index * barWidth}" y="150">${label}</text>`;
    }).join("");
    const now = Date.now();
    const currentIndex = data.findIndex((item) => {
      const start = Date.parse(item.start);
      return now >= start && now < start + 3600000;
    });
    const marker = currentIndex < 0 ? "" : (() => {
      const start = Date.parse(data[currentIndex].start);
      const x = (currentIndex + (now - start) / 3600000) * barWidth;
      return `<line class="now-line" x1="${x}" x2="${x}" y1="${top}" y2="${top + height}"><title>Current time</title></line>`;
    })();
    return `<section>
      <h3>${title} <small>${dateFormat.format(new Date(data[0].start))}</small></h3>
      <div class="range">
        <span class="min">Min ${min.toFixed(3)} (${difference(min)})</span> ·
        <span class="max">Max ${max.toFixed(3)} (${difference(max)})</span> €/kWh
        <div>Average ${average.toFixed(3)} €/kWh · change vs daily average</div>
      </div>
      <svg viewBox="0 0 560 158" role="img" aria-label="${title} hourly prices, euros per kilowatt-hour">
        <line x1="0" x2="560" y1="${zero}" y2="${zero}"></line>${bars}${marker}${ticks}
      </svg>
    </section>`;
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
      const prices = [today, tomorrow]
        .flatMap((day) => Array.isArray(day) ? day.map((item) => Number(item.price)) : []);
      const scale = { low: Math.min(0, ...prices), high: Math.max(0, ...prices) };
      content = `<div class="current">${Number.isFinite(current) ? current.toFixed(3) : "—"} <span>€/kWh now</span></div>
        ${this._chart("Today", today, scale)}
        ${this._chart("Tomorrow", tomorrow, scale)}`;
    }
    this.shadowRoot.innerHTML = `<style>
      ha-card { padding: 20px; color: var(--primary-text-color); }
      h2 { font-size: 20px; margin: 0 0 16px; }
      h3 { font-size: 16px; margin: 18px 0 4px; }
      small, .range, .current span { color: var(--secondary-text-color); font-size: 12px; font-weight: normal; }
      .current { font-size: 24px; font-weight: 600; }
      section p, p { color: var(--secondary-text-color); }
      svg { display: block; width: 100%; overflow: visible; margin-top: 8px; }
      rect { fill: var(--primary-color, #03a9f4); }
      .min { color: var(--success-color, #4caf50); }
      .max { color: var(--error-color, #f44336); }
      rect.min { fill: var(--success-color, #4caf50); }
      rect.max { fill: var(--error-color, #f44336); }
      line { stroke: var(--secondary-text-color, #888); stroke-width: 1; }
      .now-line { stroke: var(--primary-text-color, #fff); stroke-width: 2; stroke-dasharray: 4 3; }
      text { fill: var(--secondary-text-color, #888); font-size: 12px; }
    </style><ha-card><h2>Luminus Belpex</h2>${content}</ha-card>`;
  }

  getCardSize() { return 7; }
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
