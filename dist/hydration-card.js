/*
 * Hydration Card for Home Assistant
 * https://github.com/artech-lab/hydration-card
 *
 * A playful but clear dashboard card for the water you drink each day: a glass
 * that fills up with an animated wave and bubbles, the litres and the
 * percentage of the daily goal, a message for every stage and a row of glasses.
 * Quick buttons (glass, bottles) add water in one tap, with undo.
 *
 * Works out of the box: the first time an administrator adds water, the card
 * creates its helpers in Home Assistant (two number helpers, a template sensor
 * with the total of the day, a script and an automation that starts the count
 * again at midnight). The water of a hydration sensor of the phone (for example
 * Health Connect through the companion app) is added to the total when found.
 * Nothing is stored or calculated in the browser: the card only shows the
 * values of Home Assistant and calls the script.
 *
 * Copyright (C) 2026 The hydration-card contributors
 *
 * This program is free software: you can redistribute it and/or modify it
 * under the terms of the GNU General Public License as published by the Free
 * Software Foundation, either version 3 of the License, or (at your option)
 * any later version. This program is distributed in the hope that it will be
 * useful, but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General
 * Public License for more details: <https://www.gnu.org/licenses/>.
 *
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * The source is UTF-8 (no BOM, LF line endings): texts use normal characters;
 * invisible or special-whitespace characters stay \u escapes with a comment.
 */

const HYC_VERSION = "1.0.0";
const HYC_TAG = "hydration-card";
const HYC_EDITOR_TAG = HYC_TAG + "-editor";
const HYC_REPO_URL = "https://github.com/artech-lab/hydration-card";
/* Caps, in mL: water logged in one day and a single amount. */
const HYC_MAX_DAY = 10000;
const HYC_MAX_ONE = 5000;
const HYC_PRESETS = 4;

/* Helpers created by the card the first time an administrator adds water (or
   with the "Create now" button of the editor). Names are fixed English strings
   in every language, so entity ids are predictable and match
   examples/packages/hydration.yaml. */
const HYC_HELPERS = {
  logged: { key: "logged_entity", domain: "input_number", name: "Hydration logged today", icon: "mdi:cup-water",
    data: { min: 0, max: HYC_MAX_DAY, step: 1, mode: "box", unit_of_measurement: "mL" } },
  last: { key: "last_entity", domain: "input_number", name: "Hydration last amount", icon: "mdi:undo-variant",
    data: { min: 0, max: HYC_MAX_ONE, step: 1, mode: "box", unit_of_measurement: "mL" } },
  total: { key: "entity", domain: "sensor", name: "Hydration today", icon: "mdi:cup-water" },
  script: { key: "script", domain: "script", name: "Hydration log water", icon: "mdi:cup-water" },
  automation: { domain: "automation", name: "Hydration daily reset" }
};
const HYC_HELPER_ORDER = ["logged", "last", "total", "script", "automation"];

const HYC_DEFAULTS = {
  icon: "mdi:cup-water",
  target: 2000,
  glass_size: 250,
  show_glasses: true,
  show_buttons: true,
  preset1_ml: 250, preset1_icon: "mdi:cup-water",
  preset2_ml: 500, preset2_icon: "mdi:bottle-tonic-outline",
  preset3_ml: 750, preset3_icon: "mdi:bottle-tonic",
  preset4_ml: 1000, preset4_icon: "mdi:bottle-soda-classic-outline"
};

/* Options of the earlier inline card, renamed by the editor. */
const HYC_LEGACY = { phone_entity: "source_entity" };
/* Options of the inline card that pointed to its own scripts: replaced by the
   card's helpers, dropped by the editor. */
const HYC_DROPPED = ["add_script", "undo_script", "last_add_entity"];

/* Words that identify a hydration sensor (entity id, name or translation key,
   underscores read as spaces), whatever the integration and language. */
const HYC_WORDS = ["hydration", "idratazione", "water intake", "acqua bevuta"];

/* Volume units and their factor to millilitres (lower case). */
const HYC_UNITS = { ml: 1, cl: 10, dl: 100, l: 1000, "fl. oz.": 29.5735, "fl oz": 29.5735, oz: 29.5735 };

const HYC_I18N = {
  en: {
    title: "Hydration",
    goal: "goal {amount}",
    left: "{amount} to go",
    over: "goal exceeded by {amount}",
    unavailable: "sensor not available",
    split: "including {source} from the app and {logged} added here",
    msg_start: "Empty glass: let's start!",
    msg_quarter: "Good start, keep going!",
    msg_half: "Well on the way: keep up the pace",
    msg_three: "Past halfway, great!",
    msg_almost: "Almost there: one last sip!",
    msg_done: "Goal reached, top hydration!",
    glasses: "{full} of {total} glasses of {size}",
    add_water: "Add water",
    add: "Add {amount}",
    undo: "Undo last",
    undo_amount: "Undo last (+{amount})",
    details: "Details of today's hydration",
    error: "error",
    setting_up: "Creating the helpers in Home Assistant...",
    need_admin: "To start, an administrator adds water once: the card then creates its helpers in Home Assistant.",
    setup_fail: "Could not create the helpers: {error}",
    no_script: "Script not found: {script}",
    log_fail: "Could not add the water: {error}",
    p1: "Glass",
    p2: "Bottle",
    p3: "Bottle",
    p4: "Big bottle",
    ed_title: "Title",
    ed_icon: "Icon",
    ed_target: "Daily goal",
    ed_glass_size: "Glass size (row of glasses)",
    ed_show_glasses: "Row of glasses",
    ed_show_buttons: "Quick buttons",
    ed_preset: "Button {n}",
    ed_preset_name: "Name",
    ed_preset_ml: "Amount (0 hides the button)",
    ed_preset_icon: "Icon",
    ed_entities: "Sensors and helpers",
    ed_source_entity: "Hydration sensor of the app (added to the total)",
    ed_entity: "Total of the day",
    ed_logged_entity: "Water added today",
    ed_last_entity: "Last amount (for undo)",
    ed_script: "Script that adds water",
    ed_hp_title: "Helpers in Home Assistant",
    ed_hp_desc: "The water you add is kept in Home Assistant, not in the browser: two number helpers, a template sensor \"Hydration today\" with the total of the day (water of the app included), a script that adds water and an automation that starts again from zero at midnight. The card creates them by itself the first time an administrator adds water.",
    ed_hp_button: "Create now",
    ed_hp_busy: "Creating...",
    ed_hp_ready: "Ready: {n} of {total} helpers found.",
    ed_hp_missing: "{n} of {total} helpers found: the missing ones are created the first time an administrator adds water.",
    ed_hp_done: "Done: {created} created, {reused} already present.",
    ed_hp_fail: "Could not create every helper: {error}",
    ed_hp_admin: "Only an administrator can create the helpers.",
    ed_hp_custom: "Custom script: the card does not create helpers.",
    ed_hp_repaired: "The script \"Hydration log water\" was updated: undo works again.",
    ed_src_done: "The total of the day now adds {source}.",
    ed_src_none: "The total of the day now counts only the water added here.",
    ed_src_fail: "Could not update the total of the day: {error}"
  },
  it: {
    title: "Idratazione",
    goal: "obiettivo {amount}",
    left: "ne mancano {amount}",
    over: "obiettivo superato di {amount}",
    unavailable: "sensore non disponibile",
    split: "di cui {source} dall'app e {logged} da qui",
    msg_start: "Bicchiere all'asciutto: si comincia!",
    msg_quarter: "Buona partenza, avanti tutta!",
    msg_half: "A buon punto: mantieni il ritmo",
    msg_three: "Oltre metà, grande!",
    msg_almost: "Ci sei quasi: ultimo sorso!",
    msg_done: "Obiettivo raggiunto, idratazione al top!",
    glasses: "{full} su {total} bicchieri da {size}",
    add_water: "Aggiungi acqua",
    add: "Aggiungi {amount}",
    undo: "Annulla ultima",
    undo_amount: "Annulla ultima (+{amount})",
    details: "Dettagli dell'idratazione di oggi",
    error: "errore",
    setting_up: "Creazione degli helper in Home Assistant...",
    need_admin: "Per iniziare un amministratore aggiunge acqua una volta: la card crea così i suoi helper in Home Assistant.",
    setup_fail: "Impossibile creare gli helper: {error}",
    no_script: "Script non trovato: {script}",
    log_fail: "Impossibile aggiungere l'acqua: {error}",
    p1: "Bicchiere",
    p2: "Borraccia",
    p3: "Borraccia",
    p4: "Bottiglia",
    ed_title: "Titolo",
    ed_icon: "Icona",
    ed_target: "Obiettivo giornaliero",
    ed_glass_size: "Capienza del bicchiere (fila di bicchieri)",
    ed_show_glasses: "Fila di bicchieri",
    ed_show_buttons: "Pulsanti rapidi",
    ed_preset: "Pulsante {n}",
    ed_preset_name: "Nome",
    ed_preset_ml: "Quantità (0 nasconde il pulsante)",
    ed_preset_icon: "Icona",
    ed_entities: "Sensori e helper",
    ed_source_entity: "Sensore di idratazione dell'app (sommato al totale)",
    ed_entity: "Totale del giorno",
    ed_logged_entity: "Acqua aggiunta oggi",
    ed_last_entity: "Ultima quantità (per annullare)",
    ed_script: "Script che aggiunge acqua",
    ed_hp_title: "Helper in Home Assistant",
    ed_hp_desc: "L'acqua che aggiungi resta in Home Assistant, non nel browser: due helper numerici, un sensore template \"Hydration today\" con il totale del giorno (acqua dell'app compresa), uno script che aggiunge acqua e un'automazione che riparte da zero a mezzanotte. La card li crea da sola la prima volta che un amministratore aggiunge acqua.",
    ed_hp_button: "Crea ora",
    ed_hp_busy: "Creazione...",
    ed_hp_ready: "Pronta: {n} di {total} helper trovati.",
    ed_hp_missing: "{n} di {total} helper trovati: quelli mancanti vengono creati la prima volta che un amministratore aggiunge acqua.",
    ed_hp_done: "Fatto: {created} creati, {reused} già presenti.",
    ed_hp_fail: "Non è stato possibile creare tutti gli helper: {error}",
    ed_hp_admin: "Solo un amministratore può creare gli helper.",
    ed_hp_custom: "Script personalizzato: la card non crea helper.",
    ed_hp_repaired: "Lo script \"Hydration log water\" è stato aggiornato: Annulla funziona di nuovo.",
    ed_src_done: "Il totale del giorno ora somma {source}.",
    ed_src_none: "Il totale del giorno ora conta solo l'acqua aggiunta qui.",
    ed_src_fail: "Impossibile aggiornare il totale del giorno: {error}"
  }
};

/* ------------------------------------------------------------------ */
/* Language and formatting                                             */
/* ------------------------------------------------------------------ */

/* Language of the card: the Home Assistant profile, else the browser; English
   when the language is not available. */
function hycLang(hass) {
  const l = (hass && ((hass.locale && hass.locale.language) || hass.language)) ||
    (typeof navigator !== "undefined" ? navigator.language : "en");
  const code = String(l || "en").toLowerCase().split(/[-_]/)[0];
  return HYC_I18N[code] ? code : "en";
}

/* Locale for numbers, following the number format of the profile like the
   Home Assistant frontend. undefined means the format of the browser. */
function hycLocale(hass) {
  const lang = String((hass && ((hass.locale && hass.locale.language) || hass.language)) || "en").replace("_", "-");
  const fmt = hass && hass.locale && hass.locale.number_format;
  if (fmt === "comma_decimal") return "en-US";
  if (fmt === "decimal_comma") return "de";
  if (fmt === "space_comma") return "fr";
  if (fmt === "system") return undefined;
  return lang;
}

/* Language and number format: the card is rebuilt when they change. */
function hycLocaleKey(hass) {
  return hycLang(hass) + "|" + String(hycLocale(hass)) + "|" + String(hass && hass.locale && hass.locale.number_format);
}

function hycT(lang, key, vars) {
  const table = HYC_I18N[lang] || HYC_I18N.en;
  let s = table[key] != null ? table[key] : (HYC_I18N.en[key] != null ? HYC_I18N.en[key] : key);
  if (vars) for (const k of Object.keys(vars)) s = s.split("{" + k + "}").join(String(vars[k]));
  return s;
}

function hycEsc(v) {
  return String(v == null ? "" : v).replace(/[<>&"']/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c]);
}

function hycNumber(value) {
  if (value === null || value === undefined || value === "" || value === "unknown" || value === "unavailable") return null;
  const n = Number(value);
  return isFinite(n) ? n : null;
}

function hycFormat(hass, value, min, max) {
  const opts = { minimumFractionDigits: min, maximumFractionDigits: max };
  if (hass && hass.locale && hass.locale.number_format === "none") opts.useGrouping = false;
  try {
    return new Intl.NumberFormat(hycLocale(hass), opts).format(value);
  } catch (e) {
    return Number(value).toFixed(max);
  }
}

/* Litres with two decimals: 1250 -> "1.25 L". */
function hycLitres(hass, ml) {
  return hycFormat(hass, ml / 1000, 2, 2) + " L";
}

/* An amount as people say it: "250 mL", "1 L", "1.5 L". */
function hycAmount(hass, ml) {
  const n = Math.round(ml);
  if (Math.abs(n) >= 1000 && n % 250 === 0) return hycFormat(hass, n / 1000, 0, 2) + " L";
  return hycFormat(hass, n, 0, 0) + " mL";
}

/* Factor from a volume unit to mL, null for other units. */
function hycFactor(unit) {
  if (unit === undefined || unit === null) return null;
  const u = String(unit).trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(HYC_UNITS, u) ? HYC_UNITS[u] : null;
}

/* Value of an entity in mL (a state without unit is read as mL), null when
   missing or not a number. */
function hycStateMl(hass, id) {
  const st = id && hass && hass.states && hass.states[id];
  if (!st) return null;
  const n = hycNumber(st.state);
  if (n === null) return null;
  const f = hycFactor(st.attributes && st.attributes.unit_of_measurement);
  return n * (f === null ? 1 : f);
}

/* Message key for a fraction of the goal. */
function hycMessageKey(p) {
  if (p <= 0) return "msg_start";
  if (p < 0.25) return "msg_quarter";
  if (p < 0.5) return "msg_half";
  if (p < 0.75) return "msg_three";
  if (p < 1) return "msg_almost";
  return "msg_done";
}

function hycHaptic(kind) {
  try {
    window.dispatchEvent(new CustomEvent("haptic", { detail: kind || "light" }));
  } catch (e) {
    /* no haptic feedback outside the companion app */
  }
}

/* ------------------------------------------------------------------ */
/* Helpers and discovery                                               */
/* ------------------------------------------------------------------ */

function hycSlug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/* Default entity id of a helper, from its fixed name. */
function hycHelperId(key) {
  const spec = HYC_HELPERS[key];
  return spec.domain + "." + hycSlug(spec.name);
}

/* Entity of a helper: its default entity id, else an entity of the same domain
   with the same name (a helper renamed by Home Assistant, e.g. "_2"). */
function hycFind(hass, key) {
  const states = (hass && hass.states) || {};
  const spec = HYC_HELPERS[key];
  const id = hycHelperId(key);
  if (states[id]) return id;
  for (const k of Object.keys(states)) {
    if (k.indexOf(spec.domain + ".") !== 0) continue;
    const a = states[k] && states[k].attributes;
    if (a && a.friendly_name === spec.name) return k;
  }
  return null;
}

/* The hydration sensor of the phone or of another integration: a sensor with a
   volume unit and a hydration word in its id, name or translation key. Template
   sensors (such as the total of the card) and hidden entities are skipped;
   diagnostic ones are not, because the companion app marks Health Connect
   sensors as diagnostic. */
function hycDiscoverSource(hass, exclude) {
  const states = (hass && hass.states) || {};
  const ents = (hass && hass.entities) || {};
  const skip = (exclude || []).filter(Boolean);
  let best = null, bestScore = -1;
  for (const id of Object.keys(states).sort()) {
    if (id.indexOf("sensor.") !== 0 || skip.indexOf(id) >= 0) continue;
    const a = (states[id] && states[id].attributes) || {};
    const e = ents[id] || {};
    if (e.hidden || e.hidden_by || e.platform === "template") continue;
    if (hycFactor(a.unit_of_measurement) === null) continue;
    const text = (id + " " + (a.friendly_name || "") + " " + (e.translation_key || "")).toLowerCase().replace(/_/g, " ");
    if (!HYC_WORDS.some((w) => text.indexOf(w) >= 0)) continue;
    let score = 1;
    if (/\b(daily|today)\b|giornalier|\boggi\b/.test(text)) score += 1;
    if (a.state_class === "total_increasing" || a.state_class === "total") score += 1;
    if (e.device_id) score += 1;
    if (score > bestScore) {
      best = id;
      bestScore = score;
    }
  }
  return best;
}

/* Entities used by a configuration. "custom" means the script or the number
   helpers are chosen by the user: the card then never creates helpers.
   "source" can be passed by the caller (cached discovery); undefined runs the
   discovery. */
function hycResolve(config, hass, source) {
  const c = config || {};
  const entity = c.entity || hycFind(hass, "total") || hycHelperId("total");
  const src = c.source_entity || c.phone_entity ||
    (source !== undefined ? source : hycDiscoverSource(hass, [entity, hycHelperId("total")]));
  return {
    entity,
    source_entity: src || null,
    logged_entity: c.logged_entity || hycFind(hass, "logged") || hycHelperId("logged"),
    last_entity: c.last_entity || hycFind(hass, "last") || hycHelperId("last"),
    script: c.script || hycFind(hass, "script") || hycHelperId("script"),
    custom: !!(c.script || c.logged_entity || c.last_entity),
    customTotal: !!c.entity
  };
}

/* Which helpers exist. */
function hycSetupState(hass, r) {
  const states = (hass && hass.states) || {};
  const found = {
    logged: !!states[r.logged_entity],
    last: !!states[r.last_entity],
    total: !!states[r.entity],
    script: !!states[r.script],
    automation: !!hycFind(hass, "automation")
  };
  const n = HYC_HELPER_ORDER.filter((k) => found[k]).length;
  return { found, n, total: HYC_HELPER_ORDER.length, complete: n === HYC_HELPER_ORDER.length };
}

/* State template of the total of the day: the hydration sensor of the app (in
   mL, converted from L, dL, cL or fl. oz.) plus the water added with the card. */
function hycTotalTemplate(source, logged) {
  const added = "(states('" + logged + "') | float(0))";
  if (!source) return "{{ " + added + " | round(0) | int }}";
  return "{% set u = (state_attr('" + source + "', 'unit_of_measurement') or 'ml') | lower %}" +
    "{% set f = 1000 if u == 'l' else 100 if u == 'dl' else 10 if u == 'cl' else 29.5735 if u in ['fl. oz.', 'fl oz', 'oz'] else 1 %}" +
    "{% set s = states('" + source + "') %}" +
    "{{ ((s | float(0) * f if is_number(s) else 0) + " + added + ") | round(0) | int }}";
}

/* Script that adds water (amount in mL, negative to remove) or undoes the last
   amount (undo: true). All the arithmetic happens in Home Assistant. */
function hycScriptConfig(logged, last) {
  return {
    alias: HYC_HELPERS.script.name,
    description: "Created by the Hydration Card. Adds an amount of water in millilitres to " + logged +
      " (a negative amount removes it) and remembers it in " + last + ", so that undo can remove it again. " +
      "The total of the day is the template sensor \"" + HYC_HELPERS.total.name + "\".",
    icon: HYC_HELPERS.script.icon,
    mode: "queued",
    max: 10,
    fields: {
      amount: {
        name: "Amount",
        description: "Millilitres of water to add; a negative amount removes it.",
        example: 250,
        selector: { number: { min: -HYC_MAX_ONE, max: HYC_MAX_ONE, step: 10, unit_of_measurement: "mL", mode: "box" } }
      },
      undo: {
        name: "Undo",
        description: "Remove the last amount added instead of adding one.",
        default: false,
        selector: { boolean: {} }
      }
    },
    /* Three variables steps: a step never reads a variable of the same step,
       so the script works even when the keys are saved in another order
       (some tools write them in alphabetical order). */
    sequence: [
      {
        variables: {
          current: "{{ states('" + logged + "') | float(0) }}",
          last: "{{ states('" + last + "') | float(0) }}",
          undo_last: "{{ undo | default(false) | bool(false) }}"
        }
      },
      { variables: { change: "{{ (0 - last) if undo_last else (amount | default(0) | float(0)) }}" } },
      { variables: { total: "{{ [0, [" + HYC_MAX_DAY + ", current + change] | min] | max }}" } },
      { action: "input_number.set_value", target: { entity_id: logged }, data: { value: "{{ total }}" } },
      {
        action: "input_number.set_value",
        target: { entity_id: last },
        data: { value: "{{ 0 if undo_last else ([" + HYC_MAX_ONE + ", change] | min if change > 0 else last) }}" }
      }
    ]
  };
}

/* Variables read by a Jinja template: identifiers outside strings that are not
   filters, tests, functions, attributes or keywords. */
const HYC_JINJA_WORDS = ["if", "else", "elif", "and", "or", "not", "in", "is", "none", "None", "true", "false",
  "True", "False", "set", "endif", "for", "endfor"];
function hycTemplateNames(tpl) {
  const s = String(tpl == null ? "" : tpl).replace(/'[^']*'|"[^"]*"/g, "''");
  const out = [];
  const re = /[A-Za-z_]\w*/g;
  let m;
  while ((m = re.exec(s))) {
    const before = s.slice(0, m.index).replace(/\s+$/, "");
    const prev = before.slice(-1);
    const after = s.slice(m.index + m[0].length).replace(/^\s+/, "");
    if (prev === "|" || prev === "." || /\bis$/.test(before) || after[0] === "(") continue;
    if (/\d/.test(s[m.index - 1] || "")) continue;
    if (HYC_JINJA_WORDS.indexOf(m[0]) >= 0 || out.indexOf(m[0]) >= 0) continue;
    out.push(m[0]);
  }
  return out;
}

/* Variables steps of a sequence that read a variable defined in the same step
   (they work only if the order of the keys is kept): "change <- last". */
function hycSelfRefs(sequence) {
  const out = [];
  for (const step of sequence || []) {
    const v = step && step.variables;
    if (!v || typeof v !== "object") continue;
    const keys = Object.keys(v);
    for (const k of keys) {
      for (const n of hycTemplateNames(v[k])) if (n !== k && keys.indexOf(n) >= 0) out.push(k + " <- " + n);
    }
  }
  return out;
}

/* A script created by an earlier version of the card, with one variables step
   that breaks when its keys are reordered. */
function hycScriptNeedsRepair(cfg) {
  return !!(cfg && typeof cfg === "object" && /^Created by the Hydration Card/.test(String(cfg.description || "")) &&
    Array.isArray(cfg.sequence) && hycSelfRefs(cfg.sequence).length > 0);
}

/* Rewrites the sequence of the card's own script when it needs it, keeping the
   rest of its configuration and the helpers it points to. "repaired", "ok" or
   "skipped" (not readable: a YAML script, no permission, another script). */
async function hycRepairScript(hass, scriptId) {
  if (!hass || !hass.callApi || !scriptId) return "skipped";
  const obj = String(scriptId).split(".")[1];
  let cfg;
  try {
    cfg = await hass.callApi("GET", "config/script/config/" + obj);
  } catch (e) {
    return "skipped";
  }
  if (!hycScriptNeedsRepair(cfg)) return "ok";
  const ids = cfg.sequence.filter((s) => s && (s.action || s.service) === "input_number.set_value")
    .map((s) => s.target && s.target.entity_id);
  if (ids.length !== 2 || ids.some((id) => typeof id !== "string")) return "skipped";
  const fresh = hycScriptConfig(ids[0], ids[1]);
  await hass.callApi("POST", "config/script/config/" + obj, Object.assign({}, cfg, { sequence: fresh.sequence }));
  return "repaired";
}

/* One check per script and page. */
const HYC_REPAIR = {};
function hycRepairOnce(hass, scriptId) {
  if (!HYC_REPAIR[scriptId]) {
    HYC_REPAIR[scriptId] = hycRepairScript(hass, scriptId).catch((e) => {
      delete HYC_REPAIR[scriptId];
      console.warn("HYDRATION-CARD: could not update the script", e);
      return "skipped";
    });
  }
  return HYC_REPAIR[scriptId];
}

/* Automation that starts the count again at midnight, and at startup when
   Home Assistant was off at midnight (the last run of the script is before
   today). The keys work on every supported Home Assistant version. */
function hycAutomationConfig(script, logged, last) {
  return {
    alias: HYC_HELPERS.automation.name,
    description: "Created by the Hydration Card. At midnight, and at startup if Home Assistant was off at midnight, " +
      "sets " + logged + " and " + last + " back to 0, so that the total of the day starts again from the " +
      "hydration sensor of the app. Delete it together with the other helpers if you stop using the card.",
    mode: "single",
    trigger: [
      { platform: "time", at: "00:00:00", id: "midnight" },
      { platform: "homeassistant", event: "start", id: "start" }
    ],
    condition: [{
      condition: "template",
      value_template: "{% set t = state_attr('" + script + "', 'last_triggered') %}" +
        "{{ trigger.id == 'midnight' or (t is not none and as_local(t).date() < now().date()) }}"
    }],
    action: [{ action: "input_number.set_value", target: { entity_id: [logged, last] }, data: { value: 0 } }]
  };
}

function hycErrText(err) {
  if (!err) return "unknown error";
  if (typeof err === "string") return err;
  if (err.body && err.body.message) return String(err.body.message);
  if (err.message) return String(err.message);
  if (err.error) return String(err.error);
  if (typeof err.body === "string" && err.body) return err.body;
  try { return JSON.stringify(err); } catch (e) { return String(err); }
}

function hycDelay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/* Resolves when check() is truthy, false after timeout ms. */
async function hycWaitFor(check, timeout, step) {
  const end = Date.now() + timeout;
  for (;;) {
    if (check()) return true;
    if (Date.now() >= end) return false;
    await hycDelay(step || 200);
  }
}

/* Creates the missing helpers and reuses the existing ones. The number helpers
   use the storage-collection WebSocket command, the sensor the config flow of
   the Template integration (like the Helpers page of Home Assistant), the
   script and the automation their config API. Returns the entity ids. */
async function hycCreateHelpers(hass, config, waitMs) {
  const wait = waitMs === undefined ? 300 : waitMs;
  const out = { created: 0, reused: 0, error: null, ids: {} };
  const states = (hass && hass.states) || {};
  const r = hycResolve(config, hass);
  const registry = async (match) => {
    for (let i = 0; i < 3; i++) {
      await hycDelay(i === 0 ? wait : wait * 3);
      const reg = await hass.callWS({ type: "config/entity_registry/list" });
      const e = (reg || []).find(match);
      if (e) return e.entity_id;
    }
    return null;
  };
  const api = () => {
    if (!hass.callApi) throw new Error("callApi not available");
    return hass.callApi.bind(hass);
  };
  try {
    /* 1-2. water added today and last amount */
    for (const k of ["logged", "last"]) {
      const spec = HYC_HELPERS[k];
      const id = k === "logged" ? r.logged_entity : r.last_entity;
      if (states[id]) {
        out.ids[k] = id;
        out.reused += 1;
        continue;
      }
      const item = await hass.callWS(Object.assign({ type: spec.domain + "/create", name: spec.name, icon: spec.icon }, spec.data));
      out.created += 1;
      out.ids[k] = (await registry((e) => e.platform === spec.domain && e.unique_id === item.id)) || spec.domain + "." + item.id;
    }

    /* 3. total of the day */
    const total = HYC_HELPERS.total;
    if (states[r.entity]) {
      out.ids.total = r.entity;
      out.reused += 1;
    } else {
      const call = api();
      let step = await call("POST", "config/config_entries/flow", { handler: "template", show_advanced_options: false });
      if (step.type === "menu") step = await call("POST", "config/config_entries/flow/" + step.flow_id, { next_step_id: "sensor" });
      if (step.type !== "form") throw new Error("template: unexpected step " + step.type);
      const res = await call("POST", "config/config_entries/flow/" + step.flow_id, {
        name: total.name, state: hycTotalTemplate(r.source_entity, out.ids.logged),
        unit_of_measurement: "mL", state_class: "measurement"
      });
      if (res.type !== "create_entry") throw new Error("template: " + (res.errors ? JSON.stringify(res.errors) : res.type));
      out.created += 1;
      const entryId = res.result && typeof res.result === "object" ? res.result.entry_id : res.result;
      out.ids.total = (entryId && (await registry((e) => e.config_entry_id === entryId && e.entity_id.indexOf("sensor.") === 0))) ||
        hycHelperId("total");
      try {
        await hass.callWS({ type: "config/entity_registry/update", entity_id: out.ids.total, icon: total.icon });
      } catch (e) {
        /* the icon is only cosmetic */
      }
    }

    /* 4. script that adds water */
    if (states[r.script]) {
      out.ids.script = r.script;
      out.reused += 1;
    } else {
      const objectId = hycSlug(HYC_HELPERS.script.name);
      await api()("POST", "config/script/config/" + objectId, hycScriptConfig(out.ids.logged, out.ids.last));
      out.created += 1;
      out.ids.script = "script." + objectId;
    }

    /* 5. reset at midnight */
    const automation = hycFind(hass, "automation");
    if (automation) {
      out.ids.automation = automation;
      out.reused += 1;
    } else {
      await api()("POST", "config/automation/config/" + Date.now(), hycAutomationConfig(out.ids.script, out.ids.logged, out.ids.last));
      out.created += 1;
      out.ids.automation = hycHelperId("automation");
    }
  } catch (err) {
    out.error = hycErrText(err);
  }
  return out;
}

/* One creation at a time for every card of the page. */
let HYC_SETUP = null;
function hycSetup(hass, config) {
  if (!HYC_SETUP) {
    HYC_SETUP = hycCreateHelpers(hass, config).then((r) => {
      HYC_SETUP = null;
      return r;
    }, (e) => {
      HYC_SETUP = null;
      return { created: 0, reused: 0, error: hycErrText(e), ids: {} };
    });
  }
  return HYC_SETUP;
}

/* Points the total of the day (a template helper) to another hydration sensor,
   through the options flow of the Template integration. */
async function hycUpdateSource(hass, totalId, source, logged) {
  const reg = await hass.callWS({ type: "config/entity_registry/get", entity_id: totalId });
  if (!reg || reg.platform !== "template" || !reg.config_entry_id) throw new Error(totalId + " is not a template helper");
  if (!hass.callApi) throw new Error("callApi not available");
  const step = await hass.callApi("POST", "config/config_entries/options/flow", { handler: reg.config_entry_id, show_advanced_options: false });
  if (step.type !== "form") throw new Error("template: unexpected step " + step.type);
  const res = await hass.callApi("POST", "config/config_entries/options/flow/" + step.flow_id, {
    state: hycTotalTemplate(source, logged), unit_of_measurement: "mL", state_class: "measurement"
  });
  if (res.type !== "create_entry") throw new Error("template: " + (res.errors ? JSON.stringify(res.errors) : res.type));
}

/* Quick buttons: the ones with an amount above 0. */
function hycPresets(config, lang) {
  const c = Object.assign({}, HYC_DEFAULTS, config || {});
  const out = [];
  for (let i = 1; i <= HYC_PRESETS; i++) {
    const ml = Number(c["preset" + i + "_ml"]);
    if (!(ml > 0)) continue;
    out.push({ i, ml: Math.min(ml, HYC_MAX_ONE), name: c["preset" + i + "_name"] || hycT(lang, "p" + i), icon: c["preset" + i + "_icon"] || HYC_DEFAULTS.icon });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

const HYC_CSS =
  "ha-card{padding:12px 16px 14px;position:relative;overflow:hidden}" +
  ".head{display:flex;align-items:center;gap:10px;padding:2px 0 10px}" +
  ".hic{width:38px;height:38px;min-width:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--cyan-color,#00bcd4);background:color-mix(in srgb, var(--cyan-color,#00bcd4) 20%, transparent)}" +
  ".hic ha-icon{--mdc-icon-size:21px}" +
  ".ht{flex:1;min-width:0}" +
  ".htitle{font-size:16px;font-weight:600;color:var(--primary-text-color);line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  ".hsub{font-size:11.5px;color:var(--secondary-text-color);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  ".chip{font-size:12px;font-weight:700;border-radius:12px;padding:4px 12px;color:#fff;background:var(--cyan-color,#00bcd4);white-space:nowrap}" +
  ".chip.done{background:var(--green-color,#4caf50)}" +
  ".wrap{display:flex;align-items:center;gap:16px;cursor:pointer;border-radius:12px;outline:none}" +
  ".wrap:focus-visible{box-shadow:0 0 0 2px var(--cyan-color,#00bcd4)}" +
  ".glass{flex:0 0 92px}" +
  ".glass svg{display:block;width:92px;height:auto}" +
  ".side{flex:1;min-width:0;position:relative}" +
  ".val{font-size:28px;font-weight:700;color:var(--primary-text-color);line-height:1.1;transition:transform .18s ease}" +
  ".val.bump{transform:scale(1.06)}" +
  ".val .of{font-size:13px;font-weight:400;color:var(--secondary-text-color)}" +
  ".rem{font-size:12px;color:var(--secondary-text-color);margin-top:2px}" +
  ".src{font-size:11px;color:var(--secondary-text-color);margin-top:2px;opacity:.85}" +
  ".msg{font-size:13px;font-weight:600;color:var(--cyan-color,#00bcd4);margin-top:8px;line-height:1.35}" +
  ".msg.done{color:var(--green-color,#4caf50)}" +
  ".cups{display:flex;flex-wrap:wrap;gap:2px;margin-top:10px}" +
  ".cups ha-icon{--mdc-icon-size:18px;color:color-mix(in srgb, var(--primary-text-color) 22%, transparent)}" +
  ".cups ha-icon.full{color:var(--cyan-color,#00bcd4)}" +
  ".cupcap{font-size:10.5px;color:var(--secondary-text-color);margin-top:3px}" +
  ".toast{position:absolute;right:0;top:-6px;font-size:14px;font-weight:700;color:var(--cyan-color,#00bcd4);opacity:0;pointer-events:none;transform:translateY(6px);transition:opacity .2s ease,transform .2s ease}" +
  ".toast.show{opacity:1;transform:translateY(-8px)}" +
  ".toast.neg{color:var(--orange-color,#ff9800)}" +
  ".add{margin-top:14px;padding-top:12px;border-top:1px solid var(--divider-color,rgba(127,127,127,.2))}" +
  ".addlbl{font-size:11px;font-weight:600;letter-spacing:.3px;text-transform:uppercase;color:var(--secondary-text-color);margin-bottom:8px}" +
  ".grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}" +
  "@media (max-width:420px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}" +
  ".pb{appearance:none;border:0;cursor:pointer;font:inherit;color:var(--primary-text-color);background:color-mix(in srgb, var(--cyan-color,#00bcd4) 12%, transparent);border-radius:16px;padding:10px 6px 9px;display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;transition:transform .12s ease,background .15s ease,box-shadow .15s ease;-webkit-tap-highlight-color:transparent}" +
  ".pb:hover{background:color-mix(in srgb, var(--cyan-color,#00bcd4) 20%, transparent)}" +
  ".pb:active,.pb.busy{transform:scale(.94);background:color-mix(in srgb, var(--cyan-color,#00bcd4) 32%, transparent)}" +
  ".pb:focus-visible{outline:2px solid var(--cyan-color,#00bcd4);outline-offset:2px}" +
  ".pb[disabled]{opacity:.5;cursor:default;transform:none}" +
  ".pbic{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--cyan-color,#00bcd4);background:color-mix(in srgb, var(--cyan-color,#00bcd4) 18%, transparent)}" +
  ".pbic ha-icon{--mdc-icon-size:24px}" +
  ".pbname{font-size:12px;font-weight:600;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}" +
  ".pbml{font-size:11px;color:var(--secondary-text-color);line-height:1.1}" +
  ".undo{margin-top:8px;display:flex;justify-content:flex-end}" +
  ".ub{appearance:none;border:0;cursor:pointer;font:inherit;font-size:12px;font-weight:600;color:var(--secondary-text-color);background:transparent;border-radius:12px;padding:6px 10px;display:inline-flex;align-items:center;gap:6px;transition:background .15s ease,color .15s ease}" +
  ".ub ha-icon{--mdc-icon-size:16px}" +
  ".ub:hover{background:color-mix(in srgb, var(--primary-text-color) 8%, transparent);color:var(--primary-text-color)}" +
  ".ub:active{transform:scale(.96)}" +
  ".ub:focus-visible{outline:2px solid var(--cyan-color,#00bcd4);outline-offset:2px}" +
  ".note{font-size:12px;line-height:1.4;color:var(--secondary-text-color);margin-top:8px}" +
  ".note.err{color:var(--error-color,#db4437)}" +
  "[hidden]{display:none!important}";

/* The glass: a rounded trapezoid; water with an animated wave and bubbles. */
function hycGlassSvg(p) {
  const cy = "var(--cyan-color, #00bcd4)";
  const topY = 14, botY = 130;
  const lvl = Math.max(0, Math.min(1, p));
  const waterY = botY - lvl * (botY - topY - 4);
  let bubbles = "";
  if (lvl > 0.08) {
    const bys = [[42, 2.5, "3.2s", "0s"], [56, 2, "2.6s", "0.8s"], [49, 1.6, "3.8s", "1.6s"]];
    for (const b of bys) {
      bubbles += '<circle cx="' + b[0] + '" r="' + b[1] + '" fill="#fff" opacity="0.5">' +
        '<animate attributeName="cy" from="' + (botY - 6) + '" to="' + (waterY + 8) + '" dur="' + b[2] + '" begin="' + b[3] + '" repeatCount="indefinite"/>' +
        '<animate attributeName="opacity" values="0;0.55;0" dur="' + b[2] + '" begin="' + b[3] + '" repeatCount="indefinite"/></circle>';
    }
  }
  const wave = lvl > 0 && lvl < 1
    ? '<g transform="translate(0 ' + waterY.toFixed(1) + ')"><g><animateTransform attributeName="transform" type="translate" from="-40 0" to="0 0" dur="2.8s" repeatCount="indefinite"/>' +
      '<path d="M0 0 Q10 -4 20 0 T40 0 T60 0 T80 0 T100 0 T120 0 T140 0 V20 H0 Z" fill="' + cy + '"/></g></g>'
    : "";
  const outline = "M28 12 L72 12 Q76 12 75.6 16 L70 126 Q69.7 132 64 132 L36 132 Q30.3 132 30 126 L24.4 16 Q24 12 28 12 Z";
  const top = lvl >= 1 ? topY - 4 : waterY;
  const fill = '<rect x="20" y="' + top.toFixed(1) + '" width="60" height="' + (botY - top + 6).toFixed(1) + '" fill="' + cy + '"/>';
  return '<defs><clipPath id="hycGlass"><path d="' + outline + '"/></clipPath></defs>' +
    '<g clip-path="url(#hycGlass)">' + fill + wave + bubbles + "</g>" +
    '<path d="' + outline + '" fill="none" stroke="color-mix(in srgb, var(--primary-text-color) 35%, transparent)" stroke-width="3" stroke-linejoin="round"/>';
}

class HydrationCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement(HYC_EDITOR_TAG);
  }

  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    this._c = Object.assign({}, HYC_DEFAULTS, config);
    this._built = false;
    this._sig = null;
    this._src = null;
    if (this.isConnected || this._h) this._build();
  }

  getCardSize() {
    return this._c && this._c.show_buttons !== false ? 5 : 3;
  }

  getGridOptions() {
    return { columns: 12, rows: "auto" };
  }

  connectedCallback() {
    if (!this._built && this._c) this._build();
  }

  set hass(h) {
    this._h = h;
    if (!this._c) return;
    if (!this._built || hycLocaleKey(h) !== this._lkey) this._build();
    else this._render();
  }

  get hass() {
    return this._h;
  }

  /* Entities in use; the discovery of the hydration sensor runs again only
     when the entity registry changes or every minute. */
  _resolve() {
    const h = this._h;
    const now = Date.now();
    const s = this._src;
    if (!s || s.entities !== (h && h.entities) || now - s.at > 60000) {
      const c = this._c || {};
      const entity = c.entity || hycFind(h, "total") || hycHelperId("total");
      this._src = { entities: h && h.entities, at: now, id: hycDiscoverSource(h, [entity, hycHelperId("total")]) };
    }
    return hycResolve(this._c, h, this._src.id);
  }

  _build() {
    if (!this._c) return;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const c = this._c;
    const lang = hycLang(this._h);
    this._lang = lang;
    this._lkey = hycLocaleKey(this._h);
    const presets = hycPresets(c, lang);
    const canAdd = c.show_buttons !== false && presets.length > 0;
    let btns = "";
    for (const p of presets) {
      const amount = hycAmount(this._h, p.ml);
      btns += '<button type="button" class="pb" data-ml="' + p.ml + '" title="' + hycEsc(hycT(lang, "add", { amount })) +
        '" aria-label="' + hycEsc(hycT(lang, "add", { amount })) + '">' +
        '<span class="pbic"><ha-icon icon="' + hycEsc(p.icon) + '"></ha-icon></span>' +
        '<span class="pbname">' + hycEsc(p.name) + "</span>" +
        '<span class="pbml">+' + hycEsc(amount) + "</span></button>";
    }
    this.shadowRoot.innerHTML =
      "<style>" + HYC_CSS + "</style>" +
      '<ha-card><div class="head"><div class="hic"><ha-icon icon="' + hycEsc(c.icon || HYC_DEFAULTS.icon) + '"></ha-icon></div>' +
      '<div class="ht"><div class="htitle">' + hycEsc(c.title || hycT(lang, "title")) + "</div>" +
      '<div class="hsub" id="hsub"></div></div>' +
      '<span class="chip" id="chip">--%</span></div>' +
      '<div class="wrap" id="wrap" role="button" tabindex="0" aria-label="' + hycEsc(hycT(lang, "details")) + '">' +
      '<div class="glass"><svg id="svg" viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg></div>' +
      '<div class="side"><div class="toast" id="toast" aria-live="polite"></div>' +
      '<div class="val" id="valbox"><span id="v">--</span> <span class="of" id="of"></span></div>' +
      '<div class="rem" id="rem"></div><div class="src" id="src" hidden></div><div class="msg" id="msg"></div>' +
      '<div class="cups" id="cups" hidden></div><div class="cupcap" id="cupcap" hidden></div></div></div>' +
      (canAdd
        ? '<div class="add"><div class="addlbl">' + hycEsc(hycT(lang, "add_water")) + '</div><div class="grid" id="grid">' + btns + "</div>" +
          '<div class="undo" id="undo" hidden><button type="button" class="ub" id="ubtn"><ha-icon icon="mdi:undo-variant"></ha-icon>' +
          '<span id="ulbl">' + hycEsc(hycT(lang, "undo")) + "</span></button></div></div>"
        : "") +
      '<div class="note" id="note" hidden></div></ha-card>';
    const root = this.shadowRoot;
    const wrap = root.getElementById("wrap");
    const more = () => this._moreInfo();
    wrap.addEventListener("click", more);
    wrap.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        more();
      }
    });
    const grid = root.getElementById("grid");
    if (grid) grid.addEventListener("click", (ev) => {
      const b = ev.target && ev.target.closest ? ev.target.closest("button.pb") : null;
      if (!b) return;
      ev.stopPropagation();
      this._add(Number(b.dataset.ml), b);
    });
    const ubtn = root.getElementById("ubtn");
    if (ubtn) ubtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      this._undo();
    });
    this._built = true;
    this._sig = null;
    this._render();
  }

  _moreInfo() {
    if (!this._h) return;
    const r = this._resolve();
    const st = this._h.states || {};
    const id = st[r.entity] ? r.entity : (r.source_entity && st[r.source_entity] ? r.source_entity : null);
    if (!id) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: id }, bubbles: true, composed: true }));
  }

  /* What the card shows. Before the helpers exist, the hydration sensor of the
     app (or nothing yet: 0). */
  _values() {
    const h = this._h, c = this._c;
    const r = this._resolve();
    const setup = hycSetupState(h, r);
    let value;
    if (h.states && h.states[r.entity]) value = hycStateMl(h, r.entity);
    else if (!r.customTotal && !setup.found.total) {
      const src = r.source_entity ? hycStateMl(h, r.source_entity) : null;
      value = src === null ? 0 : src;
    } else value = null;
    const target = Number(c.target) > 0 ? Number(c.target) : HYC_DEFAULTS.target;
    return {
      r, setup, value, target,
      source: r.source_entity ? hycStateMl(h, r.source_entity) : null,
      logged: hycStateMl(h, r.logged_entity),
      last: hycStateMl(h, r.last_entity)
    };
  }

  _render() {
    const h = this._h, c = this._c;
    if (!h || !c || !this._built) return;
    const root = this.shadowRoot;
    const lang = this._lang;
    const d = this._values();
    const v = d.value, target = d.target;
    const sig = [v, d.source, d.logged, d.last, target].join("|");
    if (sig === this._sig) return;
    this._sig = sig;
    const p = v === null ? 0 : v / target;
    const done = v !== null && v >= target;
    root.getElementById("hsub").textContent = hycT(lang, "goal", { amount: hycLitres(h, target) });
    root.getElementById("of").textContent = "/ " + hycLitres(h, target);
    const chip = root.getElementById("chip");
    chip.textContent = v === null ? "--%" : Math.round(Math.min(999, p * 100)) + "%";
    chip.className = "chip" + (done ? " done" : "");
    root.getElementById("v").textContent = v === null ? "--" : hycLitres(h, v);
    root.getElementById("rem").textContent = v === null ? hycT(lang, "unavailable")
      : (done ? hycT(lang, "over", { amount: hycLitres(h, v - target) }) : hycT(lang, "left", { amount: hycLitres(h, target - v) }));
    const src = root.getElementById("src");
    const showSrc = v !== null && d.source !== null && d.source > 0 && d.logged !== null && d.logged > 0;
    src.hidden = !showSrc;
    if (showSrc) src.textContent = hycT(lang, "split", { source: hycAmount(h, d.source), logged: hycAmount(h, d.logged) });
    const msg = root.getElementById("msg");
    msg.textContent = v === null ? "" : hycT(lang, hycMessageKey(p));
    msg.className = "msg" + (done ? " done" : "");
    root.getElementById("svg").innerHTML = hycGlassSvg(p);
    const cups = root.getElementById("cups");
    const cupcap = root.getElementById("cupcap");
    const showCups = c.show_glasses !== false && v !== null;
    cups.hidden = !showCups;
    cupcap.hidden = !showCups;
    if (showCups) {
      const gs = Number(c.glass_size) > 0 ? Number(c.glass_size) : HYC_DEFAULTS.glass_size;
      const tot = Math.max(1, Math.min(16, Math.ceil(target / gs)));
      const full = Math.max(0, Math.min(tot, Math.floor(v / gs)));
      let ch = "";
      for (let i = 0; i < tot; i++) {
        ch += '<ha-icon icon="' + (i < full ? "mdi:cup" : "mdi:cup-outline") + '"' + (i < full ? ' class="full"' : "") + "></ha-icon>";
      }
      cups.innerHTML = ch;
      cupcap.textContent = hycT(lang, "glasses", { full, total: tot, size: hycAmount(h, gs) });
    }
    const undo = root.getElementById("undo");
    if (undo) {
      const showUndo = d.last !== null && d.last > 0;
      undo.hidden = !showUndo;
      if (showUndo) root.getElementById("ulbl").textContent = hycT(lang, "undo_amount", { amount: hycAmount(h, d.last) });
    }
  }

  _toast(text, neg) {
    const t = this.shadowRoot.getElementById("toast");
    const vb = this.shadowRoot.getElementById("valbox");
    t.textContent = text;
    t.className = "toast show" + (neg ? " neg" : "");
    vb.classList.add("bump");
    setTimeout(() => vb.classList.remove("bump"), 220);
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => { t.className = "toast" + (neg ? " neg" : ""); }, 1400);
  }

  _note(text, err) {
    const n = this.shadowRoot && this.shadowRoot.getElementById("note");
    if (!n) return;
    n.hidden = !text;
    n.textContent = text || "";
    n.className = "note" + (err ? " err" : "");
  }

  /* The script to call, after creating the helpers when they are missing. */
  async _script() {
    const lang = this._lang;
    let r = this._resolve();
    const setup = hycSetupState(this._h, r);
    if (!setup.complete && !r.custom) {
      const admin = !!(this._h.user && this._h.user.is_admin);
      if (admin) {
        this._note(hycT(lang, "setting_up"), false);
        const res = await hycSetup(this._h, this._c);
        if (res.error) throw { hyc: hycT(lang, "setup_fail", { error: res.error }) };
        this._note(null);
        if (res.ids.script) r = Object.assign({}, r, { script: res.ids.script });
      } else if (!setup.found.script) {
        throw { hyc: hycT(lang, "need_admin"), quiet: true };
      }
    }
    const id = r.script;
    const obj = id.split(".")[1];
    /* a script of an earlier version is repaired before its first use */
    if (this._h.user && this._h.user.is_admin && this._h.states && this._h.states[id]) await hycRepairOnce(this._h, id);
    const ok = await hycWaitFor(() => {
      const hh = this._h;
      if (!hh) return false;
      if (hh.services) return !!(hh.services.script && hh.services.script[obj]);
      return !!(hh.states && hh.states[id]);
    }, 10000);
    if (!ok) throw { hyc: hycT(lang, "no_script", { script: id }) };
    return obj;
  }

  _fail(e) {
    hycHaptic("failure");
    if (e && e.hyc) {
      this._note(e.hyc, !e.quiet);
      if (!e.quiet) this._toast(hycT(this._lang, "error"), true);
      return;
    }
    this._toast(hycT(this._lang, "error"), true);
    this._note(hycT(this._lang, "log_fail", { error: hycErrText(e) }), true);
    console.warn("HYDRATION-CARD: the script failed", e);
  }

  async _add(ml, btn) {
    if (this._busy || !this._h || !(ml > 0)) return;
    this._busy = true;
    if (btn) btn.classList.add("busy");
    hycHaptic("light");
    try {
      const obj = await this._script();
      await this._h.callService("script", obj, { amount: ml });
      this._toast("+" + hycAmount(this._h, ml), false);
      this._note(null);
      hycHaptic("success");
    } catch (e) {
      this._fail(e);
    } finally {
      this._busy = false;
      if (btn) setTimeout(() => btn.classList.remove("busy"), 160);
    }
  }

  async _undo() {
    if (this._busy || !this._h) return;
    const last = this._values().last || 0;
    this._busy = true;
    hycHaptic("light");
    try {
      const obj = await this._script();
      await this._h.callService("script", obj, { undo: true });
      this._toast("-" + hycAmount(this._h, last), true);
      this._note(null);
      hycHaptic("success");
    } catch (e) {
      this._fail(e);
    } finally {
      this._busy = false;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

async function hycEnsureHaForm() {
  if (customElements.get("ha-form")) return;
  try {
    const helpers = await window.loadCardHelpers();
    const card = await helpers.createCardElement({ type: "entities", entities: [] });
    if (card && card.constructor && card.constructor.getConfigElement) await card.constructor.getConfigElement();
  } catch (e) {
    /* ha-form is defined by the dashboard editor anyway */
  }
  await Promise.race([customElements.whenDefined("ha-form"), new Promise((r) => setTimeout(r, 2000))]);
}

function hycEditorSchema(lang) {
  const amount = (min) => ({ number: { min, max: HYC_MAX_ONE, step: 10, mode: "box", unit_of_measurement: "mL" } });
  const presets = [];
  for (let i = 1; i <= HYC_PRESETS; i++) {
    presets.push({
      name: "preset" + i, type: "expandable", flatten: true, title: hycT(lang, "ed_preset", { n: i }), schema: [
        { type: "grid", name: "", schema: [
          { name: "preset" + i + "_name", selector: { text: {} } },
          { name: "preset" + i + "_ml", selector: amount(0) }
        ] },
        { name: "preset" + i + "_icon", selector: { icon: {} } }
      ]
    });
  }
  return [
    { type: "grid", name: "", schema: [
      { name: "title", selector: { text: {} } },
      { name: "icon", selector: { icon: {} } }
    ] },
    { type: "grid", name: "", schema: [
      { name: "target", selector: { number: { min: 500, max: HYC_MAX_DAY, step: 50, mode: "box", unit_of_measurement: "mL" } } },
      { name: "glass_size", selector: amount(50) }
    ] },
    { type: "grid", name: "", schema: [
      { name: "show_glasses", selector: { boolean: {} } },
      { name: "show_buttons", selector: { boolean: {} } }
    ] }
  ].concat(presets, [{
    name: "helpers", type: "expandable", flatten: true, title: hycT(lang, "ed_entities"), schema: [
      { name: "source_entity", selector: { entity: { domain: "sensor" } } },
      { name: "entity", selector: { entity: { domain: "sensor" } } },
      { name: "logged_entity", selector: { entity: { domain: ["input_number", "number"] } } },
      { name: "last_entity", selector: { entity: { domain: ["input_number", "number"] } } },
      { name: "script", selector: { entity: { domain: "script" } } }
    ]
  }]);
}

/* Label of an editor field. */
function hycLabel(lang, name) {
  const m = /^preset\d+_(name|ml|icon)$/.exec(name || "");
  if (m) return hycT(lang, "ed_preset_" + m[1]);
  return name ? hycT(lang, "ed_" + name) : "";
}

/* A clean configuration: no empty values, no defaults (localized names in any
   language included), the hydration sensor only when it is not the one found
   automatically, the helpers only when they are not the card's own, options of
   the earlier inline card renamed. */
function hycCleanConfig(config, hass) {
  const out = Object.assign({}, config);
  for (const k of Object.keys(HYC_LEGACY)) {
    if (out[k] && !out[HYC_LEGACY[k]]) out[HYC_LEGACY[k]] = out[k];
    delete out[k];
  }
  for (const k of HYC_DROPPED) delete out[k];
  const langs = Object.keys(HYC_I18N);
  for (const k of Object.keys(out)) {
    const v = out[k];
    if (v === "" || v === undefined || v === null) delete out[k];
    else if (k in HYC_DEFAULTS && v === HYC_DEFAULTS[k]) delete out[k];
    else if (k === "title" && langs.some((l) => HYC_I18N[l].title === v)) delete out[k];
    else {
      const m = /^preset(\d+)_name$/.exec(k);
      if (m && langs.some((l) => HYC_I18N[l]["p" + m[1]] === v)) delete out[k];
    }
  }
  if (hass) {
    const own = { entity: hycFind(hass, "total") || hycHelperId("total"), logged_entity: hycFind(hass, "logged") || hycHelperId("logged"),
      last_entity: hycFind(hass, "last") || hycHelperId("last"), script: hycFind(hass, "script") || hycHelperId("script") };
    for (const k of Object.keys(own)) if (out[k] === own[k]) delete out[k];
    if (out.source_entity && out.source_entity === hycDiscoverSource(hass, [out.entity || own.entity, hycHelperId("total")])) {
      delete out.source_entity;
    }
  }
  out.type = "custom:" + HYC_TAG;
  return out;
}

class HydrationCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = Object.assign({}, config);
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  async _update() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      if (this._loading) return;
      this._loading = true;
      await hycEnsureHaForm();
      this._loading = false;
      if (this._form) return;
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => hycLabel(hycLang(this._hass), s.name);
      this._form.addEventListener("value-changed", (ev) => this._changed(ev.detail.value || {}));
      this.appendChild(this._form);
    }
    const lang = hycLang(this._hass);
    const r = hycResolve(this._config, this._hass);
    const st = this._hass.states || {};
    const data = Object.assign({}, HYC_DEFAULTS, this._config);
    for (let i = 1; i <= HYC_PRESETS; i++) if (!data["preset" + i + "_name"]) data["preset" + i + "_name"] = hycT(lang, "p" + i);
    data.source_entity = r.source_entity || undefined;
    for (const k of ["entity", "logged_entity", "last_entity", "script"]) data[k] = st[r[k]] || this._config[k] ? r[k] : undefined;
    delete data.type;
    for (const k of Object.keys(HYC_LEGACY).concat(HYC_DROPPED)) delete data[k];
    this._form.hass = this._hass;
    this._form.schema = hycEditorSchema(lang);
    this._form.data = data;
    this._renderHelpersPanel();
    if (this._hass.user && this._hass.user.is_admin && st[r.script] && !this._repairAsked) {
      this._repairAsked = true;
      const done = await hycRepairOnce(this._hass, r.script);
      if (done === "repaired" && !this._hpMsg) {
        this._hpMsg = { text: hycT(lang, "ed_hp_repaired"), err: false };
        this._renderHelpersPanel();
      }
    }
  }

  _changed(value) {
    const before = hycResolve(this._config, this._hass).source_entity;
    this._config = hycCleanConfig(Object.assign({}, this._config, value), this._hass);
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: JSON.parse(JSON.stringify(this._config)) }, bubbles: true, composed: true
    }));
    const after = hycResolve(this._config, this._hass).source_entity;
    if (after !== before) this._syncSource(after);
  }

  /* A new hydration sensor: the total of the day (when it is the card's own
     template helper) is updated to add it. */
  async _syncSource(source) {
    const h = this._hass;
    const r = hycResolve(this._config, h);
    const ent = h.entities && h.entities[r.entity];
    if (r.custom || r.customTotal || !(h.user && h.user.is_admin) || !(h.states && h.states[r.entity])) return;
    if (ent && ent.platform && ent.platform !== "template") return;
    const lang = hycLang(h);
    try {
      await hycUpdateSource(h, r.entity, source, r.logged_entity);
      const name = source && h.states[source] && h.states[source].attributes && h.states[source].attributes.friendly_name;
      this._hpMsg = source ? { text: hycT(lang, "ed_src_done", { source: name || source }), err: false }
        : { text: hycT(lang, "ed_src_none"), err: false };
    } catch (e) {
      this._hpMsg = { text: hycT(lang, "ed_src_fail", { error: hycErrText(e) }), err: true };
    }
    this._renderHelpersPanel();
  }

  /* Status of the helpers, with an optional "Create now" button. */
  _renderHelpersPanel() {
    if (!this._form) return;
    if (!this._hp) {
      const box = document.createElement("div");
      box.className = "hyc-hp";
      box.innerHTML = "<style>" +
        ".hyc-hp{margin-top:16px;padding:12px 14px;border:1px solid var(--divider-color);border-radius:12px}" +
        ".hyc-hp-t{font-weight:500;margin-bottom:4px;color:var(--primary-text-color)}" +
        ".hyc-hp-d{font-size:13px;line-height:1.45;color:var(--secondary-text-color);margin-bottom:10px}" +
        ".hyc-hp-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}" +
        ".hyc-hp button{border:none;border-radius:18px;padding:8px 16px;font:inherit;font-weight:500;cursor:pointer;" +
        "color:var(--text-primary-color,#fff);background:var(--primary-color)}" +
        ".hyc-hp button[hidden]{display:none}" +
        ".hyc-hp button[disabled]{opacity:.55;cursor:default}" +
        ".hyc-hp-s{font-size:13px;color:var(--secondary-text-color)}" +
        ".hyc-hp-s.err{color:var(--error-color,#db4437)}" +
        "</style>" +
        '<div class="hyc-hp-t"></div><div class="hyc-hp-d"></div>' +
        '<div class="hyc-hp-row"><button type="button"></button><span class="hyc-hp-s"></span></div>';
      box.querySelector("button").addEventListener("click", () => this._createHelpers());
      this._hp = box;
      this.appendChild(box);
    }
    const h = this._hass;
    const lang = hycLang(h);
    const admin = !!(h && h.user && h.user.is_admin);
    const r = hycResolve(this._config, h);
    const setup = hycSetupState(h, r);
    this._hp.querySelector(".hyc-hp-t").textContent = hycT(lang, "ed_hp_title");
    this._hp.querySelector(".hyc-hp-d").textContent = hycT(lang, "ed_hp_desc");
    const btn = this._hp.querySelector("button"), st = this._hp.querySelector(".hyc-hp-s");
    btn.textContent = hycT(lang, this._hpBusy ? "ed_hp_busy" : "ed_hp_button");
    btn.hidden = !admin || r.custom || (setup.complete && !this._hpBusy);
    btn.disabled = !!this._hpBusy;
    if (this._hpMsg) {
      st.textContent = this._hpMsg.text;
      st.className = "hyc-hp-s" + (this._hpMsg.err ? " err" : "");
      return;
    }
    st.className = "hyc-hp-s";
    if (r.custom) st.textContent = hycT(lang, "ed_hp_custom");
    else if (setup.complete) st.textContent = hycT(lang, "ed_hp_ready", { n: setup.n, total: setup.total });
    else if (!admin) st.textContent = hycT(lang, "ed_hp_admin");
    else st.textContent = hycT(lang, "ed_hp_missing", { n: setup.n, total: setup.total });
  }

  async _createHelpers() {
    if (this._hpBusy || !this._hass || !this._config) return;
    const lang = hycLang(this._hass);
    this._hpBusy = true;
    this._hpMsg = null;
    this._renderHelpersPanel();
    const r = await hycSetup(this._hass, this._config);
    this._hpBusy = false;
    this._hpMsg = r.error
      ? { text: hycT(lang, "ed_hp_fail", { error: r.error }), err: true }
      : { text: hycT(lang, "ed_hp_done", { created: r.created, reused: r.reused }), err: false };
    this._update();
  }
}

/* ------------------------------------------------------------------ */
/* Registration                                                        */
/* ------------------------------------------------------------------ */

if (customElements.get(HYC_TAG)) {
  console.warn("HYDRATION-CARD: another copy of the card is already loaded; remove the duplicate resource.");
} else {
  customElements.define(HYC_TAG, HydrationCard);
  customElements.define(HYC_EDITOR_TAG, HydrationCardEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: HYC_TAG,
    name: "Hydration Card",
    description: "Water drunk today in an animated glass, with quick buttons to add a glass or a bottle and undo.",
    preview: true,
    documentationURL: HYC_REPO_URL
  });
  console.info("%c HYDRATION-CARD %c v" + HYC_VERSION + " ",
    "background:#00bcd4;color:#000;border-radius:4px 0 0 4px;padding:2px 6px",
    "background:#444;color:#fff;border-radius:0 4px 4px 0;padding:2px 6px");
}
