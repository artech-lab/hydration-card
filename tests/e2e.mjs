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
        if (msg.type === "search/related") return { automation: ha.reset ? [ha.reset] : [] };
        if (msg.type === "automation/config") return { config: { description: "Created by the Hydration Card. Reset." } };
        if (msg.type === "config/entity_registry/get") return registry.find((e) => e.entity_id === msg.entity_id) || null;
        if (msg.type === "recorder/statistics_during_period") {
          if (!ha.stats) throw { code: "unknown_command", message: "no recorder" };
          return { [msg.statistic_ids[0]]: ha.stats };
        }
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
        if (method === "DELETE") return {};
        if (path === "config/config_entries/options/flow") return { type: "form", flow_id: "o1", step_id: "sensor",
          data_schema: [{ name: "state", description: { suggested_value: ha.template } }] };
        if (path === "config/config_entries/options/flow/o1") ha.template = data.state;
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
const page = await browser.newPage({ timezoneId: "UTC" });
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
/* Requests that change the configuration of Home Assistant. Opening the options
   of the total to read them, and closing them, is not one. */
const writes = () => page.evaluate(() => window.HA.log.ws.filter((m) => !/(list|get|statistics_during_period|search\/related|automation\/config)$/.test(m.type)).map((m) => m.type)
  .concat(window.HA.log.api.filter((c) => c.method === "POST" && c.path !== "config/config_entries/options/flow").map((c) => c.path)));
const setup = () => page.evaluate(() => {
  const r = window.card.shadowRoot;
  return { hidden: r.getElementById("setup").hidden, text: r.getElementById("setupt").textContent, button: r.getElementById("setupb").textContent };
});

// 1. zero configuration, before the helpers exist: the water of the app
await page.evaluate(() => { window.makeHA("en", { admin: true }); window.mount({ layout: "classic" }); });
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
  ["Sip+150 mL", "Glass+250 mL", "Bottle+500 mL", "Big bottle+750 mL"]);
assert.equal(await page.evaluate(() => window.card.shadowRoot.querySelectorAll(".cups ha-icon.full").length), 3);
assert.deepEqual(await writes(), [], "nothing created by just showing the card");
assert.deepEqual(await setup(), { hidden: false, button: "Create helpers", text: "Missing in Home Assistant: Hydration logged today, " +
  "Hydration last amount, Hydration today, Hydration log water, Hydration daily reset. The card can create what is missing." });
console.log("ok - zero configuration before the setup");

// 2. a tap never creates anything; the button of the notice does
await page.evaluate(() => window.card.shadowRoot.querySelector('.pb[data-ml="250"]').click());
await settle();
assert.deepEqual(await writes(), [], "nothing created by a tap on a water button");
assert.equal(await page.evaluate(() => window.HA.log.services.length), 0);
assert.equal(await q("#note"), "Nothing was added: create the helpers first.");
assert.equal(await q("#v"), "0.75 L", "the total does not pretend that water was added");
await page.evaluate(() => window.card.shadowRoot.getElementById("setupb").click());
await page.waitForFunction(() => window.card.shadowRoot.getElementById("setup").hidden, null, { timeout: 15000 });
assert.equal(await page.evaluate(() => window.HA.log.services.length), 0, "creating the helpers adds no water");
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
// a helper deleted later is not brought back by a tap
await page.evaluate(() => { delete window.HA.states["automation.hydration_daily_reset"]; window.HA.push(); });
await settle();
assert.match((await setup()).text, /^Missing in Home Assistant: Hydration daily reset\./);
await page.evaluate(() => window.card.shadowRoot.querySelector('.pb[data-ml="150"]').click());
await page.waitForFunction(() => window.HA.log.services.length === 3);
assert.equal(await page.evaluate(() => window.HA.log.api.filter((c) => c.method === "POST").length), 5, "water added, nothing created");
console.log("ok - helpers created only by the button");

// 2b. a script and an automation whose name and entity id were changed: found, the script called with its own service
await page.evaluate(() => {
  const ha = window.makeHA("en", { admin: true });
  ha.helpers(1250, 500, 250);
  delete ha.states["script.hydration_log_water"];
  ha.set("script.my_water", "off", { friendly_name: "My water" }, { platform: "script" });
  ha.registry.push({ entity_id: "script.my_water", platform: "script", unique_id: "hydration_log_water" });
  delete ha.states["automation.hydration_daily_reset"];
  ha.set("automation.midnight", "on", { friendly_name: "Midnight" });
  ha.reset = "automation.midnight";
  window.mount({ layout: "classic" });
});
await settle();
assert.equal((await setup()).hidden, true, "nothing is missing");
await page.evaluate(() => window.card.shadowRoot.querySelector('.pb[data-ml="250"]').click());
await page.waitForFunction(() => window.HA.log.services.length === 1);
assert.deepEqual(await page.evaluate(() => window.HA.log.services), [["script", "hydration_log_water", { amount: 250 }]]);
assert.deepEqual(await writes(), []);
console.log("ok - a renamed script and a renamed automation");


// 3. a user who is not an administrator, before the setup: a note, nothing created
await page.evaluate(() => { window.makeHA("it", { admin: false }); window.mount({ layout: "classic" }); });
await settle();
await page.evaluate(() => window.card.shadowRoot.querySelector(".pb").click());
await page.waitForFunction(() => !window.card.shadowRoot.getElementById("note").hidden);
assert.match(await q("#note"), /^Per iniziare un amministratore preme "Crea helper"/);
assert.equal((await setup()).hidden, true, "no button for a user who cannot use it");
assert.deepEqual(await page.evaluate(() => [window.HA.log.ws.length, window.HA.log.api.length, window.HA.log.services.length]), [0, 0, 0]);
console.log("ok - a user who is not an administrator");

// 4. after the setup: total, detail of the sources, undo
await page.evaluate(() => { const ha = window.makeHA("en", { admin: false }); ha.helpers(1250, 500, 250); window.mount({ layout: "classic" }); });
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
await page.evaluate(() => window.card.shadowRoot.querySelector('.pb[data-ml="750"]').click());
await page.waitForFunction(() => window.HA.log.services.length === 2);
assert.deepEqual(await page.evaluate(() => window.HA.log.services[1]), ["script", "hydration_log_water", { amount: 750 }],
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
  window.mount({ layout: "classic", target: 2500, show_buttons: false, title: "Acqua", preset1_name: "X" }); });
await settle();
assert.equal(await q(".htitle"), "Acqua");
assert.equal(await q("#hsub"), "obiettivo 2,50 L");
assert.equal(await q("#v"), "1,25 L");
assert.equal(await q("#rem"), "ne mancano 1,25 L");
assert.equal(await q("#msg"), "Oltre metà, grande!");
assert.equal(await q("#cupcap"), "5 su 10 bicchieri da 250 mL");
assert.equal(await page.evaluate(() => window.card.shadowRoot.querySelector(".add")), null, "no quick buttons");
// an explicit total sensor that is unavailable
await page.evaluate(() => { const ha = window.makeHA("en", {}); ha.set("sensor.mine", "unavailable", {}); window.mount({ layout: "classic", entity: "sensor.mine" }); });
await settle();
assert.equal(await q("#v"), "--");
assert.equal(await q("#chip"), "--%");
assert.equal(await q("#rem"), "sensor not available");
assert.equal(await hidden("#cups"), true);
// no hydration sensor of the app and no helpers yet: nothing drunk yet
await page.evaluate(() => { window.makeHA("en", { phone: false }); window.mount({ layout: "classic" }); });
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
await page.waitForFunction(() => window.editor.querySelector(".hyc-hp-row button"), null, { timeout: 5000 });
assert.equal((await hp(".hyc-hp-t")).text, "Helpers in Home Assistant");
assert.match((await hp(".hyc-hp-s")).text, /^0 of 5 helpers found\.$/);
assert.equal((await hp(".hyc-hp-row button")).text, "Create now");
assert.equal((await hp(".hyc-hp-row button")).hidden, false);
const data = await page.evaluate(() => window.editor.querySelector("ha-form").data);
assert.equal(data.source_entity, "sensor.phone_daily_hydration", "the form shows the sensor found");
assert.equal(data.preset1_name, "Sip");
assert.equal(data.layout, "body");
assert.equal(data.primary_preset, "2", "the select gets a string");
assert.equal(data.entity, undefined, "no helper yet");
await page.evaluate(() => window.editor.querySelector(".hyc-hp-row button").click());
await page.waitForFunction(() => /^Done:/.test(window.editor.querySelector(".hyc-hp-s").textContent), null, { timeout: 15000 });
assert.equal((await hp(".hyc-hp-s")).text, "Done: 5 created, 0 already present.");
assert.equal(await page.evaluate(() => window.HA.log.configs.length), 0, "the card configuration does not change");
// the form data sent back unchanged keeps a clean configuration
await page.evaluate(() => {
  const f = window.editor.querySelector("ha-form");
  f.dispatchEvent(new CustomEvent("value-changed", { detail: { value: Object.assign({}, f.data, { target: 2500 }) } }));
});
assert.deepEqual(await page.evaluate(() => window.HA.log.configs), [{ type: "custom:hydration-card", target: 2500 }]);
// another sensor of the app: the total is updated only by its button
const TPL = await page.evaluate(() => hycTotalTemplate("sensor.phone_daily_hydration", "input_number.hydration_logged_today"));
await page.evaluate((t) => { const ha = window.makeHA("en", { admin: true }); ha.helpers(750, 0, 0); ha.template = t; window.mountEditor({ type: "custom:hydration-card" }); }, TPL);
await page.waitForFunction(() => window.editor.querySelector(".hyc-hp-s"), null, { timeout: 5000 });
await settle();
assert.equal((await hp(".hyc-hp-total")).hidden, true, "the total already adds the sensor of the app");
assert.equal((await hp(".hyc-hp-s")).text, "Ready: 5 of 5 helpers found.");
assert.equal((await hp(".hyc-hp-row button")).hidden, true);
await page.evaluate(() => {
  const f = window.editor.querySelector("ha-form");
  f.dispatchEvent(new CustomEvent("value-changed", { detail: { value: Object.assign({}, f.data, { source_entity: "sensor.water_meter" }) } }));
});
await settle();
assert.deepEqual(await writes(), [], "picking a sensor changes nothing in Home Assistant");
const NEED = "Hydration today (sensor.hydration_today) does not add Water meter yet. The update replaces its template.";
assert.deepEqual([(await hp(".hyc-hp-total")).hidden, (await hp(".hyc-hp-total span")).text, (await hp(".hyc-hp-total button")).text],
  [false, NEED, "Update total sensor"]);
// saved without the update: the notice is back when the editor is opened again
await page.evaluate(() => window.mountEditor({ type: "custom:hydration-card", source_entity: "sensor.water_meter" }));
await page.waitForFunction(() => { const n = window.editor.querySelector(".hyc-hp-total"); return n && !n.hidden; }, null, { timeout: 5000 });
assert.deepEqual(await writes(), []);
await page.evaluate(() => window.editor.querySelector(".hyc-hp-total button").click());
await page.waitForFunction(() => /now adds/.test(window.editor.querySelector(".hyc-hp-s").textContent), null, { timeout: 5000 });
const r6 = await page.evaluate(() => window.HA.log);
assert.deepEqual(r6.configs, [{ type: "custom:hydration-card", source_entity: "sensor.water_meter" }]);
assert.deepEqual(await writes(), ["config/config_entries/options/flow/o1"]);
const posts6 = r6.api.filter((c) => c.method === "POST");
assert.equal(posts6[0].data.handler, "entry_total");
assert.match(posts6[posts6.length - 1].data.state, /sensor\.water_meter/);
assert.equal((await hp(".hyc-hp-total")).hidden, true);
assert.equal((await hp(".hyc-hp-s")).text, "The total of the day now adds Water meter.");
// not an administrator: no button
await page.evaluate(() => { window.makeHA("it", { admin: false }); window.mountEditor({ type: "custom:hydration-card" }); });
await page.waitForFunction(() => window.editor.querySelector(".hyc-hp-row button"), null, { timeout: 5000 });
assert.equal((await hp(".hyc-hp-row button")).hidden, true);
assert.equal((await hp(".hyc-hp-s")).text, "Solo un amministratore può creare gli helper.");
console.log("ok - editor");

// 6b. texts with non-ASCII letters are shown exactly as given
const INTL = "Acqua äöüß ÄÖÜ — perché è già così";
await page.evaluate((t) => { const ha = window.makeHA("it", {}); ha.helpers(1250, 500, 0); window.mount({ layout: "classic", title: t }); }, INTL);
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
await page.waitForFunction(() => !window.editor.querySelector(".hyc-hp-total").hidden, null, { timeout: 5000 });
await page.evaluate(() => window.editor.querySelector(".hyc-hp-total button").click());
await page.waitForFunction(() => /ora somma/.test(window.editor.querySelector(".hyc-hp-s").textContent), null, { timeout: 5000 });
assert.equal((await hp(".hyc-hp-s")).text, "Il totale del giorno ora somma " + SENSOR + ".");
console.log("ok - non-ASCII texts shown as given");

// 6c. markup in the configuration or in the attributes of an entity stays text
const BAD = '"><img src=x onerror="window.pwned=1"><b>';
for (const layout of ["body", "classic"]) {
  await page.evaluate(([bad, layout]) => {
    const ha = window.makeHA("en", { admin: true });
    ha.helpers(1250, 500, 250);
    for (const id of ["sensor.phone_daily_hydration", "sensor.hydration_today", "input_number.hydration_logged_today"]) {
      Object.assign(ha.states[id].attributes, { friendly_name: bad, unit_of_measurement: bad });
    }
    window.mount({ layout, title: bad, icon: bad, color: bad, preset1_name: bad, preset1_icon: bad });
  }, [BAD, layout]);
  await settle();
  assert.equal(await page.evaluate(() => window.card.shadowRoot.querySelectorAll("img, b").length), 0, layout);
}
await page.evaluate((bad) => {
  const ha = window.makeHA("en", { admin: true });
  ha.helpers(1250, 500, 250);
  ha.states["sensor.hydration_today"].attributes.friendly_name = bad;
  ha.set("sensor.other", 1, { unit_of_measurement: "mL", friendly_name: bad });
  window.mountEditor({ type: "custom:hydration-card", source_entity: "sensor.other" });
  window.editor._srcChanged = true;
}, BAD);
await page.waitForFunction(() => { const n = window.editor.querySelector(".hyc-hp-total"); return n && !n.hidden; }, null, { timeout: 5000 });
assert.equal(await page.evaluate(() => window.editor.querySelectorAll("img, b").length), 0, "editor");
assert.equal(await page.evaluate(() => window.pwned), undefined);
console.log("ok - markup is never interpreted");

// 7. a script of 1.0.0 (one variables step, keys reordered) is updated only by the button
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
  window.mount({ layout: "classic" });
});
await settle();
assert.deepEqual([(await setup()).hidden, (await setup()).button], [false, "Update script"]);
assert.match((await setup()).text, /^The script script\.hydration_log_water was made by an earlier version/);
await page.evaluate(() => window.card.shadowRoot.getElementById("ubtn").click());
await page.waitForFunction(() => window.HA.log.services.length === 1);
await page.evaluate(() => { window.mountEditor({ type: "custom:hydration-card" }); });
await page.waitForFunction(() => { const n = window.editor.querySelector(".hyc-hp-script"); return n && !n.hidden; }, null, { timeout: 5000 });
assert.deepEqual(await writes(), [], "neither a tap nor the editor rewrites the script");
await page.evaluate(() => window.editor.querySelector(".hyc-hp-script button").click());
await page.waitForFunction(() => /was updated/.test(window.editor.querySelector(".hyc-hp-s").textContent), null, { timeout: 5000 });
assert.equal((await hp(".hyc-hp-script")).hidden, true);
const r2b = await page.evaluate(() => window.HA.log.api.filter((c) => c.method === "POST" && /script/.test(c.path)));
assert.deepEqual(r2b.map((c) => c.path), ["config/script/config/hydration_log_water"]);
assert.equal(r2b[0].data.alias, "Hydration log water");
assert.deepEqual(r2b[0].data.sequence.slice(0, 3).map((x) => Object.keys(x.variables)), [["current", "last", "undo_last"], ["change"], ["total"]]);
await page.evaluate(() => window.mount({ layout: "classic" }));
await settle();
assert.equal((await setup()).hidden, true, "no notice after the update");
console.log("ok - a script of 1.0.0 is updated by the button");

// 8. the body layout, at a fixed time: 13:00 UTC, default schedule 07:00-23:00, goal 2.5 L
await page.clock.setFixedTime(new Date("2026-06-15T13:00:00Z"));
const sp = (t) => (t == null ? t : t.replace(/\s+/g, " "));
const day = 86400000, today = Date.parse("2026-06-15T00:00:00Z");
const STATS = [5, 4, 3, 2, 1].map((i) => ({ start: today - i * day, end: today - (i - 1) * day, max: i === 5 ? 1800 : 2600 }));
const body = (lang, total, last, cfg, opts) => page.evaluate(([lang, total, last, cfg, opts, stats]) => {
  const ha = window.makeHA(lang, Object.assign({ admin: false }, opts));
  ha.helpers(total, 500, last);
  ha.stats = opts && opts.noStats ? null : stats;
  window.mount(Object.assign({ target: 2500 }, cfg));
}, [lang, total, last, cfg || {}, opts || {}, STATS]);
const zone = (k) => page.evaluate((k) => {
  const z = window.card.shadowRoot.querySelector('.zone[data-z="' + k + '"]');
  return { on: z.classList.contains("on"), sub: z.querySelector(".zs").textContent, check: !z.querySelector("ha-icon").hidden,
    dot: window.card.shadowRoot.querySelector('.dot[data-z="' + k + '"]').classList.contains("on") };
}, k);
await body("en", 1250, 250);
await settle();
assert.equal(await q(".bt"), "Hydration");
assert.equal(await q("#streakt"), "4-day streak");
assert.equal(await hidden("#streak"), false);
assert.equal(await q("#v"), "1.25 L");
assert.equal(await q("#of"), "of 2.50 L · 50%");
assert.equal(await q("#msg"), "Past halfway, it shows!");
assert.equal(await q("#sub"), "5 glasses to go · on track with today's pace");
assert.equal(await q(".bnote"), "Schedule: a glass when you wake up, then spread out until 2 h before bed.");
assert.deepEqual(await zone("muscles"), { on: true, sub: "reached", check: true, dot: true });
const mind = await zone("mind");
assert.deepEqual([mind.on, sp(mind.sub), mind.check, mind.dot], [false, "2.50 L by 9:00 PM", false, false]);
assert.equal(sp((await zone("energy")).sub), "1.50 L by 3:00 PM");
const b8 = await page.evaluate(() => {
  const r = window.card.shadowRoot;
  return { water: r.getElementById("water").style.transform, fig: r.getElementById("fig").getAttribute("aria-label"),
    btns: [...r.querySelectorAll(".bp")].map((b) => b.textContent + (b.classList.contains("main") ? "*" : "")),
    undo: [r.getElementById("ubtn").disabled, r.getElementById("ubtn").getAttribute("aria-label")],
    links: [...r.querySelectorAll("#links path")].map((p) => p.getAttribute("class")),
    color: r.querySelector("ha-card").style.getPropertyValue("--hyc-water"),
    grid: window.card.getGridOptions(), stats: window.HA.log.ws.filter((m) => m.type === "recorder/statistics_during_period") };
});
assert.equal(b8.water, "translateY(134px)", "level: 256 - (256 - 12) * 0.5");
assert.deepEqual(await page.evaluate(() => { const r = window.card.shadowRoot;
  return [r.querySelector(".glow .water").style.transform, r.querySelectorAll(".glow .wv, .glow .bub").length]; }),
  ["translateY(134px)", 0], "the glow follows the level and has nothing animated inside");
assert.equal(b8.fig, "1.25 L of 2.50 L. Tap to add 250 mL");
assert.deepEqual(b8.btns, ["+150Sip", "+250Glass*", "+500Bottle", "+750Big bottle"]);
assert.deepEqual(b8.undo, [false, "Undo last addition (+250 mL)"]);
assert.deepEqual(b8.links, ["", "", "on"], "a solid curve for the zone reached");
assert.equal(b8.color, "var(--info-color, #03a9f4)");
assert.deepEqual(b8.grid, { columns: 12, rows: "auto", min_columns: 6 });
assert.equal(b8.stats.length, 1);
assert.deepEqual([b8.stats[0].statistic_ids, b8.stats[0].period, b8.stats[0].types, b8.stats[0].units],
  [["sensor.hydration_today"], "day", ["max"], { volume: "mL" }]);
assert.equal(Date.parse(b8.stats[0].end_time) - Date.parse(b8.stats[0].start_time), 60 * day);
// new states do not read the statistics again
for (let i = 0; i < 3; i++) await page.evaluate((v) => { window.HA.set("sensor.hydration_today", v, { unit_of_measurement: "mL" }); window.HA.push(); }, 1300 + i * 10);
await settle();
assert.equal(await page.evaluate(() => window.HA.log.ws.filter((m) => m.type === "recorder/statistics_during_period").length), 1);
console.log("ok - body layout: figure, zones, schedule, streak");

// tap on the figure and on a zone label: the main amount; the total: details; undo
await page.evaluate(() => window.card.shadowRoot.getElementById("fig").click());
await page.waitForFunction(() => window.HA.log.services.length === 1);
await page.waitForFunction(() => window.card.shadowRoot.getElementById("toast").textContent !== "");
assert.deepEqual(await page.evaluate(() => window.HA.log.services[0]), ["script", "hydration_log_water", { amount: 250 }]);
assert.equal(await q("#toast"), "+250 mL");
await page.waitForTimeout(200);
await page.evaluate(() => window.card.shadowRoot.querySelector('.zone[data-z="mind"] .zs').click());
await page.waitForFunction(() => window.HA.log.services.length === 2);
await page.waitForTimeout(50);
await page.evaluate(() => window.card.shadowRoot.querySelector('.bp[data-ml="500"]').click());
await page.waitForFunction(() => window.HA.log.services.length === 3);
assert.deepEqual(await page.evaluate(() => window.HA.log.services[2]), ["script", "hydration_log_water", { amount: 500 }]);
await page.waitForTimeout(50);
await page.evaluate(() => window.card.shadowRoot.getElementById("ubtn").click());
await page.waitForFunction(() => window.HA.log.services.length === 4);
assert.deepEqual(await page.evaluate(() => window.HA.log.services[3]), ["script", "hydration_log_water", { undo: true }]);
await page.evaluate(() => window.card.shadowRoot.getElementById("valbox").click());
assert.deepEqual(await page.evaluate(() => window.HA.log.more), ["sensor.hydration_today"]);
// press and hold the figure for 500 ms: details, nothing added
await page.evaluate(() => window.card.shadowRoot.getElementById("fig").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 })));
await page.waitForTimeout(650);
await page.evaluate(() => { const f = window.card.shadowRoot.getElementById("fig"); f.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })); f.click(); });
await settle();
assert.deepEqual(await page.evaluate(() => [window.HA.log.more.length, window.HA.log.services.length]), [2, 4]);
// one vibration for each press, none for the answer, late or wrong
const haptics = await page.evaluate(async () => {
  const got = [];
  const on = (ev) => got.push(ev.detail);
  window.addEventListener("haptic", on);
  const h = window.card._h;
  const orig = h.callService;
  const r = window.card.shadowRoot;
  const tap = async (sel, call) => {
    got.length = 0;
    h.callService = call;
    r.querySelector(sel).click();
    await new Promise((res) => setTimeout(res, 150));
    return got.slice();
  };
  const late = () => new Promise((res) => setTimeout(res, 60));
  const out = { add: await tap('.bp[data-ml="250"]', late), undo: await tap("#ubtn", late),
    error: await tap('.bp[data-ml="250"]', async () => { throw new Error("no"); }) };
  h.callService = orig;
  window.removeEventListener("haptic", on);
  return out;
});
assert.deepEqual(haptics, { add: ["light"], undo: ["light"], error: ["light"] });
// quick taps while Home Assistant is slow: none is lost, one call at a time, in order
const quick = await page.evaluate(async () => {
  const h = window.card._h;
  const orig = h.callService;
  let running = 0;
  let most = 0;
  h.callService = async (...args) => {
    running += 1;
    most = Math.max(most, running);
    await new Promise((r) => setTimeout(r, 80));
    await orig(...args);
    running -= 1;
  };
  const r = window.card.shadowRoot;
  r.querySelector('.bp[data-ml="250"]').click();
  r.querySelector('.bp[data-ml="250"]').click();
  r.getElementById("fig").click();
  r.getElementById("ubtn").click();
  const end = Date.now() + 3000;
  while (window.HA.log.services.length < 8 && Date.now() < end) await new Promise((res) => setTimeout(res, 20));
  h.callService = orig;
  return { most, calls: window.HA.log.services.slice(4).map((s) => s[2]) };
});
assert.deepEqual(quick, { most: 1, calls: [{ amount: 250 }, { amount: 250 }, { amount: 250 }, { undo: true }] });
// a tap is shown before Home Assistant answers, then the states take over
const instant = await page.evaluate(async () => {
  const h = window.card._h;
  const orig = h.callService;
  let release;
  h.callService = (...args) => new Promise((r) => { release = () => orig(...args).then(r); });
  const r = window.card.shadowRoot;
  const before = r.getElementById("v").textContent;
  r.querySelector('.bp[data-ml="500"]').click();
  const during = r.getElementById("v").textContent;
  const undoOn = !r.getElementById("ubtn").disabled;
  await new Promise((res) => setTimeout(res, 30));
  release();
  h.callService = orig;
  return { before, during, undoOn };
});
assert.notEqual(instant.during, instant.before, "the total changes at the tap");
assert.ok(instant.undoOn, "undo is ready at once");
// without a connection the tap waits, then gives up and shows the real total again
const offline = await page.evaluate(async () => {
  const h = window.card._h;
  const r = window.card.shadowRoot;
  await new Promise((res) => setTimeout(res, 3200));
  const real = r.getElementById("v").textContent;
  const n = window.HA.log.services.length;
  h.connected = false;
  r.querySelector('.bp[data-ml="250"]').click();
  await new Promise((res) => setTimeout(res, 50));
  const note = r.getElementById("note").textContent;
  h.connected = true;
  const end = Date.now() + 2000;
  while (window.HA.log.services.length === n && Date.now() < end) await new Promise((res) => setTimeout(res, 20));
  return { real, note, sent: window.HA.log.services.length - n };
});
assert.equal(offline.note, "Waiting for the connection to Home Assistant...");
assert.equal(offline.sent, 1, "sent once the connection is back");
// keyboard: the figure and the total are real buttons
assert.deepEqual(await page.evaluate(() => [...window.card.shadowRoot.querySelectorAll("button")].slice(0, 2).map((b) => b.id)), ["fig", "valbox"]);
console.log("ok - body layout: tap, hold, buttons and undo");

// Italian, woman, goal exceeded: every zone reached, streak with today
await body("it", 2600, 0, { figure: "woman", title: "Acqua" });
await settle();
assert.equal(await q(".bt"), "Acqua");
assert.equal(await q("#streakt"), "5 giorni di fila");
assert.equal(await q("#of"), "di 2,50 L · 104%");
assert.equal(await q("#msg"), "Pieno fino alla testa!");
assert.equal(await q("#sub"), "obiettivo superato di 0,10 L");
for (const k of ["mind", "energy", "muscles"]) assert.deepEqual(await zone(k), { on: true, sub: "raggiunto", check: true, dot: true });
assert.deepEqual(await page.evaluate(() => [window.card.shadowRoot.getElementById("water").style.transform,
  window.card.shadowRoot.getElementById("ubtn").disabled, window.card.shadowRoot.getElementById("ubtn").getAttribute("aria-label"),
  window.card.shadowRoot.getElementById("fig").getAttribute("aria-label")]),
  ["translateY(30.1px)", true, "Niente da annullare", "2,60 L di 2,50 L. Tocca per aggiungere 250 mL"]);
assert.equal(await q(".bnote"), "Orari: un bicchiere al risveglio, poi distribuito fino a 2 h prima di dormire.");
console.log("ok - body layout in Italian with the woman figure");

// behind the plan, no statistics (no chip, no error), wake-up time from an entity, theme color, main button
await body("en", 300, 0, { primary_preset: 4, color: "teal" }, { noStats: true, phone: false });
await settle();
assert.equal(await hidden("#streak"), true);
assert.equal(await q("#msg"), "One glass now and you are back on track");
assert.equal(await q("#sub"), "9 glasses to go · 870 mL behind today's pace");
assert.equal(await page.evaluate(() => window.card.shadowRoot.querySelector(".bp.main").dataset.ml), "750");
assert.equal(await page.evaluate(() => window.card.shadowRoot.querySelector("ha-card").style.getPropertyValue("--hyc-water")), "var(--teal-color)");
await page.evaluate(() => { const ha = window.makeHA("en", {}); ha.helpers(1000, 500, 0);
  ha.set("input_datetime.wake_up", "09:00:00", { has_date: false, has_time: true });
  window.mount({ target: 2500, wake_entity: "input_datetime.wake_up", bed_time: "23:30" }); });
await settle();
assert.equal(sp((await zone("energy")).sub), "1.50 L by 4:15 PM", "wake up at 09:00 from the entity, stop at 21:30: 970 min, rounded");
assert.equal(sp((await zone("mind")).sub), "2.50 L by 9:30 PM");
console.log("ok - body layout: pace, entities and options");

// options off, narrow card, reduced motion
await body("en", 1250, 250, { show_zones: false, show_streak: false, show_schedule_note: false, show_buttons: false });
await settle();
const off = await page.evaluate(() => { const r = window.card.shadowRoot;
  return [!!r.getElementById("zones"), !!r.getElementById("links"), r.getElementById("stage").classList.contains("nozones"),
    !!r.querySelector(".bnote"), !!r.getElementById("grid"), r.getElementById("streak").hidden, r.getElementById("fig").getAttribute("aria-label")]; });
assert.deepEqual(off, [false, false, true, false, false, true, "1.25 L of 2.50 L"]);
await page.evaluate(() => window.card.shadowRoot.getElementById("fig").click());
assert.deepEqual(await page.evaluate(() => [window.HA.log.more, window.HA.log.services.length]), [["sensor.hydration_today"], 0],
  "without buttons a tap opens the details");
await page.evaluate(() => { document.getElementById("host").style.width = "300px"; });
await body("it", 1250, 250);
await page.waitForTimeout(150);
const narrow = await page.evaluate(() => { const r = window.card.shadowRoot;
  return [getComputedStyle(r.getElementById("zones")).flexDirection, getComputedStyle(r.getElementById("links")).display,
    r.querySelector(".zones").getBoundingClientRect().top > r.getElementById("fig").getBoundingClientRect().bottom - 1]; });
assert.deepEqual(narrow, ["row", "none", true], "under 340 px the zones go below the figure");
await page.evaluate(() => { document.getElementById("host").style.width = "440px"; });
await page.emulateMedia({ reducedMotion: "reduce" });
await body("en", 1250, 250);
await settle();
const still = await page.evaluate(() => { const r = window.card.shadowRoot; const g = (s) => getComputedStyle(r.querySelector(s));
  return [g(".wv1").animationName, g(".wv2").animationName, g(".bub").display, g(".water").transitionDuration, g(".toast").transitionDuration]; });
assert.deepEqual(still, ["none", "none", "none", "0s", "0s"]);
await page.emulateMedia({ reducedMotion: "no-preference" });
console.log("ok - body layout: options, narrow card, reduced motion");

assert.deepEqual(errors, [], "no page errors");
await browser.close();
console.log("all end-to-end tests passed");
