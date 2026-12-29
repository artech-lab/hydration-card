/*
 * Hydration Card for Home Assistant
 * https://github.com/artech-lab/hydration-card
 *
 * A playful but clear dashboard card for the water you drink each day: a human
 * figure that fills up with water (or, with layout: classic, the glass of
 * version 1), the litres and the percentage of the daily goal, zones, a
 * drinking schedule from wake-up to bedtime with the pace of the day, and a
 * streak of days read from the recorder statistics. Quick buttons (sip, glass,
 * bottles) add water in one tap, with undo.
 *
 * When an administrator presses "Create helpers", and only then, the card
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

const HYC_VERSION = "2.2.2";
const HYC_TAG = "hydration-card";
const HYC_EDITOR_TAG = HYC_TAG + "-editor";
const HYC_REPO_URL = "https://github.com/artech-lab/hydration-card";
/* Caps, in mL: water logged in one day and a single amount. */
const HYC_MAX_DAY = 10000;
const HYC_MAX_ONE = 5000;
const HYC_PRESETS = 4;

/* Helpers created by the card with its "Create helpers" button (or "Create now"
   in the editor). Names are fixed English strings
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
  layout: "body",
  figure: "man",
  color: "var(--info-color, #03a9f4)",
  icon: "mdi:cup-water",
  target: 2000,
  glass_size: 250,
  wake_time: "07:00",
  bed_time: "23:00",
  show_zones: true,
  show_streak: true,
  show_schedule_note: true,
  show_glasses: true,
  show_buttons: true,
  primary_preset: 2,
  preset1_ml: 150, preset1_icon: "mdi:water",
  preset2_ml: 250, preset2_icon: "mdi:cup-water",
  preset3_ml: 500, preset3_icon: "mdi:bottle-tonic-outline",
  preset4_ml: 750, preset4_icon: "mdi:bottle-soda-classic-outline"
};
const HYC_LAYOUTS = ["body", "classic"];

/* Silhouettes of the "body" layout, in a viewBox "8 0 244 262" with the feet at
   y = 256 and the figure centred on x = 130. d is drawn with fill-rule="evenodd";
   head, chest and leg are the points of the zones, top the y of the top of the
   figure. Do not edit the paths. */
const HYC_FIGURES = {
  man: {
    d: "M100.7 155.7 L93.8 176.3 L93.8 177.1 L97.1 178.9 L94.7 187.6 L87.9 194.7 L84.3 199.5 L82.2 203.3 L79.3 210.8 L71.8 224.8 L71.2 225.4 L70.0 225.1 L68.9 225.6 L65.0 229.5 L60.8 234.9 L60.8 236.4 L61.7 238.1 L65.9 242.0 L72.4 246.8 L78.1 252.4 L81.6 254.5 L85.5 255.4 L95.0 255.1 L97.1 253.0 L97.1 249.8 L95.6 247.7 L89.7 245.0 L88.5 243.8 L85.5 236.4 L85.2 233.4 L83.7 231.6 L98.3 212.9 L110.8 198.0 L112.6 195.0 L116.2 186.1 L117.1 185.8 L118.8 186.4 L120.3 183.4 L120.0 182.2 L109.0 165.5 L104.0 160.5ZM168.8 49.2 L167.0 49.2 L166.2 50.4 L167.3 57.2 L170.3 62.3 L166.2 74.2 L163.2 80.4 L158.4 77.8 L158.7 75.7 L142.3 65.6 L131.9 59.9 L126.0 58.1 L122.4 57.5 L116.8 57.5 L112.3 58.4 L105.7 61.1 L100.4 65.0 L83.4 82.8 L84.6 85.5 L79.0 92.0 L75.4 97.1 L72.1 107.2 L67.1 128.9 L62.9 136.7 L62.3 138.8 L62.6 143.5 L64.1 146.2 L66.5 148.3 L69.4 149.5 L72.4 149.5 L74.2 148.9 L76.9 146.5 L78.7 143.5 L79.3 141.4 L78.4 131.9 L88.8 104.5 L96.2 97.4 L98.3 98.6 L110.5 87.0 L112.3 86.7 L112.9 87.3 L112.9 88.5 L101.3 100.1 L101.3 115.3 L97.7 134.9 L98.0 136.1 L100.1 137.0 L99.8 143.2 L100.4 147.1 L103.4 154.2 L105.5 157.2 L112.9 165.2 L126.0 185.8 L126.6 186.1 L130.4 184.6 L137.3 193.8 L138.5 198.0 L139.7 206.9 L141.2 212.3 L144.7 220.0 L148.6 226.8 L153.7 238.7 L153.7 239.6 L152.8 240.5 L152.8 245.0 L154.3 250.9 L154.3 253.0 L155.7 255.1 L158.1 255.7 L164.4 254.5 L171.2 252.1 L177.5 250.9 L182.2 249.5 L187.0 247.1 L190.0 245.0 L191.7 243.2 L192.3 241.7 L192.3 240.5 L191.1 238.1 L188.8 236.7 L178.7 237.3 L173.3 235.8 L168.5 233.4 L166.5 233.4 L160.5 211.1 L156.6 195.0 L155.4 188.2 L153.7 183.4 L149.8 175.7 L149.8 175.1 L151.9 173.6 L137.9 143.8 L138.2 140.2 L140.3 139.7 L140.6 138.5 L141.2 118.5 L142.9 96.2 L142.9 84.9 L142.3 79.5 L143.8 79.0 L145.0 80.4 L145.9 86.4 L145.9 92.6 L150.7 95.0 L151.3 95.0 L151.9 93.5 L152.8 92.9 L163.2 97.4 L165.6 98.0 L169.4 98.0 L172.1 96.8 L173.6 95.3 L175.1 92.9 L176.6 88.8 L181.6 64.7 L183.7 62.0 L184.3 60.5 L177.2 58.4 L172.7 56.0 L172.1 55.4 L170.3 50.4ZM151.9 35.8 L151.0 37.3 L149.8 41.5 L150.1 43.5 L153.7 44.4 L156.0 36.7 L153.4 35.8ZM173.3 36.7 L173.3 38.2 L174.2 39.4 L178.9 41.5 L184.0 42.6 L186.7 42.4 L187.9 40.9 L187.9 39.4 L187.0 38.2 L181.6 35.8 L178.1 34.9 L174.8 34.9 L173.9 35.5ZM158.4 37.0 L156.3 43.2 L156.0 46.2 L156.9 48.3 L159.0 50.4 L160.8 51.3 L163.8 51.9 L164.1 48.9 L165.9 47.1 L168.5 46.5 L170.3 47.1 L171.8 48.3 L173.6 51.3 L174.5 54.3 L177.2 55.7 L191.4 60.2 L193.5 60.2 L195.6 58.7 L198.9 48.3 L198.6 45.3 L197.4 44.1 L190.3 41.8 L188.8 43.8 L186.4 45.0 L183.1 45.0 L178.4 43.8 L173.3 41.8 L171.5 40.0 L170.6 36.4 L165.0 34.6 L161.7 34.9ZM125.7 12.0 L119.1 13.5 L115.9 15.3 L112.6 18.0 L110.2 20.9 L108.1 25.1 L107.2 28.1 L106.9 33.1 L107.8 37.9 L109.9 42.4 L114.4 47.4 L116.5 48.9 L120.9 51.0 L127.8 51.9 L131.6 51.3 L137.3 48.9 L142.3 44.4 L145.3 39.4 L146.5 35.2 L146.8 31.3 L145.9 26.0 L144.4 22.4 L142.6 19.7 L139.1 16.2 L132.8 12.9Z",
    head: [126.9,  31.3], chest: [128.6,  90.0], leg: [129.0,  163.2], top: 12.0
  },
  woman: {
    d: "M155.0 245.3 L155.9 250.9 L157.1 254.5 L158.6 255.7 L161.8 255.7 L181.5 249.2 L186.5 246.2 L188.9 243.8 L189.2 242.6 L188.3 240.2 L185.6 238.7 L181.2 239.3 L175.8 239.3 L168.7 237.3 L167.2 237.3 L166.0 238.1 L164.5 241.1 L162.7 242.6 L161.2 243.2 L158.9 243.2 L156.2 242.3 L155.3 242.9ZM70.8 236.7 L70.8 239.3 L72.3 241.4 L77.9 246.2 L84.2 252.7 L86.3 254.2 L89.2 255.4 L96.7 255.7 L99.4 255.1 L100.5 253.9 L100.2 250.3 L98.5 248.6 L94.9 247.1 L93.4 245.6 L90.7 237.0 L89.8 236.1 L84.8 236.1 L83.0 235.2 L81.2 233.4 L80.6 230.7 L79.7 229.5 L78.2 229.5 L76.7 230.4ZM110.4 170.6 L109.8 171.5 L105.9 189.0 L104.4 193.8 L97.3 200.7 L93.7 205.1 L87.2 217.0 L81.8 225.6 L82.4 226.5 L91.6 233.7 L119.3 204.5 L122.0 200.7 L127.6 189.3ZM92.5 106.6 L87.2 113.5 L84.5 117.9 L81.5 127.5 L76.7 146.5 L73.2 151.9 L71.7 155.4 L71.1 158.1 L71.1 161.1 L71.7 163.5 L73.2 166.1 L76.1 168.5 L77.6 168.5 L78.8 167.6 L80.9 160.2 L83.0 156.9 L83.6 157.8 L83.3 162.0 L84.5 163.5 L85.4 163.5 L86.0 162.9 L87.4 156.9 L87.4 152.7 L86.6 148.6 L96.7 122.7 L102.6 116.1 L102.0 115.0ZM119.9 79.5 L113.3 81.6 L107.7 84.9 L99.4 93.5 L92.2 101.9 L92.2 102.5 L106.5 115.0 L116.0 104.5 L117.5 105.1 L117.2 106.9 L111.3 114.1 L111.8 118.8 L111.6 128.0 L105.0 147.4 L105.3 148.0 L106.8 148.3 L107.4 148.9 L106.8 152.2 L107.4 159.0 L109.8 164.6 L111.8 167.6 L139.8 198.3 L141.0 201.2 L141.9 209.0 L144.0 216.7 L154.4 238.7 L165.7 234.6 L166.0 233.1 L161.5 213.4 L157.7 192.6 L152.6 180.4 L142.2 159.0 L143.7 151.0 L146.7 149.8 L146.7 122.4 L147.9 116.1 L150.2 110.2 L150.8 106.6 L150.2 101.9 L147.3 94.7 L147.0 92.9 L148.2 92.0 L149.3 93.2 L152.9 101.3 L161.2 102.2 L161.8 100.1 L163.6 83.4 L138.3 78.4 L127.6 78.4ZM162.7 54.6 L161.8 55.7 L164.2 62.3 L169.3 67.3 L172.3 84.0 L172.0 86.1 L167.2 85.2 L166.3 85.5 L164.8 98.9 L169.3 99.5 L179.7 99.5 L181.8 98.9 L183.9 97.7 L185.6 95.6 L186.2 93.8 L186.2 89.7 L183.3 78.7 L178.5 64.7 L178.5 58.4 L178.2 57.8 L171.7 59.9 L168.1 59.3 L164.8 54.8ZM184.5 38.8 L183.3 37.9 L181.2 37.6 L153.8 46.2 L152.0 48.0 L151.1 49.8 L151.1 51.0 L150.2 51.9 L147.6 52.5 L147.0 53.4 L148.7 59.3 L150.5 59.6 L152.9 58.7 L156.5 61.1 L159.5 61.1 L160.9 60.5 L159.5 55.4 L160.1 54.0 L162.4 52.2 L164.8 52.2 L166.3 53.1 L169.3 57.2 L171.4 57.2 L186.2 52.5 L187.7 50.7 L187.7 48.6ZM140.4 43.2 L136.0 39.1 L133.9 37.9 L129.4 36.4 L122.6 36.4 L118.7 37.6 L116.0 39.1 L113.0 41.5 L110.7 44.4 L108.9 48.0 L107.7 53.1 L103.5 52.8 L100.5 53.4 L98.5 54.3 L95.8 56.3 L92.8 61.1 L91.6 65.3 L90.7 70.9 L89.2 75.4 L85.7 79.8 L80.6 82.5 L86.0 85.2 L91.9 85.5 L95.2 84.6 L99.4 82.2 L101.4 80.1 L103.5 76.6 L104.7 72.4 L105.3 62.6 L106.2 60.8 L108.0 59.0 L108.6 59.3 L109.5 62.6 L111.8 66.5 L115.4 70.0 L119.6 72.4 L124.0 73.6 L129.4 73.6 L133.9 72.4 L136.2 71.2 L139.8 68.5 L141.6 66.5 L143.7 62.9 L144.6 59.9 L144.6 52.5 L143.4 48.6Z",
    head: [139.3,  53.7], chest: [124.0,  106.3], leg: [132.5,  172.4], top: 36.1
  }
};
const HYC_VIEWBOX = { x: 8, y: 0, w: 244, h: 262, feet: 256 };

/* Zones of the body layout, from the top of the card: the fraction of the goal
   that reaches them and their point on the figure. */
const HYC_ZONES = [
  { key: "mind", at: 1, point: "head" },
  { key: "energy", at: 0.6, point: "chest" },
  { key: "muscles", at: 0.3, point: "leg" }
];

/* Drinking schedule: the evening stop before bed, the first glass after waking
   up, the shortest day that is split in this way (minutes). */
const HYC_STOP_BEFORE_BED = 120;
const HYC_FIRST_GLASS = 30;
const HYC_MIN_DAY = 240;
/* Pace: ahead from +150 mL, on track down to -100 mL. */
const HYC_AHEAD = 150;
const HYC_BEHIND = -100;
/* Streak: days of statistics read from the recorder, and how often. */
const HYC_STREAK_DAYS = 60;
const HYC_STREAK_EVERY = 3600000;
/* Color names of the Home Assistant theme, read as var(--<name>-color). */
const HYC_THEME_COLORS = ["primary", "accent", "red", "pink", "purple", "deep-purple", "indigo", "blue", "light-blue",
  "cyan", "teal", "green", "light-green", "lime", "yellow", "amber", "orange", "deep-orange", "brown", "grey",
  "light-grey", "dark-grey", "blue-grey", "info", "success", "warning", "error"];

/* Options of the earlier inline card, renamed by the editor. */
const HYC_LEGACY = { phone_entity: "source_entity" };
/* Options of the inline card that pointed to its own scripts: replaced by the
   card's helpers, dropped by the editor. */
const HYC_DROPPED = ["add_script", "undo_script", "last_add_entity"];

/* Volume units and their factor to millilitres (lower case). */
const HYC_UNITS = { ml: 1, cl: 10, dl: 100, l: 1000, "fl. oz.": 29.5735, "fl oz": 29.5735, oz: 29.5735 };

/* Texts of the card and of the editor, one block per language with the keys
   and {placeholders} of "en". To add a language, copy the "en" block and
   translate it: nothing else in the file depends on the language. */
const HYC_I18N = {
  en: {
    /* comma-separated words that recognise the hydration sensor of the app in
       its entity id, name or translation key (words of every language are
       used, an entity may be named in any of them), and the words of a daily
       sensor; a word matches the start of a word ("giornalier" matches
       "giornaliera") */
    find_source: "hydration, water intake",
    find_daily: "daily, today",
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
    need_admin: "To start, an administrator presses \"Create helpers\" on this card.",
    setup_fail: "Could not create the helpers: {error}",
    setup_missing: "Missing in Home Assistant: {list}. The card can create what is missing.",
    setup_button: "Create helpers",
    setup_first: "Nothing was added: create the helpers first.",
    script_old: "The script {script} was made by an earlier version of the card and undo may not work. The update replaces all its steps, including any you added.",
    script_button: "Update script",
    script_busy: "Updating...",
    script_fail: "Could not update the script: {error}",
    no_script: "Script not found: {script}",
    log_fail: "Could not add the water: {error}",
    no_answer: "Home Assistant did not answer. Check the total before tapping again.",
    waiting: "Waiting for the connection to Home Assistant...",
    offline: "No connection to Home Assistant: the water was not added.",
    p1: "Sip",
    p2: "Glass",
    p3: "Bottle",
    p4: "Big bottle",
    streak: "{n}-day streak",
    of_goal: "of {target} · {percent}",
    figure_add: "{total} of {target}. Tap to add {amount}",
    figure_info: "{total} of {target}",
    zone_mind: "Clear mind",
    zone_energy: "More energy",
    zone_muscles: "Active muscles",
    zone_reached: "reached",
    zone_due: "{amount} by {time}",
    bmsg_start: "A glass to start the day",
    bmsg_ahead: "Ahead of the plan, well done!",
    bmsg_on_low: "Right on schedule, keep going",
    bmsg_on_high: "Past halfway, it shows!",
    bmsg_behind: "One glass now and you are back on track",
    bmsg_done: "Full to the top of the head!",
    glasses_left: "{n} glasses to go",
    glasses_left_one: "1 glass to go",
    pace_ahead: "{amount} ahead of today's pace",
    pace_on: "on track with today's pace",
    pace_behind: "{amount} behind today's pace",
    goal_reached: "goal reached",
    schedule_note: "Schedule: a glass when you wake up, then spread out until 2 h before bed.",
    undo_last_add: "Undo last addition (+{amount})",
    undo_nothing: "Nothing to undo",
    ed_layout: "Layout",
    ed_layout_body: "Body that fills up with water",
    ed_layout_classic: "Classic glass",
    ed_figure: "Figure",
    ed_figure_man: "Man",
    ed_figure_woman: "Woman",
    ed_color: "Water color (theme color name, #hex or CSS)",
    ed_primary_preset: "Main button (also added by tapping the figure)",
    ed_show_zones: "Zones on the figure",
    ed_show_streak: "Streak of days",
    ed_show_schedule_note: "Note on the schedule",
    ed_schedule: "Schedule",
    ed_wake_time: "Wake-up time",
    ed_bed_time: "Bedtime",
    ed_wake_entity: "Wake-up time from an entity (wins over the time)",
    ed_bed_entity: "Bedtime from an entity (wins over the time)",
    ed_title: "Title",
    ed_icon: "Icon",
    ed_target: "Daily goal",
    ed_glass_size: "Glass size",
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
    ed_hp_desc: "The water you add is kept in Home Assistant, not in the browser: two number helpers, a template sensor \"Hydration today\" with the total of the day (water of the app included), a script that adds water and an automation that starts again from zero at midnight. The card creates them only when an administrator presses the button.",
    ed_hp_button: "Create now",
    ed_hp_busy: "Creating...",
    ed_hp_ready: "Ready: {n} of {total} helpers found.",
    ed_hp_missing: "{n} of {total} helpers found.",
    ed_hp_done: "Done: {created} created, {reused} already present.",
    ed_hp_fail: "Could not create every helper: {error}",
    ed_hp_admin: "Only an administrator can create the helpers.",
    ed_hp_custom: "Custom script: the card does not create helpers.",
    ed_hp_repaired: "The script was updated: undo works again.",
    ed_src_done: "The total of the day now adds {source}.",
    ed_src_none: "The total of the day now counts only the water added here.",
    ed_src_fail: "Could not update the total of the day: {error}",
    ed_src_need: "{name} ({entity}) does not add {source} yet. The update replaces its template.",
    ed_src_need_none: "{name} ({entity}) still adds a sensor of the app. The update replaces its template, to count only the water added here.",
    ed_src_button: "Update total sensor"
  },
  it: {
    find_source: "idratazione, acqua bevuta",
    find_daily: "giornalier, oggi",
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
    need_admin: "Per iniziare un amministratore preme \"Crea helper\" su questa card.",
    setup_fail: "Impossibile creare gli helper: {error}",
    setup_missing: "Mancano in Home Assistant: {list}. La card può creare ciò che manca.",
    setup_button: "Crea helper",
    setup_first: "Non è stato aggiunto nulla: prima crea gli helper.",
    script_old: "Lo script {script} è stato creato da una versione precedente della card e Annulla potrebbe non funzionare. L'aggiornamento sostituisce tutti i suoi passaggi, compresi quelli aggiunti da te.",
    script_button: "Aggiorna script",
    script_busy: "Aggiornamento...",
    script_fail: "Impossibile aggiornare lo script: {error}",
    no_script: "Script non trovato: {script}",
    log_fail: "Impossibile aggiungere l'acqua: {error}",
    no_answer: "Home Assistant non ha risposto. Controlla il totale prima di toccare di nuovo.",
    waiting: "In attesa della connessione a Home Assistant...",
    offline: "Nessuna connessione a Home Assistant: l'acqua non è stata aggiunta.",
    p1: "Sorso",
    p2: "Bicchiere",
    p3: "Borraccia",
    p4: "Bottiglia",
    streak: "{n} giorni di fila",
    of_goal: "di {target} · {percent}",
    figure_add: "{total} di {target}. Tocca per aggiungere {amount}",
    figure_info: "{total} di {target}",
    zone_mind: "Mente lucida",
    zone_energy: "Più energia",
    zone_muscles: "Muscoli attivi",
    zone_reached: "raggiunto",
    zone_due: "{amount} entro le {time}",
    bmsg_start: "Un bicchiere per cominciare la giornata",
    bmsg_ahead: "In anticipo sul programma, ottimo!",
    bmsg_on_low: "In linea con il programma, avanti così",
    bmsg_on_high: "Oltre metà, si vede!",
    bmsg_behind: "Un bicchiere adesso e torni in pari",
    bmsg_done: "Pieno fino alla testa!",
    glasses_left: "Ancora {n} bicchieri",
    glasses_left_one: "Ancora 1 bicchiere",
    pace_ahead: "{amount} avanti sul ritmo di oggi",
    pace_on: "in linea con il ritmo di oggi",
    pace_behind: "indietro di {amount} sul ritmo di oggi",
    goal_reached: "obiettivo raggiunto",
    schedule_note: "Orari: un bicchiere al risveglio, poi distribuito fino a 2 h prima di dormire.",
    undo_last_add: "Annulla ultima aggiunta (+{amount})",
    undo_nothing: "Niente da annullare",
    ed_layout: "Aspetto",
    ed_layout_body: "Corpo che si riempie d'acqua",
    ed_layout_classic: "Bicchiere classico",
    ed_figure: "Figura",
    ed_figure_man: "Uomo",
    ed_figure_woman: "Donna",
    ed_color: "Colore dell'acqua (nome di un colore del tema, #hex o CSS)",
    ed_primary_preset: "Pulsante principale (aggiunto anche toccando la figura)",
    ed_show_zones: "Zone sulla figura",
    ed_show_streak: "Serie di giorni",
    ed_show_schedule_note: "Nota sugli orari",
    ed_schedule: "Orari",
    ed_wake_time: "Ora della sveglia",
    ed_bed_time: "Ora di andare a dormire",
    ed_wake_entity: "Ora della sveglia da un'entità (vince sull'orario)",
    ed_bed_entity: "Ora di dormire da un'entità (vince sull'orario)",
    ed_title: "Titolo",
    ed_icon: "Icona",
    ed_target: "Obiettivo giornaliero",
    ed_glass_size: "Capienza del bicchiere",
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
    ed_hp_desc: "L'acqua che aggiungi resta in Home Assistant, non nel browser: due helper numerici, un sensore template \"Hydration today\" con il totale del giorno (acqua dell'app compresa), uno script che aggiunge acqua e un'automazione che riparte da zero a mezzanotte. La card li crea solo quando un amministratore preme il pulsante.",
    ed_hp_button: "Crea ora",
    ed_hp_busy: "Creazione...",
    ed_hp_ready: "Pronta: {n} di {total} helper trovati.",
    ed_hp_missing: "{n} di {total} helper trovati.",
    ed_hp_done: "Fatto: {created} creati, {reused} già presenti.",
    ed_hp_fail: "Non è stato possibile creare tutti gli helper: {error}",
    ed_hp_admin: "Solo un amministratore può creare gli helper.",
    ed_hp_custom: "Script personalizzato: la card non crea helper.",
    ed_hp_repaired: "Lo script è stato aggiornato: Annulla funziona di nuovo.",
    ed_src_done: "Il totale del giorno ora somma {source}.",
    ed_src_none: "Il totale del giorno ora conta solo l'acqua aggiunta qui.",
    ed_src_fail: "Impossibile aggiornare il totale del giorno: {error}",
    ed_src_need: "{name} ({entity}) non somma ancora {source}. L'aggiornamento sostituisce il suo template.",
    ed_src_need_none: "{name} ({entity}) somma ancora un sensore dell'app. L'aggiornamento sostituisce il suo template, per contare solo l'acqua aggiunta qui.",
    ed_src_button: "Aggiorna sensore totale"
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

/* Message key of the classic layout, for a fraction of the goal. */
function hycStageKey(p) {
  if (p <= 0) return "msg_start";
  if (p < 0.25) return "msg_quarter";
  if (p < 0.5) return "msg_half";
  if (p < 0.75) return "msg_three";
  if (p < 1) return "msg_almost";
  return "msg_done";
}

/* Message key of the body layout, from the fraction of the goal and the state
   of the pace ("ahead", "on", "behind"; null when unknown). */
function hycMessageKey(p, pace) {
  if (p >= 1) return "bmsg_done";
  if (pace === "behind") return "bmsg_behind";
  if (p <= 0) return "bmsg_start";
  if (pace === "ahead") return "bmsg_ahead";
  return p < 0.5 ? "bmsg_on_low" : "bmsg_on_high";
}

/* "07:00", "7:00:00" -> minutes after midnight; null when not a time. */
function hycParseTime(v) {
  const m = /^\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*$/.exec(String(v == null ? "" : v));
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/* Time zone of the profile: the one of the server when the profile asks for
   it, otherwise undefined (the browser). */
function hycTimeZone(hass) {
  const l = hass && hass.locale;
  return l && l.time_zone === "server" && hass.config && hass.config.time_zone ? hass.config.time_zone : undefined;
}

/* Parts of a date in a time zone (undefined: the browser). */
function hycDateParts(date, tz) {
  if (tz) {
    try {
      const parts = {};
      for (const x of new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit",
        day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(date)) parts[x.type] = x.value;
      return { y: Number(parts.year), mo: Number(parts.month), d: Number(parts.day), h: Number(parts.hour) % 24, mi: Number(parts.minute) };
    } catch (e) {
      /* unknown time zone: the browser */
    }
  }
  return { y: date.getFullYear(), mo: date.getMonth() + 1, d: date.getDate(), h: date.getHours(), mi: date.getMinutes() };
}

/* Minutes after midnight of a date. */
function hycMinutesIn(date, tz) {
  const p = hycDateParts(date, tz);
  return p.h * 60 + p.mi;
}

/* "2026-03-29" of a date. */
function hycDateKey(date, tz) {
  const p = hycDateParts(date, tz);
  return p.y + "-" + String(p.mo).padStart(2, "0") + "-" + String(p.d).padStart(2, "0");
}

/* Time of day of an entity, in minutes: an input_datetime with a time (its
   time part) or a timestamp sensor (its local time); null when not valid. */
function hycEntityMinutes(hass, id, tz) {
  const st = id && hass && hass.states && hass.states[id];
  if (!st) return null;
  const a = st.attributes || {};
  const s = String(st.state);
  if (String(id).indexOf("input_datetime.") === 0) {
    if (a.has_time === false) return null;
    const m = /(\d{1,2}:\d{2}(?::\d{2})?)$/.exec(s);
    return m ? hycParseTime(m[1]) : null;
  }
  if (a.device_class === "timestamp") {
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : hycMinutesIn(d, tz);
  }
  return hycParseTime(s);
}

/* Wake-up and bed time in minutes: a valid entity wins over the fixed time. */
function hycWakeBed(config, hass, tz) {
  const c = Object.assign({}, HYC_DEFAULTS, config || {});
  const pick = (ent, time, def) => {
    const e = ent ? hycEntityMinutes(hass, ent, tz) : null;
    if (e !== null) return e;
    const t = hycParseTime(time);
    return t !== null ? t : hycParseTime(def);
  };
  return { wake: pick(c.wake_entity, c.wake_time, HYC_DEFAULTS.wake_time), bed: pick(c.bed_entity, c.bed_time, HYC_DEFAULTS.bed_time) };
}

/* Drinking plan of a day. A glass within 30 minutes of waking up, then the rest
   of the goal spread evenly until 2 h before bed; with less than 4 h between
   waking up and bed, all of it evenly between the two. A bed time before the
   wake-up time means after midnight. expected(minute) gives the mL expected by
   a minute of the day (0 before waking up, the goal after the stop);
   dueTime(mL) the minute by which an amount is due (it can pass 1440). */
function hycSchedule(target, glass, wakeMin, bedMin) {
  const wake = wakeMin;
  let bed = bedMin;
  if (bed <= wake) bed += 1440;
  const short = bed - wake < HYC_MIN_DAY;
  const stop = short ? bed : bed - HYC_STOP_BEFORE_BED;
  const first = short ? 0 : Math.min(Math.max(0, glass), target);
  const w30 = short ? wake : wake + HYC_FIRST_GLASS;
  const expected = (minute) => {
    const m = minute;
    if (m < wake) return 0;
    if (m >= stop) return target;
    if (m < w30) return first * (m - wake) / HYC_FIRST_GLASS;
    return first + (target - first) * (m - w30) / (stop - w30);
  };
  const dueTime = (ml) => {
    if (ml <= 0) return wake;
    if (ml >= target) return stop;
    if (ml <= first) return wake + HYC_FIRST_GLASS * ml / first;
    return w30 + (ml - first) / (target - first) * (stop - w30);
  };
  return { wake, bed, stop, expected, dueTime };
}

/* State of the pace: the difference between the total and the amount expected
   by now. */
function hycPace(total, expected) {
  const diff = total - expected;
  if (diff >= HYC_AHEAD) return { state: "ahead", diff };
  if (diff >= HYC_BEHIND) return { state: "on", diff };
  return { state: "behind", diff };
}

/* Zones of the figure for a total: amount in mL and whether it is reached. */
function hycZones(total, target) {
  return HYC_ZONES.map((z) => {
    const ml = Math.round(target * z.at);
    return { key: z.key, point: z.point, at: z.at, ml, reached: total !== null && total >= ml };
  });
}

/* Days in a row with the goal reached, from the daily maximum of the total
   (recorder statistics: { start, max }): consecutive days up to yesterday, plus
   today when the goal is already reached. null when rows is not a list. */
function hycStreak(rows, target, todayTotal, now, tz) {
  if (!Array.isArray(rows)) return null;
  const best = {};
  for (const r of rows) {
    if (!r || r.max === null || r.max === undefined) continue;
    const t = typeof r.start === "number" ? r.start : Date.parse(r.start);
    const v = Number(r.max);
    if (!isFinite(t) || !isFinite(v)) continue;
    const k = hycDateKey(new Date(t), tz);
    if (!(k in best) || v > best[k]) best[k] = v;
  }
  const p = hycDateParts(now, tz);
  let n = 0;
  for (let i = 1; i <= rows.length + 1; i++) {
    const k = new Date(Date.UTC(p.y, p.mo - 1, p.d - i)).toISOString().slice(0, 10);
    if (best[k] >= target) n += 1;
    else break;
  }
  if (todayTotal !== null && todayTotal !== undefined && todayTotal >= target) n += 1;
  return n;
}

/* A time of day in the 12/24 h format of the profile: 630 -> "10:30". */
function hycClock(hass, minutes) {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const fmt = hass && hass.locale && hass.locale.time_format;
  const opts = { hour: "numeric", minute: "2-digit", timeZone: "UTC" };
  if (fmt === "12") opts.hour12 = true;
  else if (fmt === "24") opts.hourCycle = "h23";
  const lang = String((hass && ((hass.locale && hass.locale.language) || hass.language)) || "en").replace("_", "-");
  try {
    const loc = fmt === "system" ? undefined : lang;
    let f = new Intl.DateTimeFormat(loc, opts);
    /* 24 h formats with two digits for the hour, as Home Assistant: "07:30" */
    if (/^h2[34]$/.test(f.resolvedOptions().hourCycle || "")) f = new Intl.DateTimeFormat(loc, Object.assign(opts, { hour: "2-digit" }));
    return f.format(new Date(Date.UTC(2020, 0, 1, Math.floor(m / 60), m % 60)));
  } catch (e) {
    return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  }
}

/* A due time rounded to the nearest quarter of an hour. */
function hycDueClock(hass, minutes) {
  return hycClock(hass, Math.round(minutes / 15) * 15);
}

/* Water color: a color name of the theme becomes its CSS variable; other
   values are used as CSS colors when they contain only safe characters. */
function hycColor(v) {
  const s = String(v == null ? "" : v).trim();
  if (!s) return HYC_DEFAULTS.color;
  if (HYC_THEME_COLORS.indexOf(s) >= 0) return "var(--" + s + "-color)";
  if (s.length <= 120 && /^[#\w\s(),.%+\-\/]+$/.test(s) && !/url\s*\(|expression/i.test(s)) return s;
  return HYC_DEFAULTS.color;
}

/* Glasses still to drink to reach the goal. */
function hycGlassesLeft(total, target, glass) {
  const g = glass > 0 ? glass : HYC_DEFAULTS.glass_size;
  return Math.max(0, Math.ceil((target - total) / g));
}

/* A light vibration in the companion app when a button is pressed. Only then: a
   second one at the answer of Home Assistant would feel like another tap. */
function hycHaptic() {
  window.dispatchEvent(new CustomEvent("haptic", { detail: "light" }));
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

/* Helpers whose name and entity id were both changed, found in the entity
   registry by the unique id they were created with (see hycLookup). Kept in
   memory only. */
const HYC_RENAMED = {};

/* Entity of a helper: its default entity id, else an entity of the same domain
   with the same name (a helper renamed by Home Assistant, e.g. "_2"), else the
   one found by hycLookup. */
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
  return HYC_RENAMED[key] && states[HYC_RENAMED[key]] ? HYC_RENAMED[key] : null;
}

/* Whether an automation is the daily reset of the card: by its description, or
   because it sets both number helpers to 0. */
function hycIsReset(cfg, logged, last) {
  if (!cfg || typeof cfg !== "object") return false;
  if (/^Created by the Hydration Card/.test(String(cfg.description || ""))) return true;
  const zeroed = [];
  for (const a of [].concat(cfg.actions || cfg.action || [])) {
    if (!a || (a.action || a.service) !== "input_number.set_value" || !a.data || String(a.data.value).trim() === "" ||
      Number(a.data.value) !== 0) continue;
    zeroed.push(...[].concat((a.target && a.target.entity_id) || a.data.entity_id || a.entity_id || []));
  }
  return zeroed.indexOf(logged) >= 0 && zeroed.indexOf(last) >= 0;
}

/* The daily reset when its name and entity id were changed: among the
   automations that use both number helpers, the one that resets them. Its
   unique id is a number made at the creation, so it does not help here. */
async function hycFindReset(hass) {
  const logged = hycFind(hass, "logged"), last = hycFind(hass, "last");
  if (!logged || !last) return null;
  const using = async (id) => {
    const r = await hass.callWS({ type: "search/related", item_type: "entity", item_id: id });
    return (r && r.automation) || [];
  };
  const both = await using(last);
  for (const id of (await using(logged)).filter((x) => both.indexOf(x) >= 0)) {
    const r = await hass.callWS({ type: "automation/config", entity_id: id });
    if (hycIsReset(r && r.config, logged, last)) return id;
  }
  return null;
}

/* Finds, only by reading, the helpers whose name and entity id were changed:
   the number helpers and the script by unique id (the slug of the name they were
   created with, which never changes), the automation by what it does. One read
   per version of the registry, unless forced. */
let HYC_LOOKUP = null;
function hycLookup(hass, force) {
  if (!force && HYC_LOOKUP && HYC_LOOKUP.entities === hass.entities) return HYC_LOOKUP.done;
  const done = (async () => {
    const reg = (await hass.callWS({ type: "config/entity_registry/list" })) || [];
    for (const key of ["logged", "last", "script"]) {
      const spec = HYC_HELPERS[key];
      const e = reg.find((x) => x.platform === spec.domain && x.unique_id === hycSlug(spec.name));
      if (e) HYC_RENAMED[key] = e.entity_id;
      else delete HYC_RENAMED[key];
    }
    delete HYC_RENAMED.automation;
    if (!hycFind(hass, "automation")) {
      /* without the search integration the automation is found only by id or name */
      const id = await hycFindReset(hass).catch(() => null);
      if (id) HYC_RENAMED.automation = id;
    }
  })();
  HYC_LOOKUP = { entities: hass.entities, done };
  return done;
}

/* Key of a script: the name of its service and of its configuration. It is the
   unique id, which stays the same when the entity id is changed. */
async function hycScriptKey(hass, scriptId) {
  const obj = String(scriptId).split(".")[1];
  if (hass.services && hass.services.script && hass.services.script[obj]) return obj;
  try {
    const e = await hass.callWS({ type: "config/entity_registry/get", entity_id: scriptId });
    if (e && e.platform === "script" && e.unique_id) return String(e.unique_id);
  } catch (err) {
    /* not in the registry: the entity id is all there is */
  }
  return obj;
}

/* The hydration sensor of the phone or of another integration: a sensor with a
   volume unit and a hydration word in its id, name or translation key. Template
   sensors (such as the total of the card) and hidden entities are skipped;
   diagnostic ones are not, because the companion app marks Health Connect
   sensors as diagnostic. */
/* The words of a "find_" key of HYC_I18N in every language, as regular
   expressions that match at the start of a word. */
function hycFindWords(key) {
  const out = [];
  const seen = {};
  for (const lang of Object.keys(HYC_I18N)) {
    for (const w of String(HYC_I18N[lang][key] || "").split(",")) {
      const t = w.trim().toLowerCase();
      if (!t || seen[t]) continue;
      seen[t] = true;
      out.push(new RegExp("(^|[^\\p{L}\\p{N}])" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "u"));
    }
  }
  return out;
}

function hycDiscoverSource(hass, exclude) {
  const words = hycFindWords("find_source");
  const daily = hycFindWords("find_daily");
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
    if (!words.some((w) => w.test(text))) continue;
    let score = 1;
    if (daily.some((w) => w.test(text))) score += 1;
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
    /* a total chosen by the user is never created by the card */
    total: r.customTotal || !!states[r.entity],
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
  /* the id may come from the YAML of the card: only a real one enters a template */
  if (!/^[a-z0-9_]+\.[a-z0-9_]+$/.test(source)) throw new Error(source + " is not a valid entity id");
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
   that breaks when its keys are reordered. Only a script that still sets its two
   number helpers can be updated. */
function hycScriptTargets(cfg) {
  const ids = cfg.sequence.filter((s) => s && (s.action || s.service) === "input_number.set_value")
    .map((s) => s.target && s.target.entity_id);
  return ids.length === 2 && ids.every((id) => typeof id === "string") ? ids : null;
}

function hycScriptNeedsRepair(cfg) {
  return !!(cfg && typeof cfg === "object" && /^Created by the Hydration Card/.test(String(cfg.description || "")) &&
    Array.isArray(cfg.sequence) && hycSelfRefs(cfg.sequence).length > 0 && hycScriptTargets(cfg));
}

/* Whether the script needs the update; only reads. False when its
   configuration is not readable (a YAML script, no permission). */
async function hycCheckScript(hass, scriptId) {
  if (!hass || !hass.callApi || !scriptId) return false;
  try {
    return hycScriptNeedsRepair(await hass.callApi("GET", "config/script/config/" + (await hycScriptKey(hass, scriptId))));
  } catch (e) {
    return false;
  }
}

/* Rewrites the sequence of the card's own script, keeping the rest of its
   configuration and the helpers it points to. Called only by the "Update
   script" button. "repaired", or "ok" when there is nothing to do. */
async function hycRepairScript(hass, scriptId) {
  const path = "config/script/config/" + (await hycScriptKey(hass, scriptId));
  const cfg = await hass.callApi("GET", path);
  if (!hycScriptNeedsRepair(cfg)) return "ok";
  const ids = hycScriptTargets(cfg);
  await hass.callApi("POST", path, Object.assign({}, cfg, { sequence: hycScriptConfig(ids[0], ids[1]).sequence }));
  return "repaired";
}

/* Scripts that need the update: one check per script and page, shared by the
   cards and the editor. old is null until the check has finished. */
const HYC_SCRIPTS = {};
function hycScriptStatus(hass, scriptId, onChange) {
  let st = HYC_SCRIPTS[scriptId];
  if (!st) {
    st = HYC_SCRIPTS[scriptId] = { old: null };
    st.done = hycCheckScript(hass, scriptId).then((old) => { st.old = old; });
  }
  if (st.old === null && onChange) st.done.then(onChange);
  return st;
}

async function hycUpdateScript(hass, scriptId) {
  const res = await hycRepairScript(hass, scriptId);
  HYC_SCRIPTS[scriptId] = { old: false, done: Promise.resolve() };
  return res;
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

/* Taps are queued, never dropped: one script call at a time per card, so a
   quick second tap adds its water too and undo always follows the additions
   tapped before it. A call that gets no answer (a connection lost while the
   phone slept) gives up after HYC_CALL_TIMEOUT ms and cannot block the
   buttons. */
const HYC_QUEUE_MAX = 10;
const HYC_CALL_TIMEOUT = 15000;

/* After the last queued call, the expected values stay on screen until Home
   Assistant shows them, or for HYC_SETTLE ms at most. */
const HYC_SETTLE = 3000;

/* The values expected after one call of the script, computed like the script
   does: d is { value, logged, last } (null when unknown), job { amount } or
   { undo: true }. Used to show a tap at once, before Home Assistant answers. */
function hycExpect(d, job) {
  const logged = Math.max(0, Number(d.logged) || 0);
  const last = Math.max(0, Number(d.last) || 0);
  const change = job.undo ? -last : Number(job.amount) || 0;
  const total = Math.max(0, Math.min(HYC_MAX_DAY, logged + change));
  return {
    value: d.value === null || d.value === undefined ? null : Math.max(0, d.value + total - logged),
    logged: total,
    last: job.undo ? 0 : change > 0 ? Math.min(HYC_MAX_ONE, change) : last
  };
}

/* Whether Home Assistant shows the expected values (totals are whole mL). */
function hycShown(d, exp) {
  const same = (a, b) => (a === null || a === undefined ? null : Math.round(a)) === (b === null || b === undefined ? null : Math.round(b));
  return same(d.value, exp.value) && same(d.logged, exp.logged) && same(d.last, exp.last);
}

/* Rejects with { hycTimeout: true } when the promise does not settle in time. */
function hycWithTimeout(promise, ms) {
  let timer = null;
  const late = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject({ hycTimeout: true }), ms);
  });
  return Promise.race([Promise.resolve(promise), late]).finally(() => clearTimeout(timer));
}

/* Runs the jobs one after another; push() returns the promise of the job, or
   null when max jobs are already waiting. A failed job does not stop the next. */
function hycQueue(max) {
  let tail = Promise.resolve();
  const q = {
    size: 0,
    push(job) {
      if (q.size >= max) return null;
      q.size += 1;
      const run = tail.then(() => job());
      tail = run.catch(() => {}).then(() => { q.size -= 1; });
      return run;
    }
  };
  return q;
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
   script and the automation their config API. Returns the entity ids. Called
   only by the "Create helpers" and "Create now" buttons. */
async function hycCreateHelpers(hass, config, waitMs) {
  const wait = waitMs === undefined ? 300 : waitMs;
  const out = { created: 0, reused: 0, error: null, ids: {} };
  const states = (hass && hass.states) || {};
  let r = hycResolve(config, hass);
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
    /* helpers renamed by the user are reused, not created again */
    if (!hycSetupState(hass, r).complete) {
      await hycLookup(hass, true);
      r = hycResolve(config, hass);
    }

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
    if (r.customTotal || states[r.entity]) {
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
      const made = entryId && (await registry((e) => e.config_entry_id === entryId && e.entity_id.indexOf("sensor.") === 0));
      out.ids.total = made || hycHelperId("total");
      try {
        if (made) await hass.callWS({ type: "config/entity_registry/update", entity_id: out.ids.total, icon: total.icon });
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
      const path = "config/script/config/" + objectId;
      /* a script already saved there is never overwritten; any error other than
         "not found" stops here too */
      let taken = !!HYC_RENAMED.script;
      if (!taken) {
        try {
          await api()("GET", path);
          taken = true;
        } catch (e) {
          if (!e || e.status_code !== 404) throw e;
        }
      }
      if (taken) {
        throw new Error("the script " + (HYC_RENAMED.script || "script." + objectId) +
          " already exists but is not available: enable it, fix it or delete it, then try again");
      }
      await api()("POST", path, hycScriptConfig(out.ids.logged, out.ids.last));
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

/* Opens the options of the total of the day, a template helper. Nothing changes
   until the form is sent. */
async function hycTotalForm(hass, totalId) {
  const reg = await hass.callWS({ type: "config/entity_registry/get", entity_id: totalId });
  if (!reg || reg.platform !== "template" || !reg.config_entry_id) throw new Error(totalId + " is not a template helper");
  if (!hass.callApi) throw new Error("callApi not available");
  const step = await hass.callApi("POST", "config/config_entries/options/flow", { handler: reg.config_entry_id, show_advanced_options: false });
  if (step.type !== "form") throw new Error("template: unexpected step " + step.type);
  return step;
}

/* The hydration sensor that the total of the day adds now: { source } (null for
   none), or null when the template was not written by the card. The form is
   opened to read the template, then closed without saving. */
async function hycReadSource(hass, totalId, logged) {
  const step = await hycTotalForm(hass, totalId);
  try {
    const f = (step.data_schema || []).find((x) => x && x.name === "state");
    const tpl = f && f.description && f.description.suggested_value;
    if (typeof tpl !== "string") return null;
    const m = /state_attr\('([^']+)'/.exec(tpl);
    const source = m ? m[1] : null;
    return tpl.trim() === hycTotalTemplate(source, logged) ? { source } : null;
  } finally {
    await hass.callApi("DELETE", "config/config_entries/options/flow/" + step.flow_id).catch(() => {});
  }
}

/* Points the total of the day to another hydration sensor, through the options
   flow of the Template integration. Called only by the "Update total sensor"
   button. */
async function hycUpdateSource(hass, totalId, source, logged) {
  const step = await hycTotalForm(hass, totalId);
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

/* The main quick button: the one of primary_preset, else the first shown. */
function hycPrimary(presets, config) {
  const want = Number((config && config.primary_preset) || HYC_DEFAULTS.primary_preset);
  return presets.find((p) => p.i === want) || presets[0] || null;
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
  ".pb{touch-action:manipulation;appearance:none;border:0;cursor:pointer;font:inherit;color:var(--primary-text-color);background:color-mix(in srgb, var(--cyan-color,#00bcd4) 12%, transparent);border-radius:16px;padding:10px 6px 9px;display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;transition:transform .12s ease,background .15s ease,box-shadow .15s ease;-webkit-tap-highlight-color:transparent}" +
  ".pb:hover{background:color-mix(in srgb, var(--cyan-color,#00bcd4) 20%, transparent)}" +
  ".pb:active,.pb.busy{transform:scale(.94);background:color-mix(in srgb, var(--cyan-color,#00bcd4) 32%, transparent)}" +
  ".pb:focus-visible{outline:2px solid var(--cyan-color,#00bcd4);outline-offset:2px}" +
  ".pb[disabled]{opacity:.5;cursor:default;transform:none}" +
  ".pbic{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--cyan-color,#00bcd4);background:color-mix(in srgb, var(--cyan-color,#00bcd4) 18%, transparent)}" +
  ".pbic ha-icon{--mdc-icon-size:24px}" +
  ".pbname{font-size:12px;font-weight:600;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}" +
  ".pbml{font-size:11px;color:var(--secondary-text-color);line-height:1.1}" +
  ".undo{margin-top:8px;display:flex;justify-content:flex-end}" +
  ".ub{touch-action:manipulation;appearance:none;border:0;cursor:pointer;font:inherit;font-size:12px;font-weight:600;color:var(--secondary-text-color);background:transparent;border-radius:12px;padding:6px 10px;display:inline-flex;align-items:center;gap:6px;transition:background .15s ease,color .15s ease}" +
  ".ub ha-icon{--mdc-icon-size:16px}" +
  ".ub:hover{background:color-mix(in srgb, var(--primary-text-color) 8%, transparent);color:var(--primary-text-color)}" +
  ".ub:active{transform:scale(.96)}" +
  ".ub:focus-visible{outline:2px solid var(--cyan-color,#00bcd4);outline-offset:2px}" +
  ".note{font-size:12px;line-height:1.4;color:var(--secondary-text-color);margin-top:8px}" +
  ".note.err{color:var(--error-color,#db4437)}" +
  ".setup{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;padding:10px 12px;border:1px solid var(--divider-color);border-radius:12px;font-size:12px;line-height:1.4;color:var(--secondary-text-color)}" +
  ".setup span{flex:1 1 180px;min-width:0;overflow-wrap:anywhere}" +
  ".setup.err span{color:var(--error-color,#db4437)}" +
  ".setup button{touch-action:manipulation;appearance:none;border:0;border-radius:18px;padding:8px 16px;font:inherit;font-weight:600;cursor:pointer;color:var(--text-primary-color,#fff);background:var(--primary-color)}" +
  ".setup button:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}" +
  ".setup button[disabled]{opacity:.55;cursor:default}" +
  "[hidden]{display:none!important}" +
  /* body layout: every shade comes from --hyc-water (the color option) */
  "ha-card.body{display:block;padding:16px 16px 14px;container-type:inline-size;--hyc-water:var(--info-color,#03a9f4)}" +
  ".bh{display:flex;align-items:center;gap:10px;min-height:32px}" +
  ".bt{flex:1;min-width:0;font-size:16px;font-weight:500;color:var(--primary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
  ".streak{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:var(--primary-text-color);background:color-mix(in srgb, var(--orange-color,#ff9800) 24%, transparent);border-radius:16px;padding:5px 12px 5px 9px;white-space:nowrap}" +
  ".streak ha-icon{--mdc-icon-size:17px;color:var(--orange-color,#ff9800)}" +
  ".stage{position:relative;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);grid-template-rows:auto 1fr;grid-template-areas:'fig tot' 'fig zones';height:270px;margin-top:4px}" +
  ".stage::before{content:'';position:absolute;left:4%;top:8%;width:52%;height:84%;border-radius:50%;background:radial-gradient(closest-side, color-mix(in srgb, var(--hyc-water) 12%, transparent), transparent);pointer-events:none}" +
  ".fig{grid-area:fig;position:relative;touch-action:manipulation;appearance:none;border:0;padding:0;margin:0;background:none;cursor:pointer;border-radius:16px;min-width:0;height:100%;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;user-select:none}" +
  ".fig svg{display:block;width:100%;height:100%;overflow:visible}" +
  ".fig:focus-visible,.tot:focus-visible{outline:2px solid var(--hyc-water);outline-offset:2px}" +
  ".fig:active svg{transform:scale(.985)}" +
  ".shell{fill:color-mix(in srgb, var(--primary-text-color) 9%, transparent)}" +
  ".glow{filter:drop-shadow(0 0 10px color-mix(in srgb, var(--hyc-water) 35%, transparent))}" +
  ".water{transition:transform .6s ease}" +
  ".wv{fill:color-mix(in srgb, var(--hyc-water) 70%, white);opacity:.55}" +
  ".wv1{animation:hycWave 4s linear infinite}" +
  ".wv2{animation:hycWave 7s linear infinite reverse}" +
  "@keyframes hycWave{to{transform:translateX(-122px)}}" +
  ".bub{fill:none;stroke:color-mix(in srgb, white 75%, var(--hyc-water));stroke-width:1.4;opacity:0;animation:hycRise 3.4s ease-in infinite}" +
  ".bub:nth-of-type(2){animation-duration:2.8s;animation-delay:1.1s}" +
  ".bub:nth-of-type(3){animation-duration:4.1s;animation-delay:2.2s}" +
  "@keyframes hycRise{0%{transform:translateY(0);opacity:0}15%{opacity:.8}100%{transform:translateY(var(--rise,-60px));opacity:0}}" +
  ".dot{fill:color-mix(in srgb, var(--primary-text-color) 55%, transparent);transition:fill .3s ease}" +
  ".dot.on{fill:var(--hyc-water)}" +
  ".links{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}" +
  ".links path{fill:none;stroke-width:1.5;stroke:color-mix(in srgb, var(--secondary-text-color) 90%, transparent);stroke-dasharray:3 4;opacity:.6}" +
  ".links path.on{stroke:var(--hyc-water);stroke-dasharray:none;opacity:1}" +
  ".totw{grid-area:tot;position:relative;justify-self:end;max-width:100%;text-align:right}" +
  ".tot{appearance:none;border:0;background:none;font:inherit;color:inherit;cursor:pointer;text-align:right;padding:0;border-radius:10px;max-width:100%}" +
  ".bv{display:block;font-size:40px;font-weight:700;line-height:1.05;color:var(--primary-text-color);letter-spacing:-.5px;white-space:nowrap;transition:transform .18s ease}" +
  ".tot.bump .bv{transform:scale(1.05)}" +
  ".bof{display:block;font-size:14px;color:var(--secondary-text-color);margin-top:2px;white-space:nowrap}" +
  ".body .toast{right:0;top:auto;bottom:-22px}" +
  ".nozones .dot{display:none}" +
  ".zones{grid-area:zones;display:flex;flex-direction:column;justify-content:space-around;padding:6px 0 10px}" +
  /* a zone not reached is grey, without opacity on the text (contrast) */
  ".zone{cursor:pointer;min-width:0;-webkit-tap-highlight-color:transparent}" +
  ".zt{display:flex;align-items:center;gap:6px;font-size:15px;font-weight:600;color:var(--secondary-text-color);line-height:1.25}" +
  ".zone.on .zt{color:var(--primary-text-color)}" +
  ".zt ha-icon{--mdc-icon-size:18px;color:var(--hyc-water);margin-left:-2px}" +
  ".zs{font-size:13px;color:var(--secondary-text-color);line-height:1.3;margin-top:1px}" +
  ".bmsg{font-size:18px;font-weight:500;color:var(--primary-text-color);line-height:1.3;margin-top:10px}" +
  ".bsub{font-size:14px;color:var(--secondary-text-color);line-height:1.4;margin-top:2px}" +
  ".bnote{font-size:11px;color:var(--secondary-text-color);line-height:1.4;margin-top:8px}" +
  ".bgrid{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr)) 50px;gap:8px;margin-top:14px}" +
  ".bp,.bundo{touch-action:manipulation;appearance:none;border:0;cursor:pointer;font:inherit;height:64px;border-radius:12px;min-width:0;padding:4px 2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;color:var(--primary-text-color);background:color-mix(in srgb, var(--hyc-water) 18%, transparent);transition:transform .12s ease,background .15s ease,box-shadow .15s ease;-webkit-tap-highlight-color:transparent}" +
  ".bp ha-icon{--mdc-icon-size:20px}" +
  ".bp:hover{background:color-mix(in srgb, var(--hyc-water) 26%, transparent)}" +
  ".bp.main{background:var(--hyc-water);color:#04141c;box-shadow:0 4px 14px color-mix(in srgb, var(--hyc-water) 45%, transparent)}" +
  ".bp.main:hover{background:color-mix(in srgb, var(--hyc-water) 88%, white)}" +
  ".bp:active,.bp.busy,.bundo:active{transform:scale(.95)}" +
  ".bp:focus-visible,.bundo:focus-visible{outline:2px solid var(--primary-text-color);outline-offset:2px}" +
  ".bpml{font-size:15px;font-weight:700;line-height:1.15}" +
  ".bpn{font-size:12px;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}" +
  ".bundo{background:color-mix(in srgb, var(--primary-text-color) 8%, transparent);color:var(--secondary-text-color)}" +
  ".bundo ha-icon{--mdc-icon-size:22px}" +
  ".bundo:hover:not([disabled]){color:var(--primary-text-color)}" +
  ".bundo[disabled]{opacity:.45;cursor:default;transform:none}" +
  "@container (max-width: 339px){" +
  ".stage{height:auto;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;grid-template-areas:'fig tot' 'zones zones'}" +
  ".fig{height:220px}.bv{font-size:32px}" +
  ".zones{flex-direction:row;justify-content:space-between;gap:8px;padding:8px 0 0}" +
  ".zone{flex:1 1 0}.zt{font-size:12px}.zs{font-size:11px}.links{display:none}" +
  ".bgrid{grid-template-columns:repeat(var(--n,4),minmax(0,1fr)) 40px;gap:6px}.bpn{display:none}}" +
  "@media (prefers-reduced-motion: reduce){" +
  ".wv,.bub{animation:none!important}.bub{display:none}" +
  ".water,.toast,.bv,.val,.dot,.bp,.bundo,.pb,.ub{transition:none!important}}";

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

/* The figure of the body layout: the shell (the silhouette in the text color),
   the water masked by the silhouette, with a vertical gradient, two waves and
   bubbles, and the points of the zones. The level is set by the card on the
   group #water (translateY), so that it moves with a CSS transition. */
function hycFigureSvg(figure) {
  const f = HYC_FIGURES[figure] || HYC_FIGURES.man;
  const V = HYC_VIEWBOX;
  const w = "var(--hyc-water)";
  let wave = "M" + V.x + " 0";
  for (let x = V.x; x < V.x + V.w + 122; x += 30.5) wave += " q15.25 " + (((x - V.x) / 30.5) % 2 ? 5 : -5) + " 30.5 0";
  wave += " V30 H" + V.x + " Z";
  const deep = '<rect x="' + V.x + '" y="3" width="' + V.w + '" height="' + (V.h + 10) + '" fill="url(#hycDeep)"/>';
  let dots = "";
  for (const z of HYC_ZONES) dots += '<circle class="dot" data-z="' + z.key + '" cx="' + f[z.point][0] + '" cy="' + f[z.point][1] + '" r="3.5"/>';
  return '<svg viewBox="' + V.x + " " + V.y + " " + V.w + " " + V.h + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    '<defs><mask id="hycFig" maskUnits="userSpaceOnUse" x="' + V.x + '" y="' + V.y + '" width="' + V.w + '" height="' + V.h + '">' +
    '<path d="' + f.d + '" fill="#fff" fill-rule="evenodd"/></mask>' +
    '<linearGradient id="hycDeep" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" style="stop-color:color-mix(in srgb, ' + w + ' 60%, white)"/>' +
    '<stop offset="0.35" style="stop-color:' + w + '"/>' +
    '<stop offset="1" style="stop-color:color-mix(in srgb, ' + w + ' 72%, black)"/></linearGradient></defs>' +
    '<rect class="shell" x="' + V.x + '" y="' + V.y + '" width="' + V.w + '" height="' + V.h + '" mask="url(#hycFig)"/>' +
    /* the glow is on a still copy of the water: around the waves and the bubbles
       its blur would be calculated again at every frame */
    '<g class="glow"><g mask="url(#hycFig)"><g class="water" style="transform:translateY(' + V.feet + 'px)">' + deep + "</g></g></g>" +
    '<g mask="url(#hycFig)"><g class="water" id="water" style="transform:translateY(' + V.feet + 'px)">' + deep +
    '<path class="wv wv1" d="' + wave + '"/><g transform="translate(-15 1)"><path class="wv wv2" d="' + wave + '"/></g>' +
    '<g id="bubbles"><circle class="bub" cx="112" r="2.6"/><circle class="bub" cx="138" r="2"/><circle class="bub" cx="125" r="1.7"/></g>' +
    "</g></g>" + dots + "</svg>";
}

/* y of the water surface for a fraction of the goal (above the head when full). */
function hycWaterLevel(figure, p) {
  const f = HYC_FIGURES[figure] || HYC_FIGURES.man;
  const feet = HYC_VIEWBOX.feet;
  const lvl = Math.max(0, Math.min(1, p));
  return lvl >= 1 ? f.top - 6 : feet - (feet - f.top) * lvl;
}

/* Notice of the card with its button: helpers to create or script to update. */
const HYC_SETUP_HTML = '<div class="setup" id="setup" role="status" hidden><span id="setupt"></span>' +
  '<button type="button" id="setupb"></button></div>';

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
    if (this._isBody()) return this._c && this._c.show_buttons !== false ? 8 : 6;
    return this._c && this._c.show_buttons !== false ? 5 : 3;
  }

  getGridOptions() {
    return this._isBody() ? { columns: 12, rows: "auto", min_columns: 6 } : { columns: 12, rows: "auto" };
  }

  _isBody() {
    return !this._c || this._c.layout !== "classic";
  }

  connectedCallback() {
    if (!this._built && this._c) this._build();
    else if (this._built && this._isBody()) this._observe();
    /* every minute: the pace moves with the clock; the streak is read again
       once an hour */
    if (!this._tick) {
      this._tick = setInterval(() => {
        if (!this._h || !this._built) return;
        this._fetchStreak();
        this._render();
      }, 60000);
    }
  }

  disconnectedCallback() {
    clearInterval(this._tick);
    this._tick = null;
    if (this._ro) this._ro.disconnect();
    this._ro = null;
  }

  set hass(h) {
    this._h = h;
    if (!this._c) return;
    if (!this._built || hycLocaleKey(h) !== this._lkey) this._build();
    else this._render();
    this._fetchStreak();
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
    if (this._ro) this._ro.disconnect();
    this._ro = null;
    if (this._isBody()) this._buildBody();
    else this._buildClassic();
  }

  /* The body layout: a figure that fills up with water, zones, schedule. */
  _buildBody() {
    const c = this._c;
    const lang = hycLang(this._h);
    this._lang = lang;
    this._lkey = hycLocaleKey(this._h);
    const presets = hycPresets(c, lang);
    const main = hycPrimary(presets, c);
    const canAdd = c.show_buttons !== false && !!main;
    const figure = HYC_FIGURES[c.figure] ? c.figure : HYC_DEFAULTS.figure;
    const zonesOn = c.show_zones !== false;
    this._main = canAdd ? main : null;
    this._figure = figure;
    let btns = "";
    for (const p of presets) {
      const label = hycEsc(hycT(lang, "add", { amount: hycAmount(this._h, p.ml) }));
      btns += '<button type="button" class="bp' + (p.i === main.i ? " main" : "") + '" data-ml="' + p.ml + '" title="' + label +
        '" aria-label="' + label + '"><ha-icon icon="' + hycEsc(p.icon) + '"></ha-icon>' +
        '<span class="bpml">+' + hycEsc(hycFormat(this._h, p.ml, 0, 0)) + "</span>" +
        '<span class="bpn">' + hycEsc(p.name) + "</span></button>";
    }
    let zones = "";
    for (const z of HYC_ZONES) {
      zones += '<div class="zone" data-z="' + z.key + '"><div class="zt"><ha-icon icon="mdi:check" hidden></ha-icon><span>' +
        hycEsc(hycT(lang, "zone_" + z.key)) + '</span></div><div class="zs"></div></div>';
    }
    this.shadowRoot.innerHTML =
      "<style>" + HYC_CSS + "</style>" +
      '<ha-card class="body"><div class="bh"><div class="bt">' + hycEsc(c.title || hycT(lang, "title")) + "</div>" +
      '<span class="streak" id="streak" hidden><ha-icon icon="mdi:fire"></ha-icon><span id="streakt"></span></span></div>' +
      '<div class="stage' + (zonesOn ? "" : " nozones") + '" id="stage">' +
      '<button type="button" class="fig" id="fig">' + hycFigureSvg(figure) + "</button>" +
      (zonesOn ? '<svg class="links" id="links" aria-hidden="true" focusable="false"></svg>' : "") +
      '<div class="totw"><button type="button" class="tot" id="valbox" title="' + hycEsc(hycT(lang, "details")) + '" aria-label="' +
      hycEsc(hycT(lang, "details")) + '"><span class="bv" id="v">--</span><span class="bof" id="of"></span></button>' +
      '<div class="toast" id="toast" aria-live="polite"></div></div>' +
      (zonesOn ? '<div class="zones" id="zones">' + zones + "</div>" : "") + "</div>" +
      '<div class="bmsg" id="msg"></div><div class="bsub" id="sub"></div>' +
      (c.show_schedule_note !== false ? '<div class="bnote">' + hycEsc(hycT(lang, "schedule_note")) + "</div>" : "") +
      (canAdd ? '<div class="bgrid" id="grid" style="--n:' + presets.length + '">' + btns +
        '<button type="button" class="bundo" id="ubtn" disabled><ha-icon icon="mdi:undo-variant"></ha-icon></button></div>' : "") +
      HYC_SETUP_HTML + '<div class="note" id="note" hidden></div></ha-card>';
    const root = this.shadowRoot;
    root.querySelector("ha-card").style.setProperty("--hyc-water", hycColor(c.color));
    /* tap: adds the main amount (or opens the details when there are no
       buttons); press and hold for 500 ms: opens the details */
    const fig = root.getElementById("fig");
    const tap = () => {
      if (this._main) this._add(this._main.ml, root.querySelector(".bp.main"));
      else this._moreInfo();
    };
    let timer = null;
    const cancel = () => { clearTimeout(timer); timer = null; };
    fig.addEventListener("pointerdown", (ev) => {
      if (ev.button !== undefined && ev.button !== 0) return;
      this._long = false;
      cancel();
      timer = setTimeout(() => {
        timer = null;
        this._long = true;
        this._moreInfo();
      }, 500);
    });
    for (const t of ["pointerup", "pointerleave", "pointercancel"]) fig.addEventListener(t, cancel);
    fig.addEventListener("contextmenu", (ev) => ev.preventDefault());
    fig.addEventListener("click", () => {
      if (this._long) {
        this._long = false;
        return;
      }
      tap();
    });
    const zonesEl = root.getElementById("zones");
    if (zonesEl) zonesEl.addEventListener("click", (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest(".zone")) tap();
    });
    root.getElementById("valbox").addEventListener("click", () => this._moreInfo());
    const grid = root.getElementById("grid");
    if (grid) grid.addEventListener("click", (ev) => {
      const b = ev.target && ev.target.closest ? ev.target.closest("button") : null;
      if (!b) return;
      if (b.id === "ubtn") this._undo(b);
      else if (b.classList.contains("bp")) this._add(Number(b.dataset.ml), b);
    });
    this._observe();
    root.getElementById("setupb").addEventListener("click", (ev) => {
      ev.stopPropagation();
      this._setupTap();
    });
    this._built = true;
    this._sig = null;
    this._render();
  }

  /* The curves of the zones follow the size of the card. */
  _observe() {
    const stage = this.shadowRoot && this.shadowRoot.getElementById("stage");
    if (!stage || this._ro || typeof ResizeObserver === "undefined") return;
    this._ro = new ResizeObserver(() => this._links());
    this._ro.observe(stage);
  }

  /* Curves from the points of the figure to the labels of the zones. */
  _links() {
    const root = this.shadowRoot;
    const svg = root && root.getElementById("links");
    if (!svg) return;
    const stage = root.getElementById("stage");
    const fig = root.querySelector(".fig svg");
    if (!stage || !fig || getComputedStyle(svg).display === "none") return;
    const sr = stage.getBoundingClientRect(), fr = fig.getBoundingClientRect();
    if (!sr.width || !fr.width || !fr.height) return;
    const V = HYC_VIEWBOX;
    const k = Math.min(fr.width / V.w, fr.height / V.h);
    const ox = fr.left - sr.left + (fr.width - V.w * k) / 2;
    const oy = fr.top - sr.top + (fr.height - V.h * k) / 2;
    const f = HYC_FIGURES[this._figure] || HYC_FIGURES.man;
    const n = (x) => x.toFixed(1);
    let out = "";
    for (const z of HYC_ZONES) {
      const el = root.querySelector('.zone[data-z="' + z.key + '"]');
      if (!el) continue;
      const t = el.querySelector(".zt").getBoundingClientRect();
      const x1 = ox + (f[z.point][0] - V.x) * k + 4, y1 = oy + (f[z.point][1] - V.y) * k;
      const x2 = t.left - sr.left - 6, y2 = t.top - sr.top + t.height / 2;
      const dx = Math.max(16, (x2 - x1) * 0.5);
      out += '<path class="' + (el.classList.contains("on") ? "on" : "") + '" d="M' + n(x1) + " " + n(y1) + " C" + n(x1 + dx) + " " + n(y1) +
        " " + n(x2 - dx) + " " + n(y2) + " " + n(x2) + " " + n(y2) + '"/>';
    }
    svg.setAttribute("viewBox", "0 0 " + n(sr.width) + " " + n(sr.height));
    svg.innerHTML = out;
  }

  /* Days in a row with the goal reached, from the recorder statistics of the
     total: read when the card is shown and then once an hour, never stored. */
  async _fetchStreak() {
    const h = this._h, c = this._c;
    if (!h || !c || !this._built || !this._isBody() || c.show_streak === false || !h.callWS) return;
    const key = this._resolve().entity;
    if (!h.states || !h.states[key]) return;
    const s = this._streak;
    if (this._streakBusy || (s && s.key === key && Date.now() - s.at < HYC_STREAK_EVERY)) return;
    this._streakBusy = true;
    const now = Date.now();
    let rows = null;
    try {
      const res = await h.callWS({
        type: "recorder/statistics_during_period",
        start_time: new Date(now - HYC_STREAK_DAYS * 86400000).toISOString(),
        end_time: new Date(now).toISOString(),
        statistic_ids: [key], period: "day", types: ["max"], units: { volume: "mL" }
      });
      rows = res && Array.isArray(res[key]) ? res[key] : [];
    } catch (e) {
      rows = null; /* no recorder or no statistics: no streak */
    }
    this._streak = { key, at: now, rows };
    this._streakBusy = false;
    this._render();
  }

  /* The classic layout: the glass of version 1. */
  _buildClassic() {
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
      HYC_SETUP_HTML + '<div class="note" id="note" hidden></div></ha-card>';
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
      this._undo(ubtn);
    });
    root.getElementById("setupb").addEventListener("click", (ev) => {
      ev.stopPropagation();
      this._setupTap();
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
  /* The values shown: those of Home Assistant, or the ones expected after the
     taps still on their way (kept in memory for a few seconds, never stored). */
  _values() {
    const d = this._stateValues();
    const o = this._opt;
    if (!o) return d;
    const exp = o.jobs.reduce((acc, j) => hycExpect(acc, j.job), o.base);
    const st = this._h.states && this._h.states[d.r.entity];
    if (o.jobs.every((j) => j.done) &&
      (hycShown(d, exp) || st !== o.seen || Date.now() - o.doneAt >= HYC_SETTLE)) {
      this._opt = null;
      return d;
    }
    return Object.assign({}, d, exp);
  }

  _stateValues() {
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
    if (!this._h || !this._c || !this._built) return;
    this._renderSetup();
    if (this._isBody()) this._renderBody();
    else this._renderClassic();
  }

  /* What an administrator is asked to confirm: "create" (helpers missing),
     "script" (a script of an earlier version) or null. Reads only: the
     configuration of Home Assistant changes only in _setupTap(). */
  _setupNeed() {
    const h = this._h;
    if (!(h.user && h.user.is_admin) || this._c.show_buttons === false) return null;
    /* while Home Assistant starts some entities are not there yet */
    if (h.config && h.config.state && h.config.state !== "RUNNING") return null;
    const r = this._resolve();
    if (r.custom) return null;
    const again = () => this._render();
    if (!hycSetupState(h, r).complete) {
      /* first look for helpers renamed by the user */
      const version = h.entities || true;
      if (this._looked !== version) {
        const first = !this._looked;
        this._looked = version;
        hycLookup(h).catch(() => {}).then(again);
        if (first) return null;
      }
      return "create";
    }
    return hycScriptStatus(h, r.script, again).old ? "script" : null;
  }

  _renderSetup() {
    const box = this.shadowRoot.getElementById("setup");
    const lang = this._lang;
    const busy = this._setupBusy;
    const need = busy || this._setupNeed();
    if (need !== this._setupKind) {
      this._setupKind = need;
      if (!busy) this._setupErr = null;
    }
    box.hidden = !need;
    if (!need) return;
    const btn = this.shadowRoot.getElementById("setupb");
    const r = this._resolve();
    let text = this._setupErr;
    if (need === "create") {
      const found = hycSetupState(this._h, r).found;
      const list = HYC_HELPER_ORDER.filter((k) => !found[k]).map((k) => HYC_HELPERS[k].name).join(", ");
      if (busy) text = hycT(lang, "setting_up");
      else if (!text) text = hycT(lang, "setup_missing", { list });
      btn.textContent = hycT(lang, "setup_button");
    } else {
      if (!text) text = hycT(lang, "script_old", { script: r.script });
      btn.textContent = hycT(lang, busy ? "script_busy" : "script_button");
    }
    this.shadowRoot.getElementById("setupt").textContent = text;
    box.className = "setup" + (this._setupErr && !busy ? " err" : "");
    btn.disabled = !!busy;
  }

  /* The button of the notice: the only place where the card changes the
     configuration of Home Assistant. */
  async _setupTap() {
    const need = this._setupKind;
    if (this._setupBusy || !need || !this._h) return;
    hycHaptic();
    this._setupBusy = need;
    this._setupErr = null;
    this._note(null);
    this._render();
    let err = null;
    if (need === "create") {
      const res = await hycSetup(this._h, this._c);
      if (res.error) err = hycT(this._lang, "setup_fail", { error: res.error });
      /* the new entities reach the page a moment later */
      else await hycWaitFor(() => hycSetupState(this._h, this._resolve()).complete, 10000);
    } else {
      try {
        await hycUpdateScript(this._h, this._resolve().script);
      } catch (e) {
        err = hycT(this._lang, "script_fail", { error: hycErrText(e) });
      }
    }
    this._setupBusy = null;
    this._setupErr = err;
    this._sig = null;
    this._render();
  }

  _renderBody() {
    const h = this._h, c = this._c;
    const root = this.shadowRoot;
    const lang = this._lang;
    const d = this._values();
    const v = d.value, target = d.target;
    const tz = hycTimeZone(h);
    const now = new Date();
    const nowMin = hycMinutesIn(now, tz);
    const wb = hycWakeBed(c, h, tz);
    const glass = Number(c.glass_size) > 0 ? Number(c.glass_size) : HYC_DEFAULTS.glass_size;
    const st = this._streak;
    const streak = c.show_streak !== false && st && st.rows
      ? hycStreak(st.rows, target, v, now, h.config && h.config.time_zone) : null;
    const sig = [v, d.last, target, nowMin, wb.wake, wb.bed, streak, h.locale && h.locale.time_format].join("|");
    if (sig === this._sig) return;
    this._sig = sig;
    const p = v === null ? 0 : v / target;
    const sch = hycSchedule(target, glass, wb.wake, wb.bed);
    const pace = v === null ? null : hycPace(v, sch.expected(nowMin));
    const total = v === null ? "--" : hycLitres(h, v);
    const goal = hycLitres(h, target);
    const chip = root.getElementById("streak");
    chip.hidden = !(streak >= 2);
    if (streak >= 2) root.getElementById("streakt").textContent = hycT(lang, "streak", { n: streak });
    root.getElementById("v").textContent = total;
    root.getElementById("of").textContent = hycT(lang, "of_goal", { target: goal,
      percent: v === null ? "--%" : Math.round(Math.min(999, p * 100)) + "%" });
    /* water level, bubbles */
    const level = hycWaterLevel(this._figure, p);
    for (const water of root.querySelectorAll(".water")) {
      water.style.transform = "translateY(" + level.toFixed(1) + "px)";
      water.style.opacity = p > 0 ? "1" : "0";
    }
    const bubbles = root.getElementById("bubbles");
    bubbles.style.display = p > 0.08 ? "" : "none";
    const from = HYC_VIEWBOX.feet - 8 - level;
    for (const b of bubbles.querySelectorAll("circle")) {
      b.setAttribute("cy", from.toFixed(1));
      b.style.setProperty("--rise", (-(from - 10)).toFixed(1) + "px");
    }
    const fig = root.getElementById("fig");
    const figLabel = this._main
      ? hycT(lang, "figure_add", { total, target: goal, amount: hycAmount(h, this._main.ml) })
      : hycT(lang, "figure_info", { total, target: goal });
    fig.setAttribute("aria-label", figLabel);
    fig.title = figLabel;
    /* zones */
    for (const z of hycZones(v, target)) {
      const dot = root.querySelector('.dot[data-z="' + z.key + '"]');
      if (dot) dot.classList.toggle("on", z.reached);
      const el = root.querySelector('.zone[data-z="' + z.key + '"]');
      if (!el) continue;
      el.classList.toggle("on", z.reached);
      el.querySelector("ha-icon").hidden = !z.reached;
      el.querySelector(".zs").textContent = z.reached ? hycT(lang, "zone_reached")
        : hycT(lang, "zone_due", { amount: hycLitres(h, z.ml), time: hycDueClock(h, sch.dueTime(z.ml)) });
    }
    /* message */
    root.getElementById("msg").textContent = v === null ? "" : hycT(lang, hycMessageKey(p, pace.state));
    let sub;
    if (v === null) sub = hycT(lang, "unavailable");
    else if (p >= 1) sub = v > target ? hycT(lang, "over", { amount: hycLitres(h, v - target) }) : hycT(lang, "goal_reached");
    else {
      const n = hycGlassesLeft(v, target, glass);
      const amount = hycAmount(h, Math.round(Math.abs(pace.diff) / 10) * 10);
      sub = hycT(lang, n === 1 ? "glasses_left_one" : "glasses_left", { n }) + " · " +
        hycT(lang, "pace_" + pace.state, { amount });
    }
    root.getElementById("sub").textContent = sub;
    /* undo */
    const ub = root.getElementById("ubtn");
    if (ub) {
      const can = d.last !== null && d.last > 0;
      ub.disabled = !can;
      const label = can ? hycT(lang, "undo_last_add", { amount: hycAmount(h, d.last) }) : hycT(lang, "undo_nothing");
      ub.setAttribute("aria-label", label);
      ub.title = label;
    }
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => this._links());
  }

  _renderClassic() {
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
    msg.textContent = v === null ? "" : hycT(lang, hycStageKey(p));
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

  /* Whether a tap can add water. When a helper it needs is missing nothing is
     created and nothing is sent: a note says what to do. */
  _ready() {
    const r = this._resolve();
    if (r.custom) return true;
    const found = hycSetupState(this._h, r).found;
    if (found.script && found.logged && found.last) return true;
    const admin = !!(this._h.user && this._h.user.is_admin);
    this._note(hycT(this._lang, admin ? "setup_first" : "need_admin"), false);
    return false;
  }

  /* The service of the script to call. */
  async _script() {
    const id = this._resolve().script;
    const obj = await hycScriptKey(this._h, id);
    const ok = await hycWaitFor(() => {
      const hh = this._h;
      if (!hh) return false;
      if (hh.services) return !!(hh.services.script && hh.services.script[obj]);
      return !!(hh.states && hh.states[id]);
    }, 10000);
    if (!ok) throw { hyc: hycT(this._lang, "no_script", { script: id }) };
    return obj;
  }

  _fail(e) {
    if (e && e.hycTimeout) e = { hyc: hycT(this._lang, "no_answer") };
    if (e && e.hyc) {
      this._note(e.hyc, true);
      this._toast(hycT(this._lang, "error"), true);
      return;
    }
    this._toast(hycT(this._lang, "error"), true);
    this._note(hycT(this._lang, "log_fail", { error: hycErrText(e) }), true);
    console.warn("HYDRATION-CARD: the script failed", e);
  }

  /* A tap: shown at once (toast, total, figure), then queued (see hycQueue).
     The button stays pressed until its water is added. */
  _submit(job, btn) {
    if (!this._h || !this._built || !this._ready()) return;
    if (!this._queue) this._queue = hycQueue(HYC_QUEUE_MAX);
    const before = this._values();
    if (job.undo && !(before.last > 0)) return;
    const entry = { job, done: false };
    const run = this._queue.push(async () => {
      try {
        await this._call(job);
        entry.done = true;
        this._note(null);
      } catch (e) {
        this._drop(entry);
        this._fail(e);
      } finally {
        this._settle();
      }
    });
    if (!run) {
      return;
    }
    if (!this._opt) {
      const d = this._stateValues();
      this._opt = { base: { value: d.value, logged: d.logged, last: d.last }, jobs: [], doneAt: 0 };
    }
    this._opt.jobs.push(entry);
    hycHaptic();
    this._toast(job.undo ? "-" + hycAmount(this._h, before.last) : "+" + hycAmount(this._h, job.amount), !!job.undo);
    this._sig = null;
    this._render();
    if (!btn) return;
    btn._hycBusy = (btn._hycBusy || 0) + 1;
    btn.classList.add("busy");
    run.then(() => setTimeout(() => {
      btn._hycBusy -= 1;
      if (!btn._hycBusy) btn.classList.remove("busy");
    }, 160));
  }

  /* One call of the script, once Home Assistant is connected. */
  async _call(job) {
    const obj = await this._script();
    if (this._h.connected === false) {
      this._note(hycT(this._lang, "waiting"), false);
      const back = await hycWaitFor(() => !this._h || this._h.connected !== false, HYC_CALL_TIMEOUT);
      if (!back) throw { hyc: hycT(this._lang, "offline") };
    }
    const data = job.undo ? { undo: true } : { amount: job.amount };
    await hycWithTimeout(this._h.callService("script", obj, data), HYC_CALL_TIMEOUT);
  }

  /* A failed tap no longer counts in the values shown. */
  _drop(entry) {
    const o = this._opt;
    if (!o) return;
    o.jobs = o.jobs.filter((j) => j !== entry);
    if (!o.jobs.length) this._opt = null;
  }

  /* After the last queued call: the expected values give way to the states of
     Home Assistant as soon as they match, at the next state of the total, or
     after HYC_SETTLE ms. */
  _settle() {
    const o = this._opt;
    if (o && o.jobs.every((j) => j.done)) {
      o.doneAt = Date.now();
      o.seen = this._h.states && this._h.states[this._resolve().entity];
      clearTimeout(this._settleT);
      this._settleT = setTimeout(() => {
        this._sig = null;
        this._render();
      }, HYC_SETTLE + 50);
    }
    this._sig = null;
    this._render();
  }

  _add(ml, btn) {
    if (ml > 0) this._submit({ amount: ml }, btn);
  }

  _undo(btn) {
    this._submit({ undo: true }, btn);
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

function hycEditorSchema(lang, config) {
  const body = !config || config.layout !== "classic";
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
  const select = (name, values, label) => ({ name, selector: { select: { mode: "dropdown",
    options: values.map((v) => ({ value: v, label: label(v) })) } } });
  const head = [
    select("layout", HYC_LAYOUTS, (v) => hycT(lang, "ed_layout_" + v)),
    body
      ? { type: "grid", name: "", schema: [
        { name: "title", selector: { text: {} } },
        select("figure", Object.keys(HYC_FIGURES), (v) => hycT(lang, "ed_figure_" + v))
      ] }
      : { type: "grid", name: "", schema: [
        { name: "title", selector: { text: {} } },
        { name: "icon", selector: { icon: {} } }
      ] },
    { type: "grid", name: "", schema: [
      { name: "target", selector: { number: { min: 500, max: HYC_MAX_DAY, step: 50, mode: "box", unit_of_measurement: "mL" } } },
      { name: "glass_size", selector: amount(50) }
    ] }
  ];
  const look = body
    ? [
      { name: "color", selector: { text: {} } },
      { type: "grid", name: "", schema: [
        { name: "show_zones", selector: { boolean: {} } },
        { name: "show_streak", selector: { boolean: {} } },
        { name: "show_schedule_note", selector: { boolean: {} } },
        { name: "show_buttons", selector: { boolean: {} } }
      ] },
      select("primary_preset", ["1", "2", "3", "4"], (v) => hycT(lang, "ed_preset", { n: v })),
      { name: "schedule", type: "expandable", flatten: true, title: hycT(lang, "ed_schedule"), schema: [
        { type: "grid", name: "", schema: [
          { name: "wake_time", selector: { time: {} } },
          { name: "bed_time", selector: { time: {} } }
        ] },
        { name: "wake_entity", selector: { entity: { domain: ["input_datetime", "sensor"] } } },
        { name: "bed_entity", selector: { entity: { domain: ["input_datetime", "sensor"] } } }
      ] }
    ]
    : [
      { type: "grid", name: "", schema: [
        { name: "show_glasses", selector: { boolean: {} } },
        { name: "show_buttons", selector: { boolean: {} } }
      ] }
    ];
  return head.concat(look, presets, [{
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
    else if (k === "primary_preset" && Number(v) === HYC_DEFAULTS.primary_preset) delete out[k];
    else if (k === "primary_preset") out[k] = Number(v);
    else if ((k === "wake_time" || k === "bed_time") && hycParseTime(v) !== null) {
      const t = hycParseTime(v);
      out[k] = String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
      if (out[k] === HYC_DEFAULTS[k]) delete out[k];
    }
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
    data.primary_preset = String(data.primary_preset);
    data.source_entity = r.source_entity || undefined;
    for (const k of ["entity", "logged_entity", "last_entity", "script"]) data[k] = st[r[k]] || this._config[k] ? r[k] : undefined;
    delete data.type;
    for (const k of Object.keys(HYC_LEGACY).concat(HYC_DROPPED)) delete data[k];
    this._form.hass = this._hass;
    this._form.schema = hycEditorSchema(lang, this._config);
    this._form.data = data;
    this._renderHelpersPanel();
    if (!r.custom && !hycSetupState(this._hass, r).complete && !this._looked) {
      this._looked = true;
      hycLookup(this._hass).then(() => this._update(), () => {});
    }
    this._readTotal(r);
  }

  /* Whether the total of the day is a sensor that the card may offer to update. */
  _ownTotal(r) {
    const h = this._hass;
    const ent = h.entities && h.entities[r.entity];
    return !r.custom && !r.customTotal && !!(h.user && h.user.is_admin) && !!(h.states && h.states[r.entity]) &&
      !(ent && ent.platform && ent.platform !== "template");
  }

  /* Reads once which hydration sensor the total adds now, for the notice. */
  async _readTotal(r) {
    if (this._totalRead || !this._ownTotal(r)) return;
    this._totalRead = true;
    try {
      this._total = await hycReadSource(this._hass, r.entity, r.logged_entity);
    } catch (e) {
      this._total = null;
    }
    this._renderHelpersPanel();
  }

  /* The total does not add the chosen sensor. A template not written by the card
     is only considered after the sensor was changed in this editor. */
  _totalOutdated(r) {
    if (!this._ownTotal(r)) return false;
    if (!this._total) return !!this._srcChanged;
    return this._total.source !== r.source_entity && !!(r.source_entity || this._srcChanged);
  }

  _changed(value) {
    const before = hycResolve(this._config, this._hass).source_entity;
    this._config = hycCleanConfig(Object.assign({}, this._config, value), this._hass);
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: JSON.parse(JSON.stringify(this._config)) }, bubbles: true, composed: true
    }));
    const after = hycResolve(this._config, this._hass).source_entity;
    if (after !== before) {
      this._srcChanged = true;
      this._hpMsg = null;
    }
    this._renderHelpersPanel();
  }

  _name(id) {
    const s = this._hass.states && this._hass.states[id];
    return (s && s.attributes && s.attributes.friendly_name) || id;
  }

  /* "Update total sensor": the total of the day adds the chosen sensor. */
  async _updateTotal() {
    if (this._hpBusy || !this._hass) return;
    const h = this._hass;
    const lang = hycLang(h);
    const r = hycResolve(this._config, h);
    const source = r.source_entity;
    this._hpBusy = "total";
    this._hpMsg = null;
    this._renderHelpersPanel();
    try {
      await hycUpdateSource(h, r.entity, source, r.logged_entity);
      this._total = { source };
      this._srcChanged = false;
      this._hpMsg = { text: source ? hycT(lang, "ed_src_done", { source: this._name(source) }) : hycT(lang, "ed_src_none"), err: false };
    } catch (e) {
      this._hpMsg = { text: hycT(lang, "ed_src_fail", { error: hycErrText(e) }), err: true };
    }
    this._hpBusy = null;
    this._renderHelpersPanel();
  }

  /* "Update script": a script of an earlier version of the card. */
  async _updateScript() {
    if (this._hpBusy || !this._hass) return;
    const lang = hycLang(this._hass);
    this._hpBusy = "script";
    this._hpMsg = null;
    this._renderHelpersPanel();
    try {
      await hycUpdateScript(this._hass, hycResolve(this._config, this._hass).script);
      this._hpMsg = { text: hycT(lang, "ed_hp_repaired"), err: false };
    } catch (e) {
      this._hpMsg = { text: hycT(lang, "script_fail", { error: hycErrText(e) }), err: true };
    }
    this._hpBusy = null;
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
        ".hyc-hp-n{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px;padding:10px 12px;border-radius:10px;" +
        "background:var(--secondary-background-color,rgba(127,127,127,.12))}" +
        ".hyc-hp-n[hidden]{display:none}" +
        ".hyc-hp-n span{flex:1 1 220px;min-width:0;font-size:13px;line-height:1.45;color:var(--primary-text-color);overflow-wrap:anywhere}" +
        "</style>" +
        '<div class="hyc-hp-t"></div><div class="hyc-hp-d"></div>' +
        '<div class="hyc-hp-n hyc-hp-script" hidden><span></span><button type="button"></button></div>' +
        '<div class="hyc-hp-n hyc-hp-total" hidden><span></span><button type="button"></button></div>' +
        '<div class="hyc-hp-row"><button type="button"></button><span class="hyc-hp-s"></span></div>';
      box.querySelector(".hyc-hp-row button").addEventListener("click", () => this._createHelpers());
      box.querySelector(".hyc-hp-script button").addEventListener("click", () => this._updateScript());
      box.querySelector(".hyc-hp-total button").addEventListener("click", () => this._updateTotal());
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
    const notice = (cls, show, text, label) => {
      const n = this._hp.querySelector(cls);
      n.hidden = !show;
      if (!show) return;
      const b = n.querySelector("button");
      n.querySelector("span").textContent = text;
      b.textContent = label;
      b.disabled = !!this._hpBusy;
    };
    const old = admin && !r.custom && setup.found.script &&
      hycScriptStatus(h, r.script, () => this._renderHelpersPanel()).old;
    notice(".hyc-hp-script", old, hycT(lang, "script_old", { script: r.script }),
      hycT(lang, this._hpBusy === "script" ? "script_busy" : "script_button"));
    notice(".hyc-hp-total", this._totalOutdated(r), hycT(lang, r.source_entity ? "ed_src_need" : "ed_src_need_none",
      { name: this._name(r.entity), entity: r.entity, source: r.source_entity ? this._name(r.source_entity) : "" }),
      hycT(lang, this._hpBusy === "total" ? "script_busy" : "ed_src_button"));
    const creating = this._hpBusy === "create";
    const btn = this._hp.querySelector(".hyc-hp-row button"), st = this._hp.querySelector(".hyc-hp-s");
    btn.textContent = hycT(lang, creating ? "ed_hp_busy" : "ed_hp_button");
    btn.hidden = !admin || r.custom || (setup.complete && !creating);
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
    this._hpBusy = "create";
    this._hpMsg = null;
    this._renderHelpersPanel();
    const r = await hycSetup(this._hass, this._config);
    this._hpBusy = null;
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
    description: "Water drunk today in a figure that fills up with water (or a glass), with a drinking schedule, a streak and quick buttons to add water and undo.",
    preview: true,
    documentationURL: HYC_REPO_URL
  });
  console.info("%c HYDRATION-CARD %c v" + HYC_VERSION + " ",
    "background:#00bcd4;color:#000;border-radius:4px 0 0 4px;padding:2px 6px",
    "background:#444;color:#fff;border-radius:0 4px 4px 0;padding:2px 6px");
}
