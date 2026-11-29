// Regenerates the README images with fictional demo data (no real intake).
// A fictional phone with 750 mL from its hydration app, 500 mL added with the card,
// the last amount 250 mL, the default goal of 2 L.
// Needs the dev dependencies:  npm install && npx playwright install chromium
// Run with:  npm run screenshots   (CHROME_PATH=/path/to/chrome to use another browser)
const { chromium } = require("playwright");
const mdi = require("@mdi/js");
const path = require("path");
const fs = require("fs");
const ROOT = path.join(__dirname, "..");
const CARD = path.join(ROOT, "dist", "hydration-card.js");
const OUT = path.join(ROOT, "images");
const ORIGIN = "http://ha.local";

const icons = {
  "mdi:cup-water": mdi.mdiCupWater, "mdi:bottle-tonic-outline": mdi.mdiBottleTonicOutline, "mdi:bottle-tonic": mdi.mdiBottleTonic,
  "mdi:bottle-soda-classic-outline": mdi.mdiBottleSodaClassicOutline, "mdi:undo-variant": mdi.mdiUndoVariant,
  "mdi:cup": mdi.mdiCup, "mdi:cup-outline": mdi.mdiCupOutline
};

const THEMES = {
  dark: "--primary-color:#03a9f4;--primary-text-color:#e1e1e1;--secondary-text-color:#9b9b9b;--card-background-color:#1c1c1c;--divider-color:rgba(225,225,225,.12);background:#111111;",
  light: "--primary-color:#03a9f4;--primary-text-color:#212121;--secondary-text-color:#727272;--card-background-color:#ffffff;--divider-color:rgba(0,0,0,.12);background:#fafafa;"
};
const html = (theme) => `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;padding:20px;font-family:Inter,Roboto,"DejaVu Sans",sans-serif;-webkit-font-smoothing:antialiased;${THEMES[theme]}}
#host{width:430px}</style></head><body><div id="host"></div><script>
const ICONS = ${JSON.stringify(icons)};
customElements.define("ha-card", class extends HTMLElement { constructor(){ super(); this.attachShadow({mode:"open"}).innerHTML =
 '<style>:host{display:block;background:var(--card-background-color);border-radius:12px;border:1px solid var(--divider-color);color:var(--primary-text-color);box-sizing:border-box;overflow:hidden}</style><slot></slot>'; } });
customElements.define("ha-icon", class extends HTMLElement {
  static get observedAttributes(){ return ["icon"]; }
  connectedCallback(){ this.render(); } attributeChangedCallback(){ this.render(); }
  render(){ if(!this.shadowRoot) this.attachShadow({mode:"open"}); const p = ICONS[this.getAttribute("icon")] || "";
    this.shadowRoot.innerHTML = '<style>:host{display:inline-flex;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px)}svg{width:100%;height:100%;fill:currentColor}</style><svg viewBox="0 0 24 24"><path d="'+p+'"/></svg>'; }
});
</script></body></html>`;

/* fictional instance: the helpers of the card and the hydration sensor of a demo phone */
function demo(lang) {
  const states = {}, entities = {};
  const set = (id, value, attrs, ent) => {
    states[id] = { entity_id: id, state: String(value), attributes: attrs };
    entities[id] = Object.assign({ entity_id: id, platform: "demo" }, ent || {});
  };
  set("sensor.demo_phone_daily_hydration", 750, { unit_of_measurement: "mL", friendly_name: "Demo phone Daily hydration",
    state_class: "total_increasing" }, { platform: "mobile_app", device_id: "demo_phone", entity_category: "diagnostic" });
  set("input_number.hydration_logged_today", 500, { unit_of_measurement: "mL", friendly_name: "Hydration logged today" });
  set("input_number.hydration_last_amount", 250, { unit_of_measurement: "mL", friendly_name: "Hydration last amount" });
  set("sensor.hydration_today", 1250, { unit_of_measurement: "mL", friendly_name: "Hydration today" }, { platform: "template" });
  set("script.hydration_log_water", "off", { friendly_name: "Hydration log water" });
  set("automation.hydration_daily_reset", "on", { friendly_name: "Hydration daily reset" });
  return { language: lang, locale: { language: lang, number_format: "language" }, states, entities,
    services: { script: { hydration_log_water: {} } }, user: { is_admin: false } };
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const shot = async (file, theme, lang) => {
    const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 470, height: 900 } });
    page.on("pageerror", (e) => console.error("PAGE ERROR", e.message));
    await page.route(ORIGIN + "/**", (route) => route.fulfill({ contentType: "text/html", body: html(theme) }));
    await page.goto(ORIGIN + "/");
    await page.addScriptTag({ path: CARD });
    await page.evaluate((hass) => {
      const card = document.createElement("hydration-card");
      card.setConfig({ type: "custom:hydration-card" });
      document.getElementById("host").appendChild(card);
      card.hass = hass;
      window.card = card;
    }, demo(lang));
    await page.waitForTimeout(300);
    /* a fixed frame of the wave and of the bubbles */
    await page.evaluate(() => {
      const svg = window.card.shadowRoot.getElementById("svg");
      svg.pauseAnimations();
      svg.setCurrentTime(1.9);
    });
    await page.waitForTimeout(200);
    await page.locator("#host").screenshot({ path: file });
    await page.close();
    console.log("wrote", path.relative(ROOT, file));
  };
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "hyc-shots-"));
  await shot(path.join(tmp, "dark-en.png"), "dark", "en");
  await shot(path.join(OUT, "light-it.png"), "light", "it");

  /* composite preview: English dark on the left, Italian light on the right */
  const b64 = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
  const fig = (f, t) => `<figure><img src="${b64(f)}"><figcaption>${t}</figcaption></figure>`;
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1100, height: 900 } });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;font-family:Inter,Roboto,"DejaVu Sans",sans-serif;-webkit-font-smoothing:antialiased}
    #c{display:inline-flex;gap:28px;align-items:flex-start;padding:30px 32px 26px;background:#111111;}
    figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:10px}
    img{width:470px;display:block}
    figcaption{color:#9b9b9b;font-size:15px;letter-spacing:.2px}
  </style></head><body><div id="c">
    ${fig(path.join(tmp, "dark-en.png"), "English, dark theme")}
    ${fig(path.join(OUT, "light-it.png"), "Italian, light theme")}
  </div></body></html>`);
  await page.waitForTimeout(300);
  await page.locator("#c").screenshot({ path: path.join(OUT, "preview.png") });
  await page.close();
  console.log("wrote images/preview.png");
  fs.rmSync(tmp, { recursive: true, force: true });
  await browser.close();
})();
