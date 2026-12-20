// End-to-end test in a real browser engine, with a simulated Home Assistant.
// Requires the dev dependencies:  npm install && npx playwright install chromium
// Run with:  npm run test:e2e   (a few seconds; CHROME_PATH=/path/to/chrome to use another browser)
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const CARD = fileURLToPath(new URL("../dist/hydration-card.js", import.meta.url));

const STUBS = `
<style>body{margin:0;padding:16px;background:#111;font-family:sans-serif;
  --primary-color:#03a9f4;--primary-text-color:#e1e1e1;--secondary-text-color:#9b9b9b;
  --card-background-color:#1c1c1c;--divider-color:rgba(225,225,225,.12);}
  #host{width:440px}</style>
<div id="host"></div>
<script>
customElements.define("ha-card", class extends HTMLElement {
  constructor(){ super(); this.attachShadow({mode:"open"}).innerHTML = '<slot></slot>'; }
});
customElements.define("ha-icon", class extends HTMLElement {});
customElements.define("ha-form", class extends HTMLElement {});
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
/* A simulated Home Assistant. Creating a helper adds its entity (and the script
   service) a few milliseconds later and pushes a new hass object, like the
   real frontend does. */
window.makeHA = function (lang, opts) {
  opts = opts || {};
  const log = { ws: [], api: [], services: [], more: [], configs: [] };
  const states = {}, entities = {}, services = { script: {} };
  const registry = [];
  const ha = { log, states, entities, services, registry, targets: [] };
  window.HA = ha;
  const set = (id, state, attrs, ent) => {
    states[id] = { entity_id: id, state: String(state), attributes: Object.assign({}, attrs) };
    entities[id] = Object.assign({ entity_id: id, platform: "demo" }, ent || {});
  };
  ha.set = set;
  if (opts.phone !== false) {
    set("sensor.phone_daily_hydration", opts.phone || 750, { unit_of_measurement: "mL", friendly_name: "Phone Daily hydration",
      state_class: "total_increasing" }, { platform: "mobile_app", device_id: "phone", entity_category: "diagnostic" });
  }
  set("sensor.water_meter", 1234, { unit_of_measurement: "L", friendly_name: "Water meter" }, { device_id: "meter" });
  const later = (fn) => setTimeout(() => { fn(); ha.push(); }, 5);
  let flows = 0;
  ha.push = () => {
    const hass = {
      language: lang, locale: { language: lang, number_format: "language" }, states: Object.assign({}, states),
      entities: Object.assign({}, entities), services: JSON.parse(JSON.stringify(services)),
      user: { is_admin: !!opts.admin },
      callWS: async (msg) => {
        log.ws.push(msg);
        await new Promise((r) => setTimeout(r, 2));
        if (msg.type === "config/entity_registry/list") return registry;
        if (msg.type === "config/entity_registry/update") return {};
        if (msg.type === "config/entity_registry/get") return registry.find((e) => e.entity_id === msg.entity_id) || null;
        if (msg.type === "input_number/create") {
          const id = "input_number." + slug(msg.name);
          registry.push({ entity_id: id, platform: "input_number", unique_id: slug(msg.name) });
          later(() => set(id, 0, { unit_of_measurement: "mL", friendly_name: msg.name }, { platform: "input_number" }));
          return { id: slug(msg.name) };
        }
        throw new Error("unexpected " + msg.type);
      },
      callApi: async (method, path, data) => {
        log.api.push({ method, path, data });
        await new Promise((r) => setTimeout(r, 2));
        if (method === "GET") {
          if (path.indexOf("config/script/config/") === 0 && ha.scriptConfig) return JSON.parse(JSON.stringify(ha.scriptConfig));
          throw { status_code: 404, body: { message: "not found" } };
        }
        if (path.indexOf("config/script/config/") === 0) {
          const obj = path.split("/").pop();
          later(() => { set("script." + obj, "off", { friendly_name: data.alias }); services.script[obj] = {}; });
          return { result: "ok" };
        }
        if (path.indexOf("config/automation/config/") === 0) {
          later(() => set("automation." + slug(data.alias), "on", { friendly_name: data.alias }));
          return { result: "ok" };
        }
        if (path === "config/config_entries/flow") { flows += 1; return { type: "menu", flow_id: "f" + flows }; }
        if (path === "config/config_entries/options/flow") return { type: "form", flow_id: "o1", step_id: "sensor" };
        if (path.indexOf("config/config_entries/options/flow/") === 0) return { type: "create_entry" };
        if (data.next_step_id) return { type: "form", flow_id: path.split("/").pop() };
        const id = "sensor." + slug(data.name);
        registry.push({ entity_id: id, platform: "template", config_entry_id: "e" + flows });
        later(() => set(id, 750, { unit_of_measurement: "mL", friendly_name: data.name, state_class: "measurement" }, { platform: "template" }));
        return { type: "create_entry", result: { entry_id: "e" + flows } };
      },
      callService: async (domain, service, data) => {
        log.services.push([domain, service, data]);
        await new Promise((r) => setTimeout(r, 2));
      }
    };
    ha.hass = hass;
    for (const t of ha.targets) t.hass = hass;
    return hass;
  };
  /* the five helpers, as after the setup */
  ha.helpers = (total, logged, last) => {
    set("input_number.hydration_logged_today", logged, { unit_of_measurement: "mL", friendly_name: "Hydration logged today" }, { platform: "input_number" });
    set("input_number.hydration_last_amount", last, { unit_of_measurement: "mL", friendly_name: "Hydration last amount" }, { platform: "input_number" });
    set("sensor.hydration_today", total, { unit_of_measurement: "mL", friendly_name: "Hydration today" }, { platform: "template" });
    set("script.hydration_log_water", "off", { friendly_name: "Hydration log water" });
    set("automation.hydration_daily_reset", "on", { friendly_name: "Hydration daily reset" });
    services.script.hydration_log_water = {};
    registry.push({ entity_id: "sensor.hydration_today", platform: "template", config_entry_id: "entry_total" });
  };
  return ha;
};
window.mount = function (config) {
  const card = document.createElement("hydration-card");
  card.setConfig(Object.assign({ type: "custom:hydration-card" }, config));
  card.addEventListener("hass-more-info", (ev) => window.HA.log.more.push(ev.detail.entityId));
  document.getElementById("host").innerHTML = "";
  document.getElementById("host").appendChild(card);
  window.HA.targets = [card];
  window.HA.push();
  window.card = card;
  return card;
};
window.mountEditor = function (config) {
  const ed = document.createElement("hydration-card-editor");
  ed.addEventListener("config-changed", (ev) => window.HA.log.configs.push(ev.detail.config));
  document.getElementById("host").innerHTML = "";
  document.getElementById("host").appendChild(ed);
  ed.setConfig(config);
  window.HA.targets = [ed];
  window.HA.push();
  window.editor = ed;
  return ed;
};
</script>`;

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.setContent(STUBS);
await page.addScriptTag({ path: CARD });
const q = (sel) => page.evaluate((s) => {
  const el = window.card.shadowRoot.querySelector(s);
  return el ? el.textContent.trim() : null;
}, sel);
const hidden = (sel) => page.evaluate((s) => window.card.shadowRoot.querySelector(s).hidden, sel);
const settle = () => page.waitForTimeout(60);

// 1. zero configuration, before the helpers exist: the water of the app
await page.evaluate(() => { window.makeHA("en", { admin: true }); window.mount({}); });
await settle();
assert.equal(await q(".htitle"), "Hydration");
assert.equal(await q("#hsub"), "goal 2.00 L");
assert.equal(await q("#v"), "0.75 L");
assert.equal(await q("#of"), "/ 2.00 L");
assert.equal(await q("#chip"), "38%");
assert.equal(await q("#rem"), "1.25 L to go");
assert.equal(await q("#msg"), "Well on the way: keep up the pace");
assert.equal(await hidden("#src"), true);
assert.equal(await hidden("#undo"), true);
assert.equal(await q("#cupcap"), "3 of 8 glasses of 250 mL");
assert.deepEqual(await page.evaluate(() => [...window.card.shadowRoot.querySelectorAll(".pb")].map((b) => b.textContent)),
  ["Glass+250 mL", "Bottle+500 mL", "Bottle+750 mL", "Big bottle+1 L"]);
assert.equal(await page.evaluate(() => window.card.shadowRoot.querySelectorAll(".cups ha-icon.full").length), 3);
assert.deepEqual(await page.evaluate(() => window.HA.log.ws.length + window.HA.log.api.length), 0, "nothing created by just showing the card");
console.log("ok - zero configuration before the setup");

// 2. the first water added by an administrator creates the helpers, then calls the script
await page.evaluate(() => window.card.shadowRoot.querySelector('.pb[data-ml="250"]').click());
await page.waitForFunction(() => window.HA.log.services.length === 1, null, { timeout: 15000 });
await page.waitForFunction(() => window.card.shadowRoot.getElementById("toast").textContent !== "");
const r2 = await page.evaluate(() => ({ log: window.HA.log, note: window.card.shadowRoot.getElementById("note"),
  toast: window.card.shadowRoot.getElementById("toast").textContent }));
assert.deepEqual(r2.log.services, [["script", "hydration_log_water", { amount: 250 }]]);
assert.equal(r2.toast, "+250 mL");
assert.equal(r2.log.ws.filter((m) => m.type === "input_number/create").length, 2);
const posts2 = r2.log.api.filter((c) => c.method === "POST");
assert.deepEqual(posts2.map((c) => c.path.split("/").slice(0, 3).join("/")),
  ["config/config_entries/flow", "config/config_entries/flow", "config/config_entries/flow", "config/script/config", "config/automation/config"]);
assert.match(posts2[2].data.state, /sensor\.phone_daily_hydration/, "the total adds the sensor of the app");
assert.equal(await hidden("#note"), true, "the setup note is gone");
// a second tap uses the helpers already there
await page.evaluate(() => window.card.shadowRoot.querySelector('.pb[data-ml="500"]').click());
await page.waitForFunction(() => window.HA.log.services.length === 2);
assert.equal(await page.evaluate(() => window.HA.log.api.filter((c) => c.method === "POST").length), 5, "nothing created twice");
assert.equal(await page.evaluate(() => window.HA.log.api.filter((c) => c.method === "GET").length), 1, "the script is checked once per page");
console.log("ok - helpers created on the first water added");


// 3. a user who is not an administrator, before the setup: a note, nothing created
await page.evaluate(() => { window.makeHA("it", { admin: false }); window.mount({}); });
await settle();
await page.evaluate(() => window.card.shadowRoot.querySelector(".pb").click());
await page.waitForFunction(() => !window.card.shadowRoot.getElementById("note").hidden);
assert.match(await q("#note"), /^Per iniziare un amministratore aggiunge acqua una volta/);
assert.deepEqual(await page.evaluate(() => [window.HA.log.ws.length, window.HA.log.api.length, window.HA.log.services.length]), [0, 0, 0]);
console.log("ok - a user who is not an administrator");

// 4. after the setup: total, detail of the sources, undo
await page.evaluate(() => { const ha = window.makeHA("en", { admin: false }); ha.helpers(1250, 500, 250); window.mount({}); });
await settle();
assert.equal(await q("#v"), "1.25 L");
assert.equal(await q("#chip"), "63%");
assert.equal(await q("#rem"), "0.75 L to go");
assert.equal(await q("#msg"), "Past halfway, great!");
assert.equal(await hidden("#src"), false);
assert.equal(await q("#src"), "including 750 mL from the app and 500 mL added here");
assert.equal(await hidden("#undo"), false);
assert.equal(await q("#ulbl"), "Undo last (+250 mL)");
await page.evaluate(() => window.card.shadowRoot.getElementById("ubtn").click());
await page.waitForFunction(() => window.HA.log.services.length === 1);
await page.waitForFunction(() => window.card.shadowRoot.getElementById("toast").textContent !== "");
assert.equal(await q("#toast"), "-250 mL");
await page.evaluate(() => window.card.shadowRoot.querySelector('.pb[data-ml="1000"]').click());
await page.waitForFunction(() => window.HA.log.services.length === 2);
assert.deepEqual(await page.evaluate(() => window.HA.log.services[1]), ["script", "hydration_log_water", { amount: 1000 }],
  "a user who is not an administrator adds water once the helpers exist");
assert.equal(await page.evaluate(() => window.HA.log.ws.length + window.HA.log.api.length), 0);
// a new state from Home Assistant updates the card in place
await page.evaluate(() => { window.HA.set("sensor.hydration_today", 2250, { unit_of_measurement: "mL" }); window.HA.push(); });
await settle();
assert.equal(await q("#chip"), "113%");
assert.equal(await q("#rem"), "goal exceeded by 0.25 L");
assert.equal(await q("#msg"), "Goal reached, top hydration!");
assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById("chip").className), "chip done");
console.log("ok - total, sources and undo");

// 5. more info, keyboard, Italian, options
await page.evaluate(() => window.card.shadowRoot.getElementById("wrap").click());
await page.evaluate(() => window.card.shadowRoot.getElementById("wrap").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" })));
assert.deepEqual(await page.evaluate(() => window.HA.log.more), ["sensor.hydration_today", "sensor.hydration_today"]);
await page.evaluate(() => { const ha = window.makeHA("it", {}); ha.helpers(1250, 500, 0);
  window.mount({ target: 2500, show_buttons: false, title: "Acqua", preset1_name: "X" }); });
await settle();
assert.equal(await q(".htitle"), "Acqua");
assert.equal(await q("#hsub"), "obiettivo 2,50 L");
assert.equal(await q("#v"), "1,25 L");
assert.equal(await q("#rem"), "ne mancano 1,25 L");
assert.equal(await q("#msg"), "Oltre metà, grande!");
assert.equal(await q("#cupcap"), "5 su 10 bicchieri da 250 mL");
assert.equal(await page.evaluate(() => window.card.shadowRoot.querySelector(".add")), null, "no quick buttons");
// an explicit total sensor that is unavailable
await page.evaluate(() => { const ha = window.makeHA("en", {}); ha.set("sensor.mine", "unavailable", {}); window.mount({ entity: "sensor.mine" }); });
await settle();
assert.equal(await q("#v"), "--");
assert.equal(await q("#chip"), "--%");
assert.equal(await q("#rem"), "sensor not available");
assert.equal(await hidden("#cups"), true);
// no hydration sensor of the app and no helpers yet: nothing drunk yet
await page.evaluate(() => { window.makeHA("en", { phone: false }); window.mount({}); });
await settle();
assert.equal(await q("#v"), "0.00 L");
assert.equal(await q("#msg"), "Empty glass: let's start!");
console.log("ok - more info, Italian and options");

// 6. editor: helpers panel, creation, a new sensor of the app
const hp = (sel) => page.evaluate((s) => {
  const el = window.editor.querySelector(s);
  return el ? { text: el.textContent, hidden: el.hidden } : null;
}, sel);
await page.evaluate(() => { window.makeHA("en", { admin: true }); window.mountEditor({ type: "custom:hydration-card" }); });
await page.waitForFunction(() => window.editor.querySelector(".hyc-hp button"), null, { timeout: 5000 });
assert.equal((await hp(".hyc-hp-t")).text, "Helpers in Home Assistant");
assert.match((await hp(".hyc-hp-s")).text, /^0 of 5 helpers found: the missing ones are created/);
assert.equal((await hp(".hyc-hp button")).text, "Create now");
assert.equal((await hp(".hyc-hp button")).hidden, false);
const data = await page.evaluate(() => window.editor.querySelector("ha-form").data);
assert.equal(data.source_entity, "sensor.phone_daily_hydration", "the form shows the sensor found");
assert.equal(data.preset1_name, "Glass");
assert.equal(data.entity, undefined, "no helper yet");
await page.evaluate(() => window.editor.querySelector(".hyc-hp button").click());
await page.waitForFunction(() => /^Done:/.test(window.editor.querySelector(".hyc-hp-s").textContent), null, { timeout: 15000 });
assert.equal((await hp(".hyc-hp-s")).text, "Done: 5 created, 0 already present.");
assert.equal(await page.evaluate(() => window.HA.log.configs.length), 0, "the card configuration does not change");
// the form data sent back unchanged keeps a clean configuration
await page.evaluate(() => {
  const f = window.editor.querySelector("ha-form");
  f.dispatchEvent(new CustomEvent("value-changed", { detail: { value: Object.assign({}, f.data, { target: 2500 }) } }));
});
assert.deepEqual(await page.evaluate(() => window.HA.log.configs), [{ type: "custom:hydration-card", target: 2500 }]);
// another sensor of the app: the total is updated through the options flow
await page.evaluate(() => { const ha = window.makeHA("en", { admin: true }); ha.helpers(750, 0, 0); window.mountEditor({ type: "custom:hydration-card" }); });
await page.waitForFunction(() => window.editor.querySelector(".hyc-hp-s"), null, { timeout: 5000 });
assert.equal((await hp(".hyc-hp-s")).text, "Ready: 5 of 5 helpers found.");
assert.equal((await hp(".hyc-hp button")).hidden, true);
await page.evaluate(() => {
  const f = window.editor.querySelector("ha-form");
  f.dispatchEvent(new CustomEvent("value-changed", { detail: { value: Object.assign({}, f.data, { source_entity: "sensor.water_meter" }) } }));
});
await page.waitForFunction(() => /now adds/.test(window.editor.querySelector(".hyc-hp-s").textContent), null, { timeout: 5000 });
const r6 = await page.evaluate(() => window.HA.log);
assert.deepEqual(r6.configs, [{ type: "custom:hydration-card", source_entity: "sensor.water_meter" }]);
const posts6 = r6.api.filter((c) => c.method === "POST");
assert.equal(posts6[0].data.handler, "entry_total");
assert.match(posts6[1].data.state, /sensor\.water_meter/);
assert.equal((await hp(".hyc-hp-s")).text, "The total of the day now adds Water meter.");
// not an administrator: no button
await page.evaluate(() => { window.makeHA("it", { admin: false }); window.mountEditor({ type: "custom:hydration-card" }); });
await page.waitForFunction(() => window.editor.querySelector(".hyc-hp button"), null, { timeout: 5000 });
assert.equal((await hp(".hyc-hp button")).hidden, true);
assert.equal((await hp(".hyc-hp-s")).text, "Solo un amministratore può creare gli helper.");
console.log("ok - editor");

// 6b. texts with non-ASCII letters are shown exactly as given
const INTL = "Acqua äöüß ÄÖÜ — perché è già così";
await page.evaluate((t) => { const ha = window.makeHA("it", {}); ha.helpers(1250, 500, 0); window.mount({ title: t }); }, INTL);
await settle();
assert.equal(await q(".htitle"), INTL);
const SENSOR = "Bevande äöüß ÄÖÜ però più";
await page.evaluate((n) => {
  const ha = window.makeHA("it", { admin: true });
  ha.helpers(750, 0, 0);
  ha.set("sensor.bevande", 300, { unit_of_measurement: "mL", friendly_name: n }, { device_id: "x" });
  window.mountEditor({ type: "custom:hydration-card" });
}, SENSOR);
await page.waitForFunction(() => window.editor.querySelector(".hyc-hp-s"), null, { timeout: 5000 });
await page.evaluate(() => {
  const f = window.editor.querySelector("ha-form");
  f.dispatchEvent(new CustomEvent("value-changed", { detail: { value: Object.assign({}, f.data, { source_entity: "sensor.bevande" }) } }));
});
await page.waitForFunction(() => /ora somma/.test(window.editor.querySelector(".hyc-hp-s").textContent), null, { timeout: 5000 });
assert.equal((await hp(".hyc-hp-s")).text, "Il totale del giorno ora somma " + SENSOR + ".");
console.log("ok - non-ASCII texts shown as given");

// 7. a script of 1.0.0 (one variables step, keys reordered) is repaired before its first use
// (a fresh page: the check runs once per page)
await page.goto("about:blank");
await page.setContent(STUBS);
await page.addScriptTag({ path: CARD });
await page.evaluate(() => {
  const ha = window.makeHA("en", { admin: true });
  ha.helpers(1250, 500, 250);
  ha.scriptConfig = { alias: "Hydration log water", description: "Created by the Hydration Card. Old.", mode: "queued", sequence: [
    { variables: { change: "{{ (0 - last) if undo_last else (amount | default(0) | float(0)) }}",
      current: "{{ states('input_number.hydration_logged_today') | float(0) }}",
      last: "{{ states('input_number.hydration_last_amount') | float(0) }}",
      total: "{{ [0, [10000, current + change] | min] | max }}", undo_last: "{{ undo | default(false) | bool(false) }}" } },
    { action: "input_number.set_value", target: { entity_id: "input_number.hydration_logged_today" }, data: { value: "{{ total }}" } },
    { action: "input_number.set_value", target: { entity_id: "input_number.hydration_last_amount" }, data: { value: "x" } }] };
  window.mount({});
});
await settle();
await page.evaluate(() => window.card.shadowRoot.getElementById("ubtn").click());
await page.waitForFunction(() => window.HA.log.services.length === 1);
const r2b = await page.evaluate(() => window.HA.log.api);
assert.deepEqual(r2b.map((c) => c.method + " " + c.path), ["GET config/script/config/hydration_log_water", "POST config/script/config/hydration_log_water"]);
assert.equal(r2b[1].data.alias, "Hydration log water");
assert.deepEqual(r2b[1].data.sequence.slice(0, 3).map((x) => Object.keys(x.variables)), [["current", "last", "undo_last"], ["change"], ["total"]]);
// an administrator who opens the editor afterwards is told
await page.evaluate(() => window.mountEditor({ type: "custom:hydration-card" }));
await page.waitForFunction(() => /was updated/.test((window.editor.querySelector(".hyc-hp-s") || {}).textContent || ""), null, { timeout: 5000 });
assert.equal(await page.evaluate(() => window.HA.log.api.filter((c) => c.method === "GET").length), 1, "checked once per page");
console.log("ok - a script of 1.0.0 is repaired");

assert.deepEqual(errors, [], "no page errors");
await browser.close();
console.log("all end-to-end tests passed");
