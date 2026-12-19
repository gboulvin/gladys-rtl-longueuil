# RTL Longueuil

Next bus departures at your stops of the RTL (Réseau de transport de Longueuil, Québec, Canada).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **RTL Longueuil** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

- **Stop codes**: up to 5 codes, separated by commas (for example `31001, 31002`). The code is printed on the stop sign.
- **Alert delay**: the `departure_soon` trigger fires when a bus leaves within this many minutes (10 by default).

Save, then use **Check the schedule** to see that every stop is found. Each stop then appears in the discovery tab as a device.

## Usage

Each stop is a read-only device with four values: minutes to the next bus, next departure time, next line and the list of upcoming departures. They are refreshed every minute.

**Important**: the departures are the **scheduled times** of the official RTL schedule (GTFS open data), not live positions. Delays and cancellations are not reflected. The schedule is downloaded the first time, kept in the integration data, and checked for a newer version every 12 hours.

## Scenes and dashboards

- **Trigger "Bus leaving soon"** (`departure_soon`): fires once per bus within the alert delay. Filters: stop and line. Variables: line, stop name, destination, minutes left, departure time.
- **Action "Get the next departures"** (`get_next_departures`): reads the next bus of a stop and returns `found`, `line`, `destination`, `minutes`, `time` and `summary` to the following actions of the scene.
- **Widget "Next departures"**: the upcoming buses of a stop with the minutes left, and a refresh button. Pick the stop in the widget settings.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-rtl-longueuil/issues).
