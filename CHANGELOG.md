# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-19

### Added

- First version of the RTL Longueuil integration, created from the Gladys JavaScript template.
- One read-only device per bus stop (up to 5, by the public stop code): minutes to the next bus, next departure, next line, upcoming departures. Departures are the scheduled times of the official RTL GTFS schedule, not live positions.
- Scene trigger `departure_soon`, scene action `get_next_departures`, dashboard widget `next_departures` and a "Check the schedule" button in the configuration.
- Descriptions and texts in English, French, German and Spanish; cover image.

### Removed

- The demo devices, weather provider and demo scene entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-rtl-longueuil/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-rtl-longueuil/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-rtl-longueuil/releases/tag/v1.1.0
