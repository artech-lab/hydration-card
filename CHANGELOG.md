# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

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

[Unreleased]: https://github.com/artech-lab/hydration-card/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/artech-lab/hydration-card/releases/tag/v1.0.0
