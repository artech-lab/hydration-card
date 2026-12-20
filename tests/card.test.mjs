// Unit tests for the pure logic of the card. Run with: npm test
// The card file is loaded in a sandbox with minimal DOM stubs, then its
// top-level functions are exercised directly.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { checkText } from "./check-encoding.mjs";

process.env.TZ = "UTC";

const src = readFileSync(new URL("../dist/hydration-card.js", import.meta.url), "utf8");
const ctx = {
  console: { info() {}, warn() {}, log() {} },
  HTMLElement: class {},
  customElements: { get: () => undefined, define() {} },
  window: {},
  navigator: { language: "en-US" },
  document: {},
  Intl,
  setTimeout
};
vm.createContext(ctx);
vm.runInContext(
  src + "\n;globalThis.__api = { HYC_I18N, HYC_DEFAULTS, HYC_HELPERS, HYC_HELPER_ORDER, HYC_MAX_DAY, HYC_MAX_ONE," +
  " hycLang, hycLocale, hycT, hycEsc, hycNumber, hycLitres, hycAmount, hycFactor, hycStateMl, hycMessageKey," +
  " hycSlug, hycHelperId, hycFind, hycDiscoverSource, hycResolve, hycSetupState, hycTotalTemplate," +
  " hycScriptConfig, hycAutomationConfig, hycCreateHelpers, hycUpdateSource, hycPresets, hycEditorSchema," +
  " hycLabel, hycCleanConfig, hycGlassSvg, hycTemplateNames, hycSelfRefs, hycScriptNeedsRepair, hycRepairScript };",
  ctx
);
const api = ctx.__api;
const plain = (v) => JSON.parse(JSON.stringify(v));

const LOGGED = "input_number.hydration_logged_today";
const LAST = "input_number.hydration_last_amount";
const TOTAL = "sensor.hydration_today";
const SCRIPT = "script.hydration_log_water";
const AUTO = "automation.hydration_daily_reset";
const PHONE = "sensor.demo_phone_daily_hydration";

/* A simulated instance: the hydration sensor of a phone (diagnostic, as the
   companion app makes it), a water meter, a template of the user, a hidden copy. */
function instance(extra) {
  const states = {}, entities = {};
  const add = (id, unit, opts) => {
    opts = opts || {};
    states[id] = { state: opts.state || "0", attributes: { unit_of_measurement: unit, friendly_name: opts.name || id,
      state_class: opts.sc } };
    entities[id] = { entity_id: id, device_id: opts.device || null, platform: opts.platform || "x",
      translation_key: opts.key || null, hidden: !!opts.hidden, entity_category: opts.category || null };
  };
  add(PHONE, "mL", { device: "phone", platform: "mobile_app", category: "diagnostic", sc: "total_increasing",
    name: "Demo phone Daily hydration", state: "750" });
  add("sensor.house_water_meter", "L", { device: "meter", name: "Water meter" });
  add("sensor.my_hydration_total", "mL", { platform: "template", name: "My hydration total" });
  add("sensor.old_hydration_copy", "mL", { hidden: true, device: "phone" });
  add("sensor.room_humidity", "%", { device: "r", name: "Humidity" });
  if (extra) extra(add, states, entities);
  return { states, entities };
}

test("the card registers itself in the card picker", () => {
  assert.equal(ctx.window.customCards.length, 1);
  assert.equal(ctx.window.customCards[0].type, "hydration-card");
  assert.equal(ctx.window.customCards[0].preview, true);
});

test("the card file is UTF-8 without BOM, with LF and no invisible characters", () => {
  const bytes = readFileSync(new URL("../dist/hydration-card.js", import.meta.url));
  assert.deepEqual(checkText(bytes), []);
});

test("the encoding check rejects invisible, bidirectional and special characters", () => {
  const bad = {
    "a\u202Eb": "line 1, col 2: U+202E RIGHT-TO-LEFT OVERRIDE",
    "ok\nx\u200By": "line 2, col 2: U+200B ZERO WIDTH SPACE",
    "\uFEFFconst a = 1;": "line 1, col 1: U+FEFF ZERO WIDTH NO-BREAK SPACE (BOM)",
    "x = \"a\u00A0b\";": "line 1, col 7: U+00A0 NO-BREAK SPACE",
    "a;\r\nb;": "line 1, col 3: U+000D CARRIAGE RETURN (use LF line endings)",
    "a\u2066b": "line 1, col 2: U+2066 LEFT-TO-RIGHT ISOLATE",
    "a\u0007": "line 1, col 2: U+0007 CONTROL CHARACTER"
  };
  for (const [text, msg] of Object.entries(bad)) assert.deepEqual(checkText(text), [msg], JSON.stringify(text));
  assert.deepEqual(checkText(Buffer.from("\uFEFFa", "utf8")), ["line 1, col 1: U+FEFF ZERO WIDTH NO-BREAK SPACE (BOM)"]);
  assert.deepEqual(checkText(Buffer.from([0x61, 0x0a, 0xc3, 0x28])), ["line 2, byte 3: invalid UTF-8 byte 0xC3"]);
  assert.deepEqual(checkText("Oltre metà, äöüß ÄÖÜ · → °\n\tok"), [], "normal letters and symbols are fine");
});

test("Italian texts use real accented letters, not escapes", () => {
  assert.equal(api.HYC_I18N.it.msg_three, "Oltre metà, grande!");
  assert.equal(api.HYC_I18N.it.ed_preset_ml, "Quantità (0 nasconde il pulsante)");
  assert.ok(!/\\u[0-9a-fA-F]{4}/.test(src.slice(src.indexOf("const HYC_I18N"), src.indexOf("function hycLang"))),
    "no \\uXXXX escapes in the dictionary");
});

test("nothing is stored in the browser", () => {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  for (const word of ["localStorage", "sessionStorage", "indexedDB", "document.cookie", "caches.", "frontend/set_user_data"]) {
    assert.ok(code.indexOf(word) < 0, "the card must not use " + word);
  }
});

test("every language has exactly the keys of the English dictionary", () => {
  const en = Object.keys(api.HYC_I18N.en).sort();
  assert.ok(Object.keys(api.HYC_I18N).includes("it"));
  for (const lang of Object.keys(api.HYC_I18N)) {
    assert.deepEqual(Object.keys(api.HYC_I18N[lang]).sort(), en, "keys of '" + lang + "' differ from 'en'");
    for (const k of en) {
      const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
      assert.equal(ph(api.HYC_I18N[lang][k]), ph(api.HYC_I18N.en[k]), "placeholders of '" + lang + "." + k + "'");
    }
  }
});

test("every editor field has a label in every language", () => {
  const names = [];
  const walk = (list) => list.forEach((s) => (s.schema ? walk(s.schema) : names.push(s.name)));
  walk(api.hycEditorSchema("en"));
  assert.ok(names.includes("preset4_icon") && names.includes("script") && names.includes("source_entity"));
  for (const lang of Object.keys(api.HYC_I18N)) {
    for (const n of names) {
      const label = api.hycLabel(lang, n);
      assert.ok(label && label.indexOf("ed_") !== 0, "label of " + n + " in " + lang);
    }
  }
  const titles = api.hycEditorSchema("it").filter((s) => s.type === "expandable").map((s) => s.title);
  assert.deepEqual(plain(titles), ["Pulsante 1", "Pulsante 2", "Pulsante 3", "Pulsante 4", "Sensori e helper"]);
});

test("language follows Home Assistant, then the browser, then English", () => {
  assert.equal(api.hycLang({ locale: { language: "it" } }), "it");
  assert.equal(api.hycLang({ language: "it-IT" }), "it");
  assert.equal(api.hycLang({ locale: { language: "fr" } }), "en");
  assert.equal(api.hycLang(null), "en");
  assert.equal(api.hycT("it", "left", { amount: "1 L" }), "ne mancano 1 L");
  assert.equal(api.hycT("de", "title"), "Hydration");
});

test("litres and amounts follow the language and the number format of the profile", () => {
  const en = { locale: { language: "en" } }, it = { locale: { language: "it" } };
  assert.equal(api.hycLitres(en, 1250), "1.25 L");
  assert.equal(api.hycLitres(it, 1250), "1,25 L");
  assert.equal(api.hycLitres(it, 2000), "2,00 L");
  assert.equal(api.hycLitres({ locale: { language: "it", number_format: "comma_decimal" } }, 1250), "1.25 L");
  assert.equal(api.hycLitres({ locale: { language: "en", number_format: "decimal_comma" } }, 1250), "1,25 L");
  assert.equal(api.hycAmount(en, 250), "250 mL");
  assert.equal(api.hycAmount(en, 1000), "1 L");
  assert.equal(api.hycAmount(it, 1500), "1,5 L");
  assert.equal(api.hycAmount(it, 1750), "1,75 L");
  assert.equal(api.hycAmount(en, 330), "330 mL");
  assert.equal(api.hycAmount(en, 1100), "1,100 mL");
  assert.equal(api.hycAmount({ locale: { language: "en", number_format: "none" } }, 1100), "1100 mL");
});

test("values are read in mL from any volume unit", () => {
  const h = { states: {
    a: { state: "250", attributes: { unit_of_measurement: "mL" } },
    b: { state: "1.5", attributes: { unit_of_measurement: "L" } },
    c: { state: "10", attributes: { unit_of_measurement: "fl. oz." } },
    d: { state: "40", attributes: {} },
    e: { state: "unavailable", attributes: { unit_of_measurement: "mL" } }
  } };
  assert.equal(api.hycStateMl(h, "a"), 250);
  assert.equal(api.hycStateMl(h, "b"), 1500);
  assert.ok(Math.abs(api.hycStateMl(h, "c") - 295.735) < 1e-9);
  assert.equal(api.hycStateMl(h, "d"), 40, "no unit: mL");
  assert.equal(api.hycStateMl(h, "e"), null);
  assert.equal(api.hycStateMl(h, "missing"), null);
  assert.equal(api.hycFactor("%"), null);
  assert.equal(api.hycFactor(" cL "), 10);
});

test("messages for every stage of the goal", () => {
  assert.deepEqual([0, 0.1, 0.3, 0.6, 0.9, 1, 1.4].map(api.hycMessageKey),
    ["msg_start", "msg_quarter", "msg_half", "msg_three", "msg_almost", "msg_done", "msg_done"]);
});

test("the hydration sensor of the app is found without configuration", () => {
  const h = instance();
  assert.equal(api.hycDiscoverSource(h), PHONE, "diagnostic entities are not skipped");
  /* template sensors, hidden entities, units that are not volumes and excluded ids are skipped */
  const only = instance((add, states) => { delete states[PHONE]; });
  assert.equal(api.hycDiscoverSource(only), null);
  /* a daily sensor wins over a generic one; Italian names work */
  const two = instance((add) => {
    add("sensor.band_hydration", "mL", { device: "band" });
    add("sensor.telefono_idratazione_giornaliera", "L", { device: "t", sc: "total_increasing" });
  });
  assert.equal(api.hycDiscoverSource(two), PHONE);
  assert.equal(api.hycDiscoverSource(two, [PHONE]), "sensor.telefono_idratazione_giornaliera");
  /* by translation key, with underscores */
  const key = { states: { "sensor.watch_x": { state: "1", attributes: { unit_of_measurement: "mL" } } },
    entities: { "sensor.watch_x": { platform: "y", translation_key: "water_intake" } } };
  assert.equal(api.hycDiscoverSource(key), "sensor.watch_x");
});

test("entities in use: helpers of the card by default, options and earlier names", () => {
  const h = instance();
  let r = api.hycResolve({}, h);
  assert.deepEqual([r.entity, r.logged_entity, r.last_entity, r.script, r.source_entity, r.custom, r.customTotal],
    [TOTAL, LOGGED, LAST, SCRIPT, PHONE, false, false]);
  r = api.hycResolve({ phone_entity: "sensor.house_water_meter", entity: "sensor.x" }, h);
  assert.equal(r.source_entity, "sensor.house_water_meter", "phone_entity of the inline card");
  assert.equal(r.entity, "sensor.x");
  assert.equal(r.customTotal, true);
  assert.equal(r.custom, false);
  assert.equal(api.hycResolve({ script: "script.mine" }, h).custom, true);
  assert.equal(api.hycResolve({ logged_entity: "input_number.mine" }, h).custom, true);
  /* a helper renamed by Home Assistant is found by its name */
  h.states["input_number.hydration_logged_today_2"] = { state: "0", attributes: { friendly_name: "Hydration logged today" } };
  h.states["automation.water_reset"] = { state: "on", attributes: { friendly_name: "Hydration daily reset" } };
  assert.equal(api.hycResolve({}, h).logged_entity, "input_number.hydration_logged_today_2");
  assert.equal(api.hycFind(h, "automation"), "automation.water_reset");
  /* the cached discovery can be passed */
  assert.equal(api.hycResolve({}, h, null).source_entity, null);
});

test("setup state counts the five helpers", () => {
  const h = instance();
  let s = api.hycSetupState(h, api.hycResolve({}, h));
  assert.deepEqual([s.n, s.total, s.complete], [0, 5, false]);
  for (const id of [LOGGED, LAST, TOTAL, SCRIPT, AUTO]) h.states[id] = { state: "0", attributes: {} };
  s = api.hycSetupState(h, api.hycResolve({}, h));
  assert.deepEqual([s.n, s.complete], [5, true]);
});

test("quick buttons: defaults, localized names, hidden with 0, capped amount", () => {
  assert.deepEqual(plain(api.hycPresets({}, "it")).map((p) => p.name + ":" + p.ml),
    ["Bicchiere:250", "Borraccia:500", "Borraccia:750", "Bottiglia:1000"]);
  const p = plain(api.hycPresets({ preset2_ml: 0, preset3_name: "Can", preset3_ml: 330, preset4_ml: 9000 }, "en"));
  assert.deepEqual(p.map((x) => x.name + ":" + x.ml), ["Glass:250", "Can:330", "Big bottle:5000"]);
  assert.equal(p[0].icon, "mdi:cup-water");
});

test("helper names are fixed English strings with distinct object ids", () => {
  const names = api.HYC_HELPER_ORDER.map((k) => api.HYC_HELPERS[k].name);
  for (const n of names) assert.ok(/^Hydration [a-z ]+$/.test(n), "plain English name: " + n);
  assert.deepEqual(plain(api.HYC_HELPER_ORDER.map((k) => api.hycHelperId(k))), [LOGGED, LAST, TOTAL, SCRIPT, AUTO]);
});

test("state template of the total of the day", () => {
  assert.equal(api.hycTotalTemplate(null, LOGGED), "{{ (states('" + LOGGED + "') | float(0)) | round(0) | int }}");
  assert.equal(api.hycTotalTemplate(PHONE, LOGGED),
    "{% set u = (state_attr('" + PHONE + "', 'unit_of_measurement') or 'ml') | lower %}" +
    "{% set f = 1000 if u == 'l' else 100 if u == 'dl' else 10 if u == 'cl' else 29.5735 if u in ['fl. oz.', 'fl oz', 'oz'] else 1 %}" +
    "{% set s = states('" + PHONE + "') %}" +
    "{{ ((s | float(0) * f if is_number(s) else 0) + (states('" + LOGGED + "') | float(0))) | round(0) | int }}");
});

test("script that adds water: the arithmetic stays in Home Assistant", () => {
  const s = plain(api.hycScriptConfig(LOGGED, LAST));
  assert.equal(s.alias, "Hydration log water");
  assert.match(s.description, /Hydration Card/);
  assert.deepEqual([s.mode, s.max], ["queued", 10]);
  assert.deepEqual(Object.keys(s.fields), ["amount", "undo"]);
  assert.deepEqual(s.fields.amount.selector.number, { min: -5000, max: 5000, step: 10, unit_of_measurement: "mL", mode: "box" });
  assert.deepEqual(s.sequence.slice(0, 3).map((x) => Object.keys(x.variables)), [["current", "last", "undo_last"], ["change"], ["total"]]);
  const v = Object.assign({}, ...s.sequence.slice(0, 3).map((x) => x.variables));
  assert.equal(v.current, "{{ states('" + LOGGED + "') | float(0) }}");
  assert.equal(v.change, "{{ (0 - last) if undo_last else (amount | default(0) | float(0)) }}");
  assert.equal(v.total, "{{ [0, [10000, current + change] | min] | max }}");
  assert.deepEqual(s.sequence[3], { action: "input_number.set_value", target: { entity_id: LOGGED }, data: { value: "{{ total }}" } });
  assert.deepEqual(s.sequence[4].target, { entity_id: LAST });
  assert.equal(s.sequence[4].data.value, "{{ 0 if undo_last else ([5000, change] | min if change > 0 else last) }}");
});

test("no variables step of the script reads a variable of the same step", () => {
  const s = plain(api.hycScriptConfig(LOGGED, LAST));
  assert.deepEqual(plain(api.hycSelfRefs(s.sequence)), []);
  /* the keys in alphabetical order, as some tools save them, still work */
  const sorted = s.sequence.map((x) => x.variables
    ? { variables: Object.fromEntries(Object.entries(x.variables).sort((a, b) => a[0].localeCompare(b[0]))) } : x);
  assert.deepEqual(plain(api.hycSelfRefs(sorted)), []);
  /* the single step of 1.0.0 is detected */
  const old = [{ variables: Object.assign({}, ...s.sequence.slice(0, 3).map((x) => x.variables)) }];
  assert.deepEqual(plain(api.hycSelfRefs(old)), ["change <- last", "change <- undo_last", "total <- current", "total <- change"]);
  assert.deepEqual(plain(api.hycTemplateNames("{{ (states('a.b') | float(0)) if x is defined else y.z | default(w) }}")), ["x", "y", "w"]);
});

test("a script of 1.0.0 is repaired once, keeping its helpers and its other options", async () => {
  const s = plain(api.hycScriptConfig(LOGGED + "_2", LAST));
  const old = Object.assign({}, s, { alias: "My water", sequence: [{ variables: Object.assign({}, ...s.sequence.slice(0, 3).map((x) => x.variables)) }]
    .concat(s.sequence.slice(3)) });
  const log = [];
  const hass = (cfg) => ({ callApi: async (method, path, data) => { log.push([method, path, data]); if (method === "GET") return cfg; return {}; } });
  assert.equal(api.hycScriptNeedsRepair(old), true);
  assert.equal(api.hycScriptNeedsRepair(s), false);
  assert.equal(api.hycScriptNeedsRepair(Object.assign({}, old, { description: "Mine" })), false, "only the card's own script");
  assert.equal(await api.hycRepairScript(hass(old), SCRIPT), "repaired");
  assert.deepEqual(plain(log[0].slice(0, 2)), ["GET", "config/script/config/hydration_log_water"]);
  assert.equal(log[1][0], "POST");
  assert.equal(log[1][1], "config/script/config/hydration_log_water");
  assert.deepEqual(plain(log[1][2]), Object.assign({}, s, { alias: "My water" }));
  log.length = 0;
  assert.equal(await api.hycRepairScript(hass(s), SCRIPT), "ok");
  assert.equal(log.length, 1, "nothing written");
  const fail = { callApi: async () => { throw new Error("404"); } };
  assert.equal(await api.hycRepairScript(fail, SCRIPT), "skipped", "a YAML script cannot be read");
});

test("automation that starts again at midnight, also after a missed midnight", () => {
  const a = plain(api.hycAutomationConfig(SCRIPT, LOGGED, LAST));
  assert.equal(a.alias, "Hydration daily reset");
  assert.deepEqual(a.trigger, [{ platform: "time", at: "00:00:00", id: "midnight" },
    { platform: "homeassistant", event: "start", id: "start" }]);
  assert.equal(a.condition[0].value_template, "{% set t = state_attr('" + SCRIPT + "', 'last_triggered') %}" +
    "{{ trigger.id == 'midnight' or (t is not none and as_local(t).date() < now().date()) }}");
  assert.deepEqual(a.action, [{ action: "input_number.set_value", target: { entity_id: [LOGGED, LAST] }, data: { value: 0 } }]);
});

/* A simulated Home Assistant for the creation of the helpers. */
function helperHass(opts) {
  opts = opts || {};
  const base = instance(opts.extra);
  const log = { ws: [], api: [] };
  const registry = [];
  let flows = 0;
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return {
    log, registry, states: base.states, entities: base.entities,
    locale: { language: opts.lang || "en" }, user: { is_admin: true },
    callWS: async (msg) => {
      log.ws.push(msg);
      if (msg.type === "config/entity_registry/list") return registry;
      if (msg.type === "config/entity_registry/update") return {};
      if (msg.type === "config/entity_registry/get") return registry.find((e) => e.entity_id === msg.entity_id) || null;
      if (msg.type === "input_number/create") {
        const id = slug(msg.name);
        registry.push({ entity_id: "input_number." + id + (opts.suffix || ""), platform: "input_number", unique_id: id });
        return { id };
      }
      throw new Error("unexpected " + msg.type);
    },
    callApi: async (method, path, data) => {
      log.api.push({ method, path, data });
      if (path.indexOf("config/automation/config/") === 0 || path.indexOf("config/script/config/") === 0) return { result: "ok" };
      if (path === "config/config_entries/flow") { flows += 1; return { type: "menu", flow_id: "f" + flows }; }
      if (path === "config/config_entries/options/flow") return { type: "form", flow_id: "o1", step_id: "sensor" };
      if (path.indexOf("config/config_entries/options/flow/") === 0) return { type: "create_entry" };
      if (data.next_step_id) return { type: "form", flow_id: path.split("/").pop() };
      if (opts.failTemplate) return { type: "form", errors: { state: "invalid_template" } };
      registry.push({ entity_id: "sensor." + slug(data.name), platform: "template", config_entry_id: "e" + flows });
      return { type: "create_entry", result: { entry_id: "e" + flows } };
    }
  };
}

test("create helpers: a fresh install creates the five helpers with English names in every language", async () => {
  const hass = helperHass({ lang: "it" });
  const r = await api.hycCreateHelpers(hass, {}, 0);
  assert.equal(r.error, null);
  assert.deepEqual([r.created, r.reused], [5, 0]);
  assert.deepEqual(plain(r.ids), { logged: LOGGED, last: LAST, total: TOTAL, script: SCRIPT, automation: AUTO });
  const creates = hass.log.ws.filter((m) => m.type === "input_number/create");
  assert.deepEqual(plain(creates), [
    { type: "input_number/create", name: "Hydration logged today", icon: "mdi:cup-water", min: 0, max: 10000, step: 1, mode: "box", unit_of_measurement: "mL" },
    { type: "input_number/create", name: "Hydration last amount", icon: "mdi:undo-variant", min: 0, max: 5000, step: 1, mode: "box", unit_of_measurement: "mL" }
  ]);
  const flow = hass.log.api.find((c) => c.data && c.data.state);
  assert.deepEqual(plain(flow.data), { name: "Hydration today", state: api.hycTotalTemplate(PHONE, LOGGED), unit_of_measurement: "mL",
    state_class: "measurement" }, "the sensor of the app is found by discovery");
  assert.deepEqual(plain(hass.log.ws.find((m) => m.type === "config/entity_registry/update")),
    { type: "config/entity_registry/update", entity_id: TOTAL, icon: "mdi:cup-water" });
  const script = hass.log.api.find((c) => c.path.indexOf("config/script/config/") === 0);
  assert.equal(script.path, "config/script/config/hydration_log_water");
  assert.deepEqual(plain(script.data), plain(api.hycScriptConfig(LOGGED, LAST)));
  const auto = hass.log.api.find((c) => c.path.indexOf("config/automation/config/") === 0);
  assert.match(auto.path, /^config\/automation\/config\/\d+$/);
  assert.deepEqual(plain(auto.data), plain(api.hycAutomationConfig(SCRIPT, LOGGED, LAST)));
  assert.deepEqual(hass.log.api.map((c) => c.path.split("/").slice(0, 3).join("/")),
    ["config/config_entries/flow", "config/config_entries/flow", "config/config_entries/flow", "config/script/config",
      "config/automation/config"], "order: numbers, sensor, script, automation");
});

test("create helpers: entity ids taken from the registry; an explicit sensor of the app is used", async () => {
  const hass = helperHass({ suffix: "_2" });
  const r = await api.hycCreateHelpers(hass, { source_entity: "sensor.house_water_meter" }, 0);
  assert.equal(r.ids.logged, LOGGED + "_2");
  assert.equal(r.ids.last, LAST + "_2");
  assert.equal(hass.log.api.find((c) => c.data && c.data.state).data.state,
    api.hycTotalTemplate("sensor.house_water_meter", LOGGED + "_2"));
  assert.deepEqual(plain(hass.log.api.find((c) => c.path.indexOf("config/script/config/") === 0).data),
    plain(api.hycScriptConfig(LOGGED + "_2", LAST + "_2")));
  /* without any sensor of the app the total counts only the water added with the card */
  const none = helperHass({ extra: (add, states) => { delete states[PHONE]; } });
  await api.hycCreateHelpers(none, {}, 0);
  assert.equal(none.log.api.find((c) => c.data && c.data.state).data.state, api.hycTotalTemplate(null, LOGGED));
});

test("create helpers: existing helpers are reused, nothing is created twice", async () => {
  const hass = helperHass();
  for (const id of [LOGGED, LAST, TOTAL, SCRIPT]) hass.states[id] = { state: "0", attributes: {} };
  hass.states["automation.my_reset"] = { state: "on", attributes: { friendly_name: "Hydration daily reset" } };
  const r = await api.hycCreateHelpers(hass, {}, 0);
  assert.equal(r.error, null);
  assert.deepEqual([r.created, r.reused], [0, 5]);
  assert.equal(r.ids.automation, "automation.my_reset");
  assert.equal(hass.log.ws.length + hass.log.api.length, 0);
});

test("create helpers: an error keeps what was created, a second run continues", async () => {
  const hass = helperHass({ failTemplate: true });
  const r = await api.hycCreateHelpers(hass, {}, 0);
  assert.match(r.error, /invalid_template/);
  assert.equal(r.created, 2);
  assert.equal(hass.log.api.filter((c) => c.path.indexOf("config/script/") === 0).length, 0, "stops at the error");
  const again = helperHass();
  for (const e of hass.registry) again.states[e.entity_id] = { state: "0", attributes: {} };
  const r2 = await api.hycCreateHelpers(again, {}, 0);
  assert.deepEqual([r2.created, r2.reused, r2.error], [3, 2, null]);
  assert.equal(again.log.ws.filter((m) => m.type === "input_number/create").length, 0);
});

test("a new sensor of the app updates the total through the options flow", async () => {
  const hass = helperHass();
  hass.registry.push({ entity_id: TOTAL, platform: "template", config_entry_id: "entry1" });
  await api.hycUpdateSource(hass, TOTAL, "sensor.house_water_meter", LOGGED);
  assert.deepEqual(plain(hass.log.api.map((c) => [c.path, c.data])), [
    ["config/config_entries/options/flow", { handler: "entry1", show_advanced_options: false }],
    ["config/config_entries/options/flow/o1", { state: api.hycTotalTemplate("sensor.house_water_meter", LOGGED),
      unit_of_measurement: "mL", state_class: "measurement" }]
  ]);
  hass.registry[0].platform = "mqtt";
  await assert.rejects(api.hycUpdateSource(hass, TOTAL, null, LOGGED), /not a template helper/);
});

test("the editor writes a clean configuration", () => {
  const h = instance();
  for (const id of [LOGGED, LAST, TOTAL, SCRIPT]) h.states[id] = { state: "0", attributes: {} };
  const out = plain(api.hycCleanConfig({
    type: "custom:hydration-card", title: "Idratazione", icon: "mdi:cup-water", target: 2500, glass_size: 250,
    show_glasses: true, show_buttons: true, preset1_name: "Bicchiere", preset1_ml: 250, preset2_name: "Bottle",
    preset3_name: "Can", preset3_ml: 330, preset4_icon: "mdi:bottle-soda-classic-outline",
    phone_entity: PHONE, add_script: "script.a", undo_script: "script.b", last_add_entity: "input_number.c",
    entity: TOTAL, logged_entity: LOGGED, last_entity: LAST, script: SCRIPT, empty: ""
  }, h));
  assert.deepEqual(out, { type: "custom:hydration-card", target: 2500, preset3_name: "Can", preset3_ml: 330 });
  const kept = plain(api.hycCleanConfig({ source_entity: "sensor.house_water_meter", entity: "sensor.mine", title: "Water" }, h));
  assert.deepEqual(kept, { source_entity: "sensor.house_water_meter", entity: "sensor.mine", title: "Water", type: "custom:hydration-card" });
});

test("the glass is drawn at every level", () => {
  for (const p of [0, 0.5, 1, 1.3]) {
    const svg = api.hycGlassSvg(p);
    assert.match(svg, /clipPath id="hycGlass"/);
    assert.equal(/animateTransform/.test(svg), p > 0 && p < 1, "wave only while filling");
    assert.equal(/<circle/.test(svg), p > 0.08, "bubbles");
  }
});

test("the YAML package matches what the card creates", () => {
  const pkg = readFileSync(new URL("../examples/packages/hydration.yaml", import.meta.url), "utf8");
  const H_ = api.HYC_HELPERS;
  for (const k of ["logged", "last"]) {
    assert.ok(pkg.includes("\n  " + api.hycSlug(H_[k].name) + ":\n    name: " + H_[k].name + "\n"), k);
    assert.ok(pkg.includes("max: " + H_[k].data.max + "\n"), k + " max");
  }
  assert.ok(pkg.includes("- name: " + H_.total.name + "\n        unique_id: " + api.hycSlug(H_.total.name)));
  assert.ok(pkg.includes(api.hycTotalTemplate("sensor.my_phone_daily_hydration", LOGGED)), "total with the app");
  assert.ok(pkg.includes(api.hycTotalTemplate(null, LOGGED)), "total without the app");
  assert.ok(pkg.includes("\n  " + api.hycSlug(H_.script.name) + ":\n    alias: " + H_.script.name + "\n"));
  const s = api.hycScriptConfig(LOGGED, LAST);
  for (const step of s.sequence.slice(0, 3)) {
    const keys = Object.keys(step.variables);
    const block = "      - variables:\n" + keys.map((k) => "          " + k + ": \"" + step.variables[k] + "\"\n").join("");
    assert.ok(pkg.includes(block), "variables step " + keys.join(", "));
  }
  assert.ok(pkg.includes(s.sequence[4].data.value));
  const a = api.hycAutomationConfig(SCRIPT, LOGGED, LAST);
  assert.ok(pkg.includes("alias: " + a.alias));
  assert.ok(pkg.includes(a.condition[0].value_template.replace(/"/g, '\\"')));
  assert.equal((pkg.match(/state_class: measurement/g) || []).length, 1);
  assert.ok(!/device_class/.test(pkg));
});
