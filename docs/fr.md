# RTL Longueuil

Prochains départs d'autobus à vos arrêts du RTL (Réseau de transport de Longueuil, Québec, Canada).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le magasin d'intégrations externes.
2. Cherchez **RTL Longueuil** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

- **Codes d'arrêt** : jusqu'à 5 codes séparés par des virgules (par exemple `31001, 31002`). Le code est imprimé sur le poteau de l'arrêt.
- **Délai d'alerte** : le déclencheur `departure_soon` part quand un autobus quitte l'arrêt dans ce nombre de minutes (10 par défaut).

Enregistrez, puis utilisez **Vérifier l'horaire** pour voir que chaque arrêt est trouvé. Chaque arrêt apparaît ensuite dans l'onglet de découverte comme un appareil.

## Utilisation

Chaque arrêt est un appareil en lecture seule avec quatre valeurs : minutes avant le prochain autobus, heure du prochain départ, ligne suivante et liste des départs à venir. Elles sont rafraîchies chaque minute.

**Important** : les départs sont les **heures prévues** de l'horaire officiel du RTL (données ouvertes GTFS), pas des positions en direct. Les retards et annulations ne sont pas pris en compte. L'horaire est téléchargé la première fois, conservé dans les données de l'intégration, et une version plus récente est cherchée toutes les 12 heures.

## Scènes et tableaux de bord

- **Déclencheur « Autobus bientôt à l'arrêt »** (`departure_soon`) : part une fois par autobus dans le délai d'alerte. Filtres : arrêt et ligne. Variables : ligne, nom de l'arrêt, destination, minutes restantes, heure de départ.
- **Action « Obtenir les prochains départs »** (`get_next_departures`) : lit le prochain autobus d'un arrêt et renvoie `found`, `line`, `destination`, `minutes`, `time` et `summary` aux actions suivantes de la scène.
- **Widget « Prochains départs »** : les prochains autobus d'un arrêt avec les minutes restantes, et un bouton d'actualisation. Choisissez l'arrêt dans les réglages du widget.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-rtl-longueuil/issues).
