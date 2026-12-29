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
  setTimeout,
  clearTimeout
};
vm.createContext(ctx);
vm.runInContext(
  src + "\n;globalThis.__api = { HYC_I18N, HYC_DEFAULTS, HYC_HELPERS, HYC_HELPER_ORDER, HYC_MAX_DAY, HYC_MAX_ONE," +
  " HYC_FIGURES, HYC_ZONES, HYC_VIEWBOX, hycStageKey, hycParseTime, hycTimeZone, hycMinutesIn, hycDateKey, hycEntityMinutes," +
  " hycWakeBed, hycSchedule, hycPace, hycZones, hycStreak, hycClock, hycDueClock, hycColor, hycGlassesLeft, hycPrimary," +
  " hycFigureSvg, hycWaterLevel," +
  " hycLang, hycLocale, hycT, hycEsc, hycNumber, hycLitres, hycAmount, hycFactor, hycStateMl, hycMessageKey," +
  " hycSlug, hycHelperId, hycFind, hycDiscoverSource, hycResolve, hycSetupState, hycTotalTemplate," +
  " hycScriptConfig, hycAutomationConfig, hycCreateHelpers, hycUpdateSource, hycPresets, hycEditorSchema," +
  " hycLabel, hycCleanConfig, hycGlassSvg, hycTemplateNames, hycSelfRefs, hycScriptNeedsRepair, hycRepairScript, hycCheckScript, hycScriptKey, hycReadSource, hycIsReset," +
  " hycQueue, hycWithTimeout, HYC_QUEUE_MAX, hycExpect, hycShown, hycFindWords };",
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
  walk(api.hycEditorSchema("en", { layout: "classic" }));
  for (const n of ["preset4_icon", "script", "source_entity", "layout", "figure", "color", "wake_time", "bed_entity",
    "show_zones", "show_streak", "show_schedule_note", "primary_preset", "icon", "show_glasses"]) assert.ok(names.includes(n), n);
  for (const lang of Object.keys(api.HYC_I18N)) {
    for (const n of names) {
      const label = api.hycLabel(lang, n);
      assert.ok(label && label.indexOf("ed_") !== 0, "label of " + n + " in " + lang);
    }
  }
  const titles = api.hycEditorSchema("it").filter((s) => s.type === "expandable").map((s) => s.title);
  assert.deepEqual(plain(titles), ["Orari", "Pulsante 1", "Pulsante 2", "Pulsante 3", "Pulsante 4", "Sensori e helper"]);
  /* options of the selects are localized */
  const layout = api.hycEditorSchema("it").find((s) => s.name === "layout");
  assert.deepEqual(plain(layout.selector.select.options), [{ value: "body", label: "Corpo che si riempie d'acqua" },
    { value: "classic", label: "Bicchiere classico" }]);
  /* each layout shows only its own options */
  const flat = (cfg) => { const out = []; const w = (l) => l.forEach((x) => (x.schema ? w(x.schema) : out.push(x.name))); w(api.hycEditorSchema("en", cfg)); return out; };
  assert.ok(!flat({}).includes("show_glasses") && !flat({}).includes("icon"));
  assert.ok(!flat({ layout: "classic" }).includes("figure") && !flat({ layout: "classic" }).includes("wake_time"));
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

test("messages of the classic layout for every stage of the goal", () => {
  assert.deepEqual([0, 0.1, 0.3, 0.6, 0.9, 1, 1.4].map(api.hycStageKey),
    ["msg_start", "msg_quarter", "msg_half", "msg_three", "msg_almost", "msg_done", "msg_done"]);
});

test("messages of the body layout follow the goal and the pace", () => {
  const m = api.hycMessageKey;
  assert.equal(m(0, "on"), "bmsg_start");
  assert.equal(m(0, null), "bmsg_start");
  assert.equal(m(0, "behind"), "bmsg_behind", "behind wins over the start");
  assert.equal(m(0.3, "ahead"), "bmsg_ahead");
  assert.equal(m(0.3, "on"), "bmsg_on_low");
  assert.equal(m(0.49, null), "bmsg_on_low");
  assert.equal(m(0.5, "on"), "bmsg_on_high");
  assert.equal(m(0.8, "behind"), "bmsg_behind");
  assert.equal(m(1, "behind"), "bmsg_done");
  assert.equal(m(1.3, "ahead"), "bmsg_done");
});

test("drinking schedule: a glass after waking up, then even until 2 h before bed", () => {
  const sch = api.hycSchedule(2500, 250, 7 * 60, 23 * 60);
  assert.deepEqual([sch.wake, sch.bed, sch.stop], [420, 1380, 1260]);
  assert.equal(sch.dueTime(750), 630, "0.75 L by 10:30");
  assert.equal(sch.dueTime(1500), 900, "1.50 L by 15:00");
  assert.equal(sch.dueTime(2500), 1260, "2.50 L by 21:00");
  assert.equal(sch.dueTime(250), 450, "the first glass by 07:30");
  assert.equal(sch.expected(6 * 60), 0, "nothing before waking up");
  assert.equal(sch.expected(420), 0);
  assert.equal(sch.expected(435), 125, "half of the first glass after 15 minutes");
  assert.equal(sch.expected(450), 250);
  assert.equal(sch.expected(630), 750);
  assert.equal(sch.expected(900), 1500);
  assert.equal(sch.expected(1260), 2500);
  assert.equal(sch.expected(1430), 2500, "the goal after the stop");
  for (const ml of [100, 600, 1200, 2000]) assert.ok(Math.abs(sch.expected(sch.dueTime(ml)) - ml) < 1e-9, "inverse " + ml);
});

test("drinking schedule: bed after midnight and a short day", () => {
  /* wake up at 10:00, sleep at 01:00: the stop is at 23:00 */
  const late = api.hycSchedule(2000, 250, 600, 60);
  assert.deepEqual([late.bed, late.stop], [1500, 1380]);
  assert.equal(late.dueTime(2000), 1380);
  assert.equal(late.expected(1380), 2000);
  assert.equal(late.expected(300), 0, "after the midnight reset, before waking up");
  assert.ok(late.expected(1000) > 0 && late.expected(1000) < 2000);
  /* bed time later than midnight past the stop */
  const night = api.hycSchedule(2000, 250, 900, 120);
  assert.equal(night.stop, 1440, "stop at midnight");
  /* less than 4 h: everything even between waking up and bed */
  const short = api.hycSchedule(1000, 250, 600, 780);
  assert.deepEqual([short.stop, short.dueTime(500), short.expected(690), short.expected(780)], [780, 690, 500, 1000]);
  /* the same times: a full day */
  assert.equal(api.hycSchedule(2000, 250, 420, 420).bed, 420 + 1440);
});

test("pace: ahead from +150 mL, on track down to -100 mL", () => {
  const st = (t, e) => api.hycPace(t, e).state;
  assert.equal(st(1150, 1000), "ahead");
  assert.equal(st(1149, 1000), "on");
  assert.equal(st(1000, 1000), "on");
  assert.equal(st(900, 1000), "on");
  assert.equal(st(899, 1000), "behind");
  assert.equal(api.hycPace(700, 1000).diff, -300);
});

test("zones at 30%, 60% and 100% of the goal", () => {
  const z = plain(api.hycZones(1500, 2500));
  assert.deepEqual(z.map((x) => [x.key, x.point, x.ml, x.reached]),
    [["mind", "head", 2500, false], ["energy", "chest", 1500, true], ["muscles", "leg", 750, true]]);
  assert.deepEqual(plain(api.hycZones(749, 2500)).map((x) => x.reached), [false, false, false]);
  assert.deepEqual(plain(api.hycZones(2500, 2500)).map((x) => x.reached), [true, true, true]);
  assert.deepEqual(plain(api.hycZones(null, 2500)).map((x) => x.reached), [false, false, false]);
  assert.deepEqual(plain(api.hycZones(0, 2000)).map((x) => x.ml), [2000, 1200, 600]);
});

test("streak: days in a row up to yesterday, plus today when reached", () => {
  const day = (d, max) => ({ start: Date.UTC(2026, 2, d), end: Date.UTC(2026, 2, d + 1), max });
  const now = new Date(Date.UTC(2026, 2, 20, 15, 0));
  const rows = [day(14, 2600), day(15, 1000), day(16, 2000), day(17, 2400), day(18, 2100), day(19, 2050)];
  assert.equal(api.hycStreak(rows, 2000, 1200, now, "UTC"), 4, "16-19 March, today not yet");
  assert.equal(api.hycStreak(rows, 2000, 2000, now, "UTC"), 5, "today reached");
  assert.equal(api.hycStreak(rows, 2500, 3000, now, "UTC"), 1, "only today");
  /* a hole yesterday breaks the streak */
  assert.equal(api.hycStreak(rows.slice(0, 5), 2000, 1000, now, "UTC"), 0);
  /* empty rows, no statistics */
  assert.equal(api.hycStreak([], 2000, 2100, now, "UTC"), 1);
  assert.equal(api.hycStreak([], 2000, 100, now, "UTC"), 0);
  assert.equal(api.hycStreak(null, 2000, 2100, now, "UTC"), null);
  /* ISO starts, a row of today is ignored (today counts from the total) */
  const iso = [{ start: "2026-03-19T00:00:00+00:00", max: 2200 }, { start: "2026-03-20T00:00:00Z", max: 5000 }, { start: "bad", max: 1 }];
  assert.equal(api.hycStreak(iso, 2000, 0, now, "UTC"), 1);
  /* days are read in the time zone of the server */
  const tz = [{ start: Date.parse("2026-03-18T23:00:00Z"), max: 2100 }]; /* 19 March 00:00 in a UTC+1 time zone */
  assert.equal(api.hycStreak(tz, 2000, 0, now, "Etc/GMT-1"), 1);
  assert.equal(api.hycStreak(tz, 2000, 0, now, "UTC"), 0);
});

test("times: fixed times, entities, time zone, 12/24 h", () => {
  assert.equal(api.hycParseTime("07:00"), 420);
  assert.equal(api.hycParseTime("6:45:00"), 405);
  assert.equal(api.hycParseTime("24:00"), null);
  assert.equal(api.hycParseTime("x"), null);
  const h = { states: {
    "input_datetime.wake": { state: "06:30:00", attributes: { has_date: false, has_time: true } },
    "input_datetime.full": { state: "2026-03-20 22:15:00", attributes: { has_date: true, has_time: true } },
    "input_datetime.date": { state: "2026-03-20", attributes: { has_date: true, has_time: false } },
    "sensor.alarm": { state: "2026-03-21T05:50:00+00:00", attributes: { device_class: "timestamp" } },
    "sensor.bad": { state: "unknown", attributes: { device_class: "timestamp" } }
  } };
  assert.equal(api.hycEntityMinutes(h, "input_datetime.wake"), 390);
  assert.equal(api.hycEntityMinutes(h, "input_datetime.full"), 1335);
  assert.equal(api.hycEntityMinutes(h, "input_datetime.date"), null);
  assert.equal(api.hycEntityMinutes(h, "sensor.alarm", "UTC"), 350);
  assert.equal(api.hycEntityMinutes(h, "sensor.alarm", "Etc/GMT-2"), 470, "local time of the time zone");
  assert.equal(api.hycEntityMinutes(h, "sensor.bad"), null);
  assert.deepEqual(plain(api.hycWakeBed({}, h)), { wake: 420, bed: 1380 });
  assert.deepEqual(plain(api.hycWakeBed({ wake_time: "06:00:00", bed_time: "22:30", wake_entity: "input_datetime.wake" }, h)),
    { wake: 390, bed: 1350 }, "a valid entity wins");
  assert.deepEqual(plain(api.hycWakeBed({ wake_time: "06:00", bed_entity: "sensor.bad" }, h)), { wake: 360, bed: 1380 },
    "an entity that is not valid falls back to the time");
  assert.equal(api.hycTimeZone({ locale: { time_zone: "server" }, config: { time_zone: "Etc/GMT-3" } }), "Etc/GMT-3");
  assert.equal(api.hycTimeZone({ locale: { time_zone: "local" }, config: { time_zone: "Etc/GMT-3" } }), undefined);
  assert.equal(api.hycMinutesIn(new Date(Date.UTC(2026, 0, 1, 23, 30)), "Etc/GMT-3"), 150);
  assert.equal(api.hycDateKey(new Date(Date.UTC(2026, 0, 1, 23, 30)), "Etc/GMT-3"), "2026-01-02");
  const sp = (x) => x.replace(/\s/g, " ");
  assert.equal(api.hycClock({ locale: { language: "it" } }, 630), "10:30");
  assert.equal(sp(api.hycClock({ locale: { language: "en" } }, 630)), "10:30 AM");
  assert.equal(api.hycClock({ locale: { language: "en", time_format: "24" } }, 1260), "21:00");
  assert.equal(sp(api.hycClock({ locale: { language: "it", time_format: "12" } }, 1260)).toUpperCase().replace(/\./g, ""), "9:00 PM");
  assert.equal(api.hycClock({ locale: { language: "it" } }, 1440 + 30), "00:30", "after midnight");
  assert.equal(api.hycDueClock({ locale: { language: "it" } }, 637), "10:30", "rounded to 15 minutes");
  assert.equal(api.hycDueClock({ locale: { language: "it" } }, 638), "10:45");
});

test("water color: theme names, CSS colors, nothing unsafe", () => {
  assert.equal(api.hycColor(undefined), "var(--info-color, #03a9f4)");
  assert.equal(api.hycColor("teal"), "var(--teal-color)");
  assert.equal(api.hycColor("#2196f3"), "#2196f3");
  assert.equal(api.hycColor("rgb(0, 150, 136)"), "rgb(0, 150, 136)");
  assert.equal(api.hycColor("var(--my-water, #0af)"), "var(--my-water, #0af)");
  assert.equal(api.hycColor("red;}</style><script>"), "var(--info-color, #03a9f4)");
  assert.equal(api.hycColor("url(http://x)"), "var(--info-color, #03a9f4)");
  assert.ok(!/#[0-9a-f]{3,6}/i.test(api.hycFigureSvg("man").replace(/#fff"/, "")), "no fixed colors in the figure");
});

test("glasses to go and the main button", () => {
  assert.equal(api.hycGlassesLeft(1250, 2500, 250), 5);
  assert.equal(api.hycGlassesLeft(1300, 2500, 250), 5);
  assert.equal(api.hycGlassesLeft(2400, 2500, 250), 1);
  assert.equal(api.hycGlassesLeft(2600, 2500, 250), 0);
  const presets = plain(api.hycPresets({}, "en"));
  assert.equal(api.hycPrimary(presets, {}).ml, 250, "the second button by default");
  assert.equal(api.hycPrimary(presets, { primary_preset: "4" }).ml, 750);
  assert.equal(api.hycPrimary(plain(api.hycPresets({ preset2_ml: 0 }, "en")), {}).ml, 150, "hidden: the first shown");
  assert.equal(api.hycPrimary([], {}), null);
});

test("both silhouettes are embedded with their points", () => {
  assert.deepEqual(Object.keys(api.HYC_FIGURES).sort(), ["man", "woman"]);
  for (const k of ["man", "woman"]) {
    const f = api.HYC_FIGURES[k];
    assert.match(f.d, /^M[\d. LZM-]+Z$/, k + " path");
    for (const pt of ["head", "chest", "leg"]) {
      assert.equal(f[pt].length, 2, k + " " + pt);
      assert.ok(f[pt][0] > 8 && f[pt][0] < 252 && f[pt][1] > f.top && f[pt][1] < 256, k + " " + pt + " inside the figure");
    }
    assert.ok(f.top > 0 && f.top < 60, k + " top");
    assert.ok(f.head[1] < f.chest[1] && f.chest[1] < f.leg[1], k + " head above chest above leg");
    const svg = api.hycFigureSvg(k);
    assert.ok(svg.includes('fill-rule="evenodd"') && svg.includes('viewBox="8 0 244 262"') && svg.includes(f.d));
    assert.equal((svg.match(/class="dot"/g) || []).length, 3);
    /* level: y = 256 - (256 - top) * p, above the head when full */
    assert.equal(api.hycWaterLevel(k, 0), 256);
    assert.equal(api.hycWaterLevel(k, 0.5), 256 - (256 - f.top) / 2);
    assert.ok(api.hycWaterLevel(k, 1) < f.top);
    assert.equal(api.hycWaterLevel(k, 3), api.hycWaterLevel(k, 1));
  }
  assert.equal(api.hycFigureSvg("unknown"), api.hycFigureSvg("man"));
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
  assert.deepEqual(plain(api.hycPresets({}, "it")).map((p) => p.name + ":" + p.ml + ":" + p.icon),
    ["Sorso:150:mdi:water", "Bicchiere:250:mdi:cup-water", "Borraccia:500:mdi:bottle-tonic-outline",
      "Bottiglia:750:mdi:bottle-soda-classic-outline"]);
  assert.deepEqual(plain(api.hycPresets({}, "en")).map((p) => p.name), ["Sip", "Glass", "Bottle", "Big bottle"]);
  const p = plain(api.hycPresets({ preset2_ml: 0, preset3_name: "Can", preset3_ml: 330, preset4_ml: 9000 }, "en"));
  assert.deepEqual(p.map((x) => x.name + ":" + x.ml), ["Sip:150", "Can:330", "Big bottle:5000"]);
  assert.equal(p[0].icon, "mdi:water");
  /* presets already in a configuration do not change */
  const old = { preset1_ml: 250, preset1_icon: "mdi:cup-water", preset2_ml: 500, preset3_ml: 750, preset3_icon: "mdi:bottle-tonic",
    preset4_ml: 1000 };
  assert.deepEqual(plain(api.hycPresets(old, "en")).map((x) => x.ml), [250, 500, 750, 1000]);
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

test("a script of 1.0.0 is updated on request, keeping its helpers and its other options", async () => {
  const s = plain(api.hycScriptConfig(LOGGED + "_2", LAST));
  const old = Object.assign({}, s, { alias: "My water", sequence: [{ variables: Object.assign({}, ...s.sequence.slice(0, 3).map((x) => x.variables)) }]
    .concat(s.sequence.slice(3)) });
  const log = [];
  const hass = (cfg) => ({ callApi: async (method, path, data) => { log.push([method, path, data]); if (method === "GET") return cfg; return {}; } });
  assert.equal(api.hycScriptNeedsRepair(old), true);
  assert.equal(api.hycScriptNeedsRepair(s), false);
  assert.equal(api.hycScriptNeedsRepair(Object.assign({}, old, { description: "Mine" })), false, "only the card's own script");
  assert.equal(await api.hycCheckScript(hass(old), SCRIPT), true);
  assert.equal(await api.hycCheckScript(hass(s), SCRIPT), false);
  assert.deepEqual(log.map((c) => c[0]), ["GET", "GET"], "the check only reads");
  assert.equal(api.hycScriptNeedsRepair(Object.assign({}, old, { sequence: old.sequence.slice(0, 2) })), false,
    "no update offered when the two helpers are not recognised");
  log.length = 0;
  assert.equal(await api.hycRepairScript(hass(old), SCRIPT), "repaired");
  assert.deepEqual(plain(log[0].slice(0, 2)), ["GET", "config/script/config/hydration_log_water"]);
  assert.equal(log[1][0], "POST");
  assert.equal(log[1][1], "config/script/config/hydration_log_water");
  assert.deepEqual(plain(log[1][2]), Object.assign({}, s, { alias: "My water" }));
  log.length = 0;
  assert.equal(await api.hycRepairScript(hass(s), SCRIPT), "ok");
  assert.equal(log.length, 1, "nothing written");
  const fail = { callApi: async () => { throw new Error("404"); } };
  assert.equal(await api.hycCheckScript(fail, SCRIPT), false, "a YAML script cannot be read");
  await assert.rejects(api.hycRepairScript(fail, SCRIPT), /404/, "a failed update is reported");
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
      if (msg.type === "search/related") return { automation: Object.keys(opts.automations || {}).filter((id) =>
        JSON.stringify(opts.automations[id]).indexOf(msg.item_id) >= 0) };
      if (msg.type === "automation/config") return { config: opts.automations[msg.entity_id] };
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
      if (method === "GET") {
        if (opts.getError) throw opts.getError;
        if (opts.savedScript) return opts.savedScript;
        throw { status_code: 404, error: "Response error: 404", body: { message: "Resource not found" } };
      }
      if (method === "DELETE") return { message: "Flow aborted" };
      if (path.indexOf("config/automation/config/") === 0 || path.indexOf("config/script/config/") === 0) return { result: "ok" };
      if (path === "config/config_entries/flow") { flows += 1; return { type: "menu", flow_id: "f" + flows }; }
      if (path === "config/config_entries/options/flow") return { type: "form", flow_id: "o1", step_id: "sensor",
        data_schema: [{ name: "state", description: { suggested_value: opts.template } }] };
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
  const script = hass.log.api.find((c) => c.method === "POST" && c.path.indexOf("config/script/config/") === 0);
  assert.equal(script.path, "config/script/config/hydration_log_water");
  assert.deepEqual(plain(script.data), plain(api.hycScriptConfig(LOGGED, LAST)));
  const auto = hass.log.api.find((c) => c.path.indexOf("config/automation/config/") === 0);
  assert.match(auto.path, /^config\/automation\/config\/\d+$/);
  assert.deepEqual(plain(auto.data), plain(api.hycAutomationConfig(SCRIPT, LOGGED, LAST)));
  assert.deepEqual(hass.log.api.filter((c) => c.method === "POST").map((c) => c.path.split("/").slice(0, 3).join("/")),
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
  assert.deepEqual(plain(hass.log.api.find((c) => c.method === "POST" && c.path.indexOf("config/script/config/") === 0).data),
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

test("create helpers: a script already saved is never overwritten", async () => {
  const posts = (h) => h.log.api.filter((c) => c.method === "POST" && c.path.indexOf("config/script/") === 0).length;
  /* name and entity id changed by the user: found by its unique id and reused */
  const renamed = helperHass({ extra: (add, states) => { states["script.my_water"] = { state: "off", attributes: { friendly_name: "My water" } }; } });
  renamed.registry.push({ entity_id: "script.my_water", platform: "script", unique_id: "hydration_log_water" });
  const r = await api.hycCreateHelpers(renamed, {}, 0);
  assert.equal(r.error, null);
  assert.equal(r.ids.script, "script.my_water");
  assert.equal(posts(renamed), 0);
  assert.equal(api.hycResolve({}, renamed).script, "script.my_water", "the card uses it from now on");
  assert.equal(await api.hycScriptKey(renamed, "script.my_water"), "hydration_log_water", "its service keeps the original key");
  /* saved, but without an entity (disabled or not valid) */
  const saved = helperHass({ savedScript: { alias: "Mine" } });
  assert.match((await api.hycCreateHelpers(saved, {}, 0)).error, /already exists/);
  assert.equal(posts(saved), 0);
  /* not known whether it exists: nothing is written */
  const broken = helperHass({ getError: { status_code: 500, error: "Response error: 500" } });
  assert.match((await api.hycCreateHelpers(broken, {}, 0)).error, /500/);
  assert.equal(posts(broken), 0);
});

test("create helpers: a renamed daily reset is reused, another automation is not mistaken for it", async () => {
  const mine = { alias: "Report", description: "Mine", actions: [{ action: "notify.me",
    data: { message: "{{ states('" + LOGGED + "') }} {{ states('" + LAST + "') }}" } }] };
  const reset = Object.assign(plain(api.hycAutomationConfig(SCRIPT, LOGGED, LAST)), { alias: "Midnight water" });
  const run = async (automations) => {
    const hass = helperHass({ automations });
    for (const id of [LOGGED, LAST, TOTAL, SCRIPT].concat(Object.keys(automations))) hass.states[id] = { state: "on", attributes: {} };
    const r = await api.hycCreateHelpers(hass, {}, 0);
    assert.equal(r.error, null);
    return [r.created, r.ids.automation, hass.log.api.filter((c) => c.method === "POST").length];
  };
  assert.deepEqual(await run({ "automation.report": mine, "automation.midnight": reset }), [0, "automation.midnight", 0]);
  assert.deepEqual(await run({ "automation.report": mine }), [1, AUTO, 1], "created when there is none");
  /* recognised by what it does, also with another description and the keys of the visual editor */
  const edited = { description: "", triggers: reset.trigger, actions: reset.action };
  assert.equal(api.hycIsReset(edited, LOGGED, LAST), true);
  assert.equal(api.hycIsReset({ actions: [{ action: "input_number.set_value", target: { entity_id: LOGGED }, data: { value: 0 } }] }, LOGGED, LAST), false);
  assert.equal(api.hycIsReset({ actions: [Object.assign({}, reset.action[0], { data: { value: 100 } })] }, LOGGED, LAST), false);
});

test("create helpers: a total chosen by the user is never replaced or created again", async () => {
  const hass = helperHass();
  const c = { entity: "sensor.my_total" };
  const r = await api.hycCreateHelpers(hass, c, 0);
  assert.equal(r.error, null);
  assert.equal(r.ids.total, "sensor.my_total");
  assert.equal(hass.log.api.filter((x) => x.path.indexOf("config/config_entries/flow") === 0).length, 0, "no second total");
  assert.equal(api.hycSetupState(hass, api.hycResolve(c, hass)).found.total, true, "not listed among the helpers to create");
});

test("create helpers: the icon is set only on the sensor just created", async () => {
  const hass = helperHass();
  const push = hass.registry.push;
  hass.registry.push = (e) => (e.platform === "template" ? 0 : push.call(hass.registry, e));
  assert.equal((await api.hycCreateHelpers(hass, {}, 0)).error, null);
  assert.equal(hass.log.ws.filter((x) => x.type === "config/entity_registry/update").length, 0);
});

test("only a valid entity id enters the template of the total", async () => {
  const bad = "sensor.x') }}{{ states('sensor.other";
  assert.throws(() => api.hycTotalTemplate(bad, LOGGED), /not a valid entity id/);
  const hass = helperHass();
  assert.match((await api.hycCreateHelpers(hass, { source_entity: bad }, 0)).error, /not a valid entity id/);
  assert.equal(hass.log.api.filter((x) => x.data && x.data.state).length, 0, "nothing sent");
});

test("the sensor added by the total is read without saving anything", async () => {
  const read = async (template) => {
    const hass = helperHass({ template });
    hass.registry.push({ entity_id: TOTAL, platform: "template", config_entry_id: "entry1" });
    const r = await api.hycReadSource(hass, TOTAL, LOGGED);
    assert.deepEqual(hass.log.api.map((c) => c.method + " " + c.path),
      ["POST config/config_entries/options/flow", "DELETE config/config_entries/options/flow/o1"], "opened and closed");
    return r && plain(r);
  };
  assert.deepEqual(await read(api.hycTotalTemplate(PHONE, LOGGED)), { source: PHONE });
  assert.deepEqual(await read(api.hycTotalTemplate(null, LOGGED)), { source: null });
  assert.equal(await read("{{ states('sensor.mine') }}"), null, "a template of the user");
});

test("taps are queued in order, never dropped, and a failure does not stop the next", async () => {
  const q = api.hycQueue(3);
  const order = [];
  const job = (name, ms, fail) => () => new Promise((resolve, reject) =>
    setTimeout(() => { order.push(name); fail ? reject(new Error(name)) : resolve(name); }, ms));
  const a = q.push(job("a", 20));
  const b = q.push(job("b", 1, true));
  const c = q.push(job("c", 1));
  assert.equal(q.push(job("d", 1)), null, "a full queue refuses the job");
  assert.equal(await a, "a");
  await assert.rejects(b);
  assert.equal(await c, "c");
  assert.deepEqual(order, ["a", "b", "c"], "a slow first call keeps the order");
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(q.size, 0);
  assert.notEqual(q.push(job("e", 1)), null, "room again once the jobs are done");
  assert.ok(api.HYC_QUEUE_MAX >= 5);
});

test("the words that find the sensor of the app come from every language", () => {
  for (const lang of Object.keys(api.HYC_I18N)) {
    for (const k of ["find_source", "find_daily"]) {
      const words = api.HYC_I18N[lang][k].split(",").map((w) => w.trim());
      assert.ok(words.length && words.every(Boolean), lang + "." + k + " lists words separated by commas");
    }
  }
  const src = api.hycFindWords("find_source");
  const daily = api.hycFindWords("find_daily");
  const any = (list, text) => list.some((re) => re.test(text));
  assert.ok(any(src, "sensor.phone daily hydration") && any(src, "idratazione giornaliera"));
  assert.ok(any(daily, "idratazione giornaliera") && any(daily, "daily hydration"), "a word matches the start of a word");
  assert.ok(!any(daily, "bloggi") && !any(src, "rehydrationx".replace("re", "pre")), "only at the start of a word");
});

test("a tap is shown at once with the values the script will write", () => {
  const d = { value: 1000, logged: 500, last: 250 };
  assert.deepEqual(plain(api.hycExpect(d, { amount: 300 })), { value: 1300, logged: 800, last: 300 });
  assert.deepEqual(plain(api.hycExpect(d, { undo: true })), { value: 750, logged: 250, last: 0 });
  assert.deepEqual(plain(api.hycExpect({ value: 9900, logged: 9900, last: 0 }, { amount: 500 })),
    { value: 10000, logged: 10000, last: 500 }, "capped like the script");
  assert.deepEqual(plain(api.hycExpect({ value: 750, logged: null, last: null }, { amount: 250 })),
    { value: 1000, logged: 250, last: 250 }, "before the setup: the sensor of the app plus the water");
  const two = [{ amount: 250 }, { amount: 250 }, { undo: true }].reduce(api.hycExpect, d);
  assert.deepEqual(plain(two), { value: 1250, logged: 750, last: 0 });
  assert.ok(api.hycShown({ value: 1250.4, logged: 750, last: 0 }, two));
  assert.ok(!api.hycShown({ value: 1000, logged: 500, last: 250 }, two));
});

test("a call without an answer times out instead of blocking the buttons", async () => {
  assert.equal(await api.hycWithTimeout(Promise.resolve(7), 50), 7);
  await assert.rejects(api.hycWithTimeout(new Promise(() => {}), 10), (e) => e.hycTimeout === true);
  await assert.rejects(api.hycWithTimeout(Promise.reject(new Error("x")), 50), /x/);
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
    layout: "body", figure: "man", color: "var(--info-color, #03a9f4)", wake_time: "07:00:00", bed_time: "23:00",
    primary_preset: "2", show_zones: true, show_streak: true, show_schedule_note: true,
    show_glasses: true, show_buttons: true, preset1_name: "Sorso", preset1_ml: 150, preset2_name: "Glass",
    preset3_name: "Can", preset3_ml: 330, preset4_icon: "mdi:bottle-soda-classic-outline",
    phone_entity: PHONE, add_script: "script.a", undo_script: "script.b", last_add_entity: "input_number.c",
    entity: TOTAL, logged_entity: LOGGED, last_entity: LAST, script: SCRIPT, empty: ""
  }, h));
  assert.deepEqual(out, { type: "custom:hydration-card", target: 2500, preset3_name: "Can", preset3_ml: 330 });
  const kept = plain(api.hycCleanConfig({ source_entity: "sensor.house_water_meter", entity: "sensor.mine", title: "Water" }, h));
  assert.deepEqual(kept, { source_entity: "sensor.house_water_meter", entity: "sensor.mine", title: "Water", type: "custom:hydration-card" });
  const opts = plain(api.hycCleanConfig({ layout: "classic", figure: "woman", wake_time: "06:30:00", bed_time: "1:05",
    primary_preset: "3", show_zones: false }, h));
  assert.deepEqual(opts, { layout: "classic", figure: "woman", wake_time: "06:30", bed_time: "01:05", primary_preset: 3,
    show_zones: false, type: "custom:hydration-card" });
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
