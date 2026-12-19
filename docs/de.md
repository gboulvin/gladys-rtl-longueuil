# RTL Longueuil

Nächste Busabfahrten an Ihren Haltestellen des RTL (Réseau de transport de Longueuil, Québec, Kanada).

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **RTL Longueuil** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container startet: Die Integration erscheint in der Liste.

## Konfiguration

- **Haltestellencodes**: bis zu 5 Codes, durch Kommas getrennt (zum Beispiel `31001, 31002`). Der Code steht auf dem Haltestellenschild.
- **Warnzeit**: Der Auslöser `departure_soon` wird ausgelöst, wenn ein Bus innerhalb dieser Minutenzahl abfährt (standardmäßig 10).

Speichern Sie und prüfen Sie mit **Fahrplan prüfen**, ob jede Haltestelle gefunden wird. Jede Haltestelle erscheint danach im Reiter Erkennung als Gerät.

## Verwendung

Jede Haltestelle ist ein schreibgeschütztes Gerät mit vier Werten: Minuten bis zum nächsten Bus, nächste Abfahrtszeit, nächste Linie und Liste der kommenden Abfahrten. Sie werden jede Minute aktualisiert.

**Wichtig**: Die Abfahrten sind die **planmäßigen Zeiten** des offiziellen RTL-Fahrplans (offene GTFS-Daten), keine Live-Positionen. Verspätungen und Ausfälle werden nicht berücksichtigt. Der Fahrplan wird beim ersten Mal heruntergeladen, in den Daten der Integration gespeichert und alle 12 Stunden auf eine neuere Version geprüft.

## Szenen und Dashboards

- **Auslöser „Bus fährt bald ab"** (`departure_soon`): wird einmal pro Bus innerhalb der Warnzeit ausgelöst. Filter: Haltestelle und Linie. Variablen: Linie, Haltestellenname, Ziel, verbleibende Minuten, Abfahrtszeit.
- **Aktion „Nächste Abfahrten abrufen"** (`get_next_departures`): liest den nächsten Bus einer Haltestelle und gibt `found`, `line`, `destination`, `minutes`, `time` und `summary` an die folgenden Aktionen der Szene weiter.
- **Widget „Nächste Abfahrten"**: die kommenden Busse einer Haltestelle mit verbleibenden Minuten und eine Schaltfläche zum Aktualisieren. Wählen Sie die Haltestelle in den Widget-Einstellungen.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder öffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-rtl-longueuil/issues).
