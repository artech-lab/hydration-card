# Hydration Card

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz/docs/faq/custom_repositories/)
[![GitHub release](https://img.shields.io/github/v/release/artech-lab/hydration-card)](https://github.com/artech-lab/hydration-card/releases)
[![Validate](https://github.com/artech-lab/hydration-card/actions/workflows/validate.yml/badge.svg)](https://github.com/artech-lab/hydration-card/actions/workflows/validate.yml)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](LICENSE)

**English** | [Italiano](README.it.md)

A Home Assistant dashboard card for the water you drink each day, playful but clear: a **human figure that
fills up with water** (man or woman) with animated waves, the litres and the percentage of your daily goal,
three zones that light up along the way, a **drinking schedule** from wake-up to bedtime that tells you if you
are on track, and a **streak** of days with the goal reached. **Quick buttons** add a sip, a glass or a bottle in
one tap (or tap the figure), with **undo**. If your phone tracks hydration (for example Health Connect through
the companion app) its water is added to the total. The glass of version 1 is still available as
`layout: classic`.

Add it, press **Create helpers** once and it works: no YAML, no restarts.

<img src="https://raw.githubusercontent.com/artech-lab/hydration-card/main/images/preview.png" alt="The card with demo data: man and woman figures, English and Italian, dark and light theme, half way and goal reached" width="760">

<sub>Screenshots made with fictional demo data.</sub>

## Features

- **One-button setup**: when its helpers are missing the card lists them, and an administrator creates them with
  **Create helpers** (see [How it works](#how-it-works)). The hydration sensor of your phone, if any, is found
  automatically.
- **Nothing changes without asking**: the card changes the configuration of Home Assistant only when an
  administrator presses a button that says what it does.
- **A figure that fills up**: man or woman, water with two waves and bubbles in the color you choose, from
  the feet to the head. Tap it to add your main amount, press and hold it for the history.
- **Zones**: *Active muscles* at 30% of the goal, *More energy* at 60%, *Clear mind* at 100%, each with the
  time by which you should reach it.
- **When to drink**: a glass when you wake up, then the rest spread evenly until 2 h before bed (see
  [When to drink](#when-to-drink)). The card tells you if you are ahead, on track or behind.
- **Streak**: the days in a row with the goal reached, read from the statistics of Home Assistant.
- **Quick buttons**: four configurable buttons (by default sip 150 mL, glass 250 mL, bottle 500 mL,
  big bottle 750 mL), the main one highlighted, with a light vibration in the companion app and a
  "+250 mL" toast.
- **Undo** the last amount (the button is disabled when there is nothing to undo).
- **Classic layout**: the animated glass of version 1, with `layout: classic`.
- **Your data stays in Home Assistant**: nothing is stored or calculated in the browser. The total of the day
  is a sensor with history and long-term statistics, ready for automations, goals and other cards.
- **One total, many sources**: the water of the app plus the water added with the card, from any device or
  dashboard, and from automations, NFC tags or voice through the same script.
- **English and Italian**, following the language and number format of your Home Assistant profile.
- **Native look**: theme colours, light and dark mode, sections layout (from 6 columns), keyboard accessible,
  animations off with *reduce motion*, a visual editor for every option.

## Requirements

- Home Assistant 2024.8 or newer, with the default `automations.yaml` and `scripts.yaml` (every new
  installation has them).
- An administrator account to create the helpers (afterwards every user can use the card).
- Optional: a hydration sensor of the phone or of another integration, in mL, L, cL, dL or fl. oz. For
  example the *Daily hydration* sensor of the Android companion app, enabled in its Health Connect sensors.

## Installation

### HACS (recommended)

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=artech-lab&repository=hydration-card&category=plugin)

1. In HACS (*Marketplace* from Home Assistant 2026.11) search for **Hydration Card**. If it is not listed,
   add `https://github.com/artech-lab/hydration-card` as a custom repository with type **Dashboard**.
2. Download it. HACS adds the dashboard resource by itself.
3. Reload the browser page.

### Manual

1. Download `hydration-card.js` from the [latest release](https://github.com/artech-lab/hydration-card/releases/latest)
   and copy it to `/config/www/`.
2. *Settings → Dashboards → ⋮ → Resources → Add resource*: URL `/local/hydration-card.js`, type
   **JavaScript module**.
3. Reload the browser page.

## Usage

In a dashboard: *Edit → Add card → Hydration Card*. Nothing else is needed:

```yaml
type: custom:hydration-card
```

Tap a quick button (or the figure, for the highlighted amount) to add water and the undo button to take it
back. Tap the total, or press and hold the figure, to open the history of the total of the day. In the
classic layout, tap the glass or the values. The first time, an administrator presses **Create helpers** in the
notice on the card: after a few seconds the card works for everybody. Until then the water buttons add nothing
and say so. Taps answer at once
and are never lost: the total changes as soon as you tap, every tap is sent in order, even while Home Assistant
is still answering the previous one, and without a connection the card waits for it to come back. If Home
Assistant does not answer within 15 seconds the card says so: check the total before tapping again.

## How it works

The water you add has to live somewhere that every phone, tablet and automation can see, and that survives a
cleared browser. So the card keeps it in Home Assistant, in five entities. When any of them is missing, a notice
on the card names it, and the card creates it only when an administrator presses **Create helpers** (or
**Create now** in the visual editor). Adding water never creates anything:

| Entity | Type | What it does |
| --- | --- | --- |
| `input_number.hydration_logged_today` | Number helper | Water added today with the card (mL). |
| `input_number.hydration_last_amount` | Number helper | The last amount added, for **Undo**. |
| `sensor.hydration_today` | Template sensor | **Total of the day** (mL, `state_class: measurement`): the hydration sensor of the app plus the water added with the card. |
| `script.hydration_log_water` | Script | Adds an amount (`amount`, mL; negative to remove) or undoes the last one (`undo: true`). |
| `automation.hydration_daily_reset` | Automation | At midnight sets the two numbers back to 0, and at startup if Home Assistant was off at midnight. |

Their names are fixed English strings in every language, so entity ids are predictable. Entities that
already exist with these names are reused. The number helpers, the script and the automation are
recognised even if you changed both their name and their entity id; for the total sensor keep at least one of the
two, or choose it with `entity`. An existing script is never overwritten by the creation. The card itself only shows the
values of these entities and calls the script; the sums, the undo and the daily reset all happen in Home
Assistant. Nothing is kept in the browser (no local storage, no cookies).

The phone's hydration sensor usually starts again from zero at midnight by itself, so after the reset the
total of the day starts again too.

If you prefer YAML, [`examples/packages/hydration.yaml`](examples/packages/hydration.yaml) defines the same
entities as a package: the card finds them and creates nothing.

### The hydration sensor of the app

The card looks for a sensor with a volume unit and *hydration* (also *idratazione*, *water intake*) in its id,
name or translation key, preferring a daily one on a device; template sensors and hidden entities are skipped.
It is added to `sensor.hydration_today` when the helpers are created. To use another one, pick it in the
editor (*Sensors and helpers → Hydration sensor of the app*). The total sensor does not change by itself: the
editor shows which sensor has to be updated, and **Update total sensor** replaces its template. The update is
immediate and stays even if you then cancel the editor; if you skip it, the total keeps adding the previous
sensor and the notice is there again the next time you open the editor.

Water added in the hydration app of the phone reaches Home Assistant through the app; water added with the
card stays in Home Assistant (the companion app cannot write to Health Connect). Log each drink in one place
only, or it is counted twice.

## Configuration

Every option is optional and available in the visual editor.

| Option | Default | Description |
| --- | --- | --- |
| `layout` | `body` | `body`: the figure that fills up; `classic`: the glass of version 1. |
| `title` | "Hydration" (localized) | Card title. |
| `figure` | `man` | `man` or `woman` (body layout). |
| `color` | `var(--info-color, #03a9f4)` | Color of the water (body layout): a theme color name (`blue`, `teal`, `primary`…), a `#hex` color or any CSS color. Every shade comes from it. |
| `target` | `2000` | Daily goal in mL. |
| `glass_size` | `250` | mL of one glass: "N glasses to go", the first glass of the schedule, the row of glasses of the classic layout. |
| `wake_time` | `07:00` | Wake-up time, for the schedule (body layout). |
| `bed_time` | `23:00` | Bedtime; a time before `wake_time` means after midnight. |
| `wake_entity` | – | Wake-up time from an entity: an `input_datetime` with a time, or a sensor with `device_class: timestamp` (its local time). When valid it wins over `wake_time`. |
| `bed_entity` | – | Bedtime from an entity, as above. |
| `show_zones` | `true` | Zones on the figure. |
| `show_streak` | `true` | Streak chip (shown from 2 days). |
| `show_schedule_note` | `true` | Note on the schedule. |
| `primary_preset` | `2` | The highlighted button (1–4), also added by tapping the figure. |
| `show_buttons` | `true` | Quick buttons and undo. |
| `icon` | `mdi:cup-water` | Header icon (classic layout). |
| `show_glasses` | `true` | Row of glasses (classic layout). |
| `preset1_name` … `preset4_name` | Sip, Glass, Bottle, Big bottle (localized) | Names of the four buttons. |
| `preset1_ml` … `preset4_ml` | `150`, `250`, `500`, `750` | Amounts in mL; `0` hides the button. |
| `preset1_icon` … `preset4_icon` | `mdi:water`, `mdi:cup-water`, `mdi:bottle-tonic-outline`, `mdi:bottle-soda-classic-outline` | Icons of the buttons. |
| `source_entity` | found automatically | Hydration sensor of the app, added to the total. |
| `entity` | `sensor.hydration_today` | Total of the day shown by the card. |
| `logged_entity` | `input_number.hydration_logged_today` | Water added today. |
| `last_entity` | `input_number.hydration_last_amount` | Last amount, for undo. |
| `script` | `script.hydration_log_water` | Script called with `amount` (mL) or `undo: true`. |

Setting `script`, `logged_entity` or `last_entity` means you manage the helpers yourself: the card then never
creates any. See [`examples/`](examples) for a full configuration. The option `phone_entity` of earlier inline
versions of the card still works; the visual editor renames it to `source_entity` when saving.

The text on the highlighted button is dark, for contrast with the default light blue: with a dark `color`
choose a lighter shade.

### The daily goal

The default goal is 2 L of drinks a day. EFSA sets the adequate intake of *total* water at 2.0 L a day for
women and 2.5 L for men, of which about 20% usually comes from food [1][2]. Needs grow with heat, exercise,
pregnancy and breastfeeding: set your own goal with `target`.

### When to drink

No health authority sets a timetable for drinking: the schedule of the card is a practical rule, not a medical
prescription. Only the daily amount comes from a reference source.

- **How much**: the daily goal (`target`), in line with the EFSA reference values [1][2].
- **Until when**: drinking stops 2 h before bed, so that the water of the day does not wake you up at night.
- **How**: a glass (`glass_size`) within 30 minutes of waking up, then the rest of the goal spread evenly
  until the stop. With 07:00–23:00 and a goal of 2.5 L: 0.75 L by 10:30, 1.50 L by 15:00, 2.50 L by 21:00.

The card compares the total with the amount expected by now: **ahead** from 150 mL more, **on track** down to
100 mL less, otherwise **behind** by the difference. If you go to bed after midnight, set a `bed_time` earlier
than `wake_time` (for example 01:00). With less than 4 h between the two, the goal is spread evenly over the
whole interval. Times follow the 12/24 h format and the time zone of your profile, rounded to 15 minutes.

### The streak

The chip with the flame counts the days in a row with the goal reached, up to yesterday, plus today when the
goal is already reached; it is shown from 2 days. The card reads the daily maximum of `sensor.hydration_today`
from the long-term statistics of the recorder (the last 60 days, when the card is shown and then once an
hour): nothing is stored in the browser. The sensor has `state_class: measurement`, so Home Assistant keeps
these statistics by itself; a new installation shows the streak after two full days. Without statistics (for
example a total sensor without `state_class`, or the recorder excluded for it) the chip is not shown.

## In automations, NFC tags and voice

The script works from anywhere, and every card shows the new total:

```yaml
# An NFC tag on your water bottle
triggers:
  - trigger: tag
    tag_id: water-bottle
actions:
  - action: script.hydration_log_water
    data:
      amount: 750
```

```yaml
# Remove the last amount
action: script.hydration_log_water
data:
  undo: true
```

`sensor.hydration_today` works with goal and reminder automations, for example a notification at 18:00 when it
is below 1500 mL, and with other cards (history graph, statistics, gauges).

## Removing the helpers

Delete the two number helpers and *Hydration today* in *Settings → Devices & services → Helpers*, the script
*Hydration log water* in *Settings → Automations & scenes → Scripts* and the automation *Hydration daily
reset* in *Settings → Automations & scenes*. If the card is still on a dashboard, it shows the notice with
**Create helpers** again, but creates nothing until you press it.

## Languages

English and Italian, for the card and the visual editor. The language follows the Home Assistant profile;
any other language falls back to English. Contributions of new languages are welcome: copy the `en` block of
`HYC_I18N` in [`dist/hydration-card.js`](dist/hydration-card.js), translate the strings and open a pull request.
Nothing else in the file depends on the language, and the unit tests check that every key and placeholder
(`{amount}`) is present. The card file is UTF-8, so write the texts normally, with their accents and special
letters (`"Oltre metà"`, `"Größe"`), without `\uXXXX` escapes. The first two keys, `find_source` and
`find_daily`, are not shown: they are the words (separated by commas) that recognise the hydration sensor of
the phone app when it is named in your language, for example `"idratazione, acqua bevuta"`.

## Troubleshooting

- **"To start, an administrator presses "Create helpers""** — the helpers do not exist yet and only an
  administrator can create them, with **Create helpers** on the card or **Create now** in the visual editor.
- **"Missing in Home Assistant"** — the listed helpers were not found: press **Create helpers**, or restore them
  if you deleted or disabled them.
- **"Could not create the helpers"** — the message gives the cause. Home Assistant needs the default
  `automation: !include automations.yaml` and `script: !include scripts.yaml` lines in `configuration.yaml`.
  Fix the cause
  and press the button again: the card continues where it stopped. If the script "already exists but is not
  available", it is disabled or not valid: enable, fix or delete it.
- **The water of the app is missing** — check that the sensor has a value and a volume unit, then pick it in
  the editor. With the Android companion app, enable the *Daily hydration* sensor in *Settings → Companion
  app → Manage sensors* and grant the Health Connect permission.
- **Water counted twice** — the same drink was logged both in the phone app and with the card.
- **Yesterday's water still there in the morning** — the reset runs at midnight; at startup it runs only if the
  script last added water before today, so add water through the card or the script rather than editing the
  number helper by hand.
- **The card is not in the card picker** — reload the browser page with a cleared cache after installing or
  updating.
- **Two copies loaded** — the browser console warns when the card is loaded twice (for example a manual
  resource and HACS): keep only `/hacsfiles/hydration-card/hydration-card.js`.

## Development

```bash
npm test             # unit tests of discovery, formatting, helpers, translations and the encoding (Node 20+)
node tests/check-encoding.mjs   # only the encoding check: UTF-8 without BOM, LF, no invisible characters
npm install && npx playwright install chromium   # once, for the two commands below
npm run test:e2e     # browser tests with a simulated Home Assistant
npm run screenshots  # regenerates the images in images/ with demo data
```

## Disclaimer

This card is a tracking aid, not a medical device. Ask your doctor about the right amount of water for you,
especially with heart or kidney conditions. Health Connect and other product names belong to their respective
owners; this project is not affiliated with them.

## Upgrading to 2.2

The card no longer creates or changes anything by itself: creating helpers, updating the script of 1.0.0 and
changing the sensor added by the total each have their own button. If all your helpers exist, there is nothing to
do.

## Upgrading from 1.x

- The default layout is now the figure: add `layout: classic` to keep the glass of version 1.
- The default quick buttons changed (sip 150 mL, glass 250 mL, bottle 500 mL, big bottle 750 mL). Buttons
  already set in your configuration do not change.
- The helpers, their entity ids, the script fields and the automation are the same. A script created by 1.0.0
  may need an update for undo to work: the card and its editor show a notice to administrators, and **Update
  script** rewrites its whole `sequence`, including any step you added (its other options are kept). A script kept
  in YAML has to be updated by hand from
  [`examples/packages/hydration.yaml`](examples/packages/hydration.yaml).

## References

1. EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA). *Scientific Opinion on Dietary reference
   values for water.* EFSA Journal, 2010; 8(3):1459. [doi:10.2903/j.efsa.2010.1459](https://doi.org/10.2903/j.efsa.2010.1459)
2. EFSA. *EFSA sets European dietary reference values for nutrient intakes* (press release, 26 March 2010).
   [efsa.europa.eu](https://www.efsa.europa.eu/en/press/news/nda100326)

## License

Copyright © 2026 The hydration-card contributors. Released under the
[GNU General Public License v3.0 or later](LICENSE).
