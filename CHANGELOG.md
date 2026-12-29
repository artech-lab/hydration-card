# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.2.3] - 2026-12-29

### Changed

- The light vibration when a button is pressed is back in the companion app: one for each press, none when Home
  Assistant answers.
- The figure needs much less work to draw: the glow is no longer calculated again at every frame of the waves and
  the bubbles.

## [2.2.2] - 2026-12-29

### Removed

- The vibration in the companion app: it was not reliable on phones. The toast, the total and the error message
  still answer every tap.

## [2.2.1] - 2026-12-29

### Fixed

- One vibration for each tap: the second one, when Home Assistant confirmed the addition or the undo, felt like
  another tap when the answer was slow. A failed tap still vibrates again to tell you.

## [2.2.0] - 2026-12-29

The card now changes the configuration of Home Assistant only when an administrator presses a button that says
what it does.

### Changed

- **Helpers are created only by a button.** When something is missing the card shows a notice that names it, with
  **Create helpers**. A tap on a water button never creates anything, and a helper you deleted is not brought
  back. **Create now** in the editor works as before.
- **The script of 1.0.0 is updated only by a button.** Opening the editor or adding water no longer rewrites it: a
  notice with **Update script** explains that all its steps are replaced, including any you added.
- **The total sensor is updated only by a button.** Picking another hydration sensor in the editor no longer
  rewrites it: a notice names the sensor that will change, next to **Update total sensor**, and comes back until
  the total adds the chosen sensor.

### Fixed

- Creating the helpers never overwrites an existing `hydration_log_water` script: the card checks for it first,
  and stops if it cannot tell.
- The number helpers, the script and the automation are found, and the script is called correctly, even when both
  their name and their entity id were changed.
- With a total sensor chosen in the configuration (`entity`) the card never creates a second total, even when that
  sensor is missing.
- A `source_entity` that is not a valid entity id is refused instead of being written in the template of the total.

## [2.1.0] - 2026-12-22

### Changed

- Taps answer at once: the total, the figure, the toast and the undo button change as soon as you tap, with
  the values the script is going to write, and follow Home Assistant as soon as it answers (a failed tap is
  taken back). Undo is ready right after an addition, without waiting for Home Assistant.
- Without a connection to Home Assistant (for example right after the phone wakes up) a tap waits up to
  15 seconds for the connection to come back instead of failing, and says so.
- No more tap delay or double-tap zoom on the buttons and the figure on phones.
- Adding a language is now a single copied block of `HYC_I18N`: the words that recognise the hydration sensor
  of the phone app moved into the dictionary (`find_source`, `find_daily`) and are read from every language.
  The READMEs explain how to contribute a translation.

### Fixed

- The buttons that add water (and the tap on the figure) no longer ignore a tap made while the previous one is
  still being added: taps are queued and sent one at a time, in order, so a quick double tap adds twice and
  undo always removes the last amount tapped before it.
- A call that never gets an answer (for example a connection lost while the phone was asleep) no longer blocks
  every button until the page is reloaded: after 15 seconds the card shows "Home Assistant did not answer" and
  the buttons work again.

## [2.0.0] - 2026-12-20

### Added

- **Body layout** (`layout: body`, the new default): a human figure that fills up with water from the feet to
  the head, with a gradient, two animated waves and bubbles. `figure: man` or `figure: woman`; `color` sets
  the water color (a theme color name, `#hex` or CSS) and every shade comes from it.
- **Zones** on the figure (`show_zones`): *Active muscles* at 30% of the goal, *More energy* at 60%, *Clear
  mind* at 100%, each linked to its point on the figure and showing the time by which it is due.
- **Drinking schedule** (`wake_time`, `bed_time`, or `wake_entity` / `bed_entity` from an `input_datetime` or a
  timestamp sensor): a glass within 30 minutes of waking up, then the rest of the goal spread evenly until 2 h
  before bed. The card says whether you are ahead, on track or behind, with a message for each case and
  "N glasses to go"; `show_schedule_note` shows the rule. Details in the README (*When to drink*).
- **Streak** (`show_streak`): days in a row with the goal reached, read from the recorder statistics of the
  total of the day (once an hour, nothing stored in the browser).
- **Tap on the figure** (or on a zone) adds the main amount (`primary_preset`, the highlighted button); press
  and hold for 500 ms, or tap the total, to open the history.
- Undo is an icon button, disabled when there is nothing to undo; the figure and the total are real buttons
  with visible focus; animations stop with *reduce motion*; under 340 px the zones move below the figure.
- Every new option in the visual editor, which shows only the options of the chosen layout.

### Changed

- The default layout is the body layout: `layout: classic` keeps the glass of version 1, unchanged.
- **Default quick buttons**: sip 150 mL (`mdi:water`), glass 250 mL, bottle 500 mL, big bottle 750 mL
  (`mdi:bottle-soda-classic-outline`). Buttons already set in a configuration do not change.
- In the sections view the card needs at least 6 columns.
- The card source is now UTF-8: translations no longer need `\uXXXX` escapes. CI checks the encoding and
  rejects invisible or bidirectional control characters.

### Fixed

- **Undo** did nothing when the script had been saved with its keys in alphabetical order (as some tools,
  such as the Home Assistant MCP server, do): the script now uses three consecutive `variables` steps, so a
  step never reads a variable of the same step. A script created by an earlier version of the card is
  repaired automatically the first time an administrator uses the card or opens its editor (only its
  `sequence` is rewritten); scripts kept in YAML have to be updated by hand from
  `examples/packages/hydration.yaml`.

## [1.0.0] - 2026-11-29

First public release.

### Added

- Card for the water drunk each day: a glass that fills up with an animated wave and bubbles, the litres
  and the percentage of the daily goal, the amount still to go, a message for every stage and a row of
  glasses.
- Four configurable quick buttons (glass 250 mL, bottle 500 mL, bottle 750 mL, big bottle 1 L by default),
  undo of the last amount, haptic feedback and a "+250 mL" toast.
- Helpers created automatically the first time an administrator adds water (or with **Create now** in the
  editor): `input_number.hydration_logged_today`, `input_number.hydration_last_amount`, the template sensor
  `sensor.hydration_today` with the total of the day, `script.hydration_log_water` and the automation
  `automation.hydration_daily_reset` (midnight, and startup after a missed midnight). Existing helpers with
  the same names are reused.
- The hydration sensor of the phone (for example Health Connect through the Android companion app) is found
  automatically and added to the total; choosing another one in the editor updates the total sensor.
- Nothing is stored or calculated in the browser: sums, undo and the daily reset happen in Home Assistant.
- English and Italian, numbers in the format of the Home Assistant profile; visual editor for every option.
- YAML package `examples/packages/hydration.yaml` with the same helpers.

[Unreleased]: https://github.com/artech-lab/hydration-card/compare/v2.2.3...HEAD
[2.2.3]: https://github.com/artech-lab/hydration-card/releases/tag/v2.2.3
[2.2.2]: https://github.com/artech-lab/hydration-card/releases/tag/v2.2.2
[2.2.1]: https://github.com/artech-lab/hydration-card/releases/tag/v2.2.1
[2.2.0]: https://github.com/artech-lab/hydration-card/releases/tag/v2.2.0
[2.1.0]: https://github.com/artech-lab/hydration-card/releases/tag/v2.1.0
[2.0.0]: https://github.com/artech-lab/hydration-card/releases/tag/v2.0.0
[1.0.0]: https://github.com/artech-lab/hydration-card/releases/tag/v1.0.0
