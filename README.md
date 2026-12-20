# Hydration Card

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz/docs/faq/custom_repositories/)
[![GitHub release](https://img.shields.io/github/v/release/artech-lab/hydration-card)](https://github.com/artech-lab/hydration-card/releases)
[![Validate](https://github.com/artech-lab/hydration-card/actions/workflows/validate.yml/badge.svg)](https://github.com/artech-lab/hydration-card/actions/workflows/validate.yml)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](LICENSE)

**English** | [Italiano](README.it.md)

A Home Assistant dashboard card for the water you drink each day, playful but clear: a glass that fills up
with an animated wave, the litres and the percentage of your daily goal, a message for every stage and a
row of glasses. **Quick buttons** add a glass or a bottle in one tap, with **undo**. If your phone tracks
hydration (for example Health Connect through the companion app) its water is added to the total.

Add it and it works: no YAML, no helpers to create by hand, no restarts.

<img src="https://raw.githubusercontent.com/artech-lab/hydration-card/main/images/preview.png" alt="The card with demo data: English with the dark theme, Italian with the light theme" width="760">

<sub>Screenshots made with fictional demo data.</sub>

## Features

- **Zero configuration**: the first time an administrator adds water, the card creates its helpers in Home
  Assistant by itself (see [How it works](#how-it-works)). The hydration sensor of your phone, if any, is
  found automatically.
- **Quick buttons**: four configurable buttons (by default glass 250 mL, bottle 500 mL, bottle 750 mL,
  big bottle 1 L), with haptic feedback in the companion app and a "+250 mL" toast.
- **Undo** the last amount, shown only when there is something to undo.
- **Animated glass**: wave and bubbles while it fills, green when the goal is reached.
- **Your data stays in Home Assistant**: nothing is stored or calculated in the browser. The total of the day
  is a sensor with history and long-term statistics, ready for automations, goals and other cards.
- **One total, many sources**: the water of the app plus the water added with the card, from any device or
  dashboard, and from automations, NFC tags or voice through the same script.
- **English and Italian**, following the language and number format of your Home Assistant profile.
- **Native look**: theme colours, light and dark mode, sections layout, keyboard accessible, a visual editor
  for every option.

## Requirements

- Home Assistant 2024.8 or newer, with the default `automations.yaml` and `scripts.yaml` (every new
  installation has them).
- An administrator account to add water the first time (afterwards every user can use the card).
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

Tap a quick button to add water and **Undo last** to take it back. Tap the glass or the values to open the
history of the total of the day. The first time, an administrator has to add water once: the card shows
"Creating the helpers in Home Assistant..." for a few seconds and then works for everybody.

## How it works

The water you add has to live somewhere that every phone, tablet and automation can see, and that survives a
cleared browser. So the card keeps it in Home Assistant, in five entities that it creates itself the first time
an administrator adds water (or when you press **Create now** in the visual editor):

| Entity | Type | What it does |
| --- | --- | --- |
| `input_number.hydration_logged_today` | Number helper | Water added today with the card (mL). |
| `input_number.hydration_last_amount` | Number helper | The last amount added, for **Undo**. |
| `sensor.hydration_today` | Template sensor | **Total of the day** (mL, `state_class: measurement`): the hydration sensor of the app plus the water added with the card. |
| `script.hydration_log_water` | Script | Adds an amount (`amount`, mL; negative to remove) or undoes the last one (`undo: true`). |
| `automation.hydration_daily_reset` | Automation | At midnight sets the two numbers back to 0, and at startup if Home Assistant was off at midnight. |

Their names are fixed English strings in every language, so entity ids are predictable. Entities that
already exist with these names are reused: nothing is ever created twice. The card itself only shows the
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
editor (*Sensors and helpers → Hydration sensor of the app*): the card updates the total sensor for you.

Water added in the hydration app of the phone reaches Home Assistant through the app; water added with the
card stays in Home Assistant (the companion app cannot write to Health Connect). Log each drink in one place
only, or it is counted twice.

## Configuration

Every option is optional and available in the visual editor.

| Option | Default | Description |
| --- | --- | --- |
| `title` | "Hydration" (localized) | Card title. |
| `icon` | `mdi:cup-water` | Header icon. |
| `target` | `2000` | Daily goal in mL. |
| `glass_size` | `250` | mL of one glass in the row of glasses (up to 16 glasses). |
| `show_glasses` | `true` | Row of glasses. |
| `show_buttons` | `true` | Quick buttons and undo. |
| `preset1_name` … `preset4_name` | Glass, Bottle, Bottle, Big bottle (localized) | Names of the four buttons. |
| `preset1_ml` … `preset4_ml` | `250`, `500`, `750`, `1000` | Amounts in mL; `0` hides the button. |
| `preset1_icon` … `preset4_icon` | `mdi:cup-water`, `mdi:bottle-tonic-outline`, `mdi:bottle-tonic`, `mdi:bottle-soda-classic-outline` | Icons of the buttons. |
| `source_entity` | found automatically | Hydration sensor of the app, added to the total. |
| `entity` | `sensor.hydration_today` | Total of the day shown by the card. |
| `logged_entity` | `input_number.hydration_logged_today` | Water added today. |
| `last_entity` | `input_number.hydration_last_amount` | Last amount, for undo. |
| `script` | `script.hydration_log_water` | Script called with `amount` (mL) or `undo: true`. |

Setting `script`, `logged_entity` or `last_entity` means you manage the helpers yourself: the card then never
creates any. See [`examples/`](examples) for a full configuration. The option `phone_entity` of earlier inline
versions of the card still works; the visual editor renames it to `source_entity` when saving.

### The daily goal

The default goal is 2 L of drinks a day. EFSA sets the adequate intake of *total* water at 2.0 L a day for
women and 2.5 L for men, of which about 20% usually comes from food [1]. Needs grow with heat, exercise,
pregnancy and breastfeeding: set your own goal with `target`.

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
reset* in *Settings → Automations & scenes*. If the card is still on a dashboard, it creates them again the next
time an administrator adds water.

## Languages

English and Italian, for the card and the visual editor. The language follows the Home Assistant profile;
any other language falls back to English. Contributions of new languages are welcome: add a dictionary to
`HYC_I18N` with the same keys and placeholders as `en`. The card file is UTF-8, so write the texts normally,
with their accents and special letters (`"Oltre metà"`, `"Größe"`), without `\uXXXX` escapes.

## Troubleshooting

- **"To start, an administrator adds water once"** — the helpers do not exist yet and only an administrator
  can create them. An administrator taps a button once, or presses **Create now** in the visual editor.
- **"Could not create the helpers"** — the message gives the cause. Home Assistant needs the default
  `automation: !include automations.yaml` and `script: !include scripts.yaml` lines in `configuration.yaml`.
  Fix the cause and add water again: the card continues where it stopped.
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

## References

1. EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA). *Scientific Opinion on Dietary reference
   values for water.* EFSA Journal, 2010; 8(3):1459. [doi:10.2903/j.efsa.2010.1459](https://doi.org/10.2903/j.efsa.2010.1459)

## License

Copyright © 2026 The hydration-card contributors. Released under the
[GNU General Public License v3.0 or later](LICENSE).
