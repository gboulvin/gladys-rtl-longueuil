// Texts shown by the code (action messages, widget content), in the four
// languages of the integration.

export function departureText(departure) {
  return `${departure.line} → ${departure.destination || '?'}`;
}

export const MESSAGES = {
  noStop: {
    en: 'No stop configured: enter a stop code in the configuration.',
    fr: "Aucun arrêt configuré : saisissez un code d'arrêt dans la configuration.",
    de: 'Keine Haltestelle konfiguriert: Geben Sie in der Konfiguration einen Haltestellencode ein.',
    es: 'Ninguna parada configurada: introduzca un código de parada en la configuración.',
  },
  noDeparture: {
    en: 'No upcoming departure.',
    fr: 'Aucun départ à venir.',
    de: 'Keine kommende Abfahrt.',
    es: 'Ninguna salida próxima.',
  },
  unknownStop: {
    en: 'Unknown stop code',
    fr: "Code d'arrêt inconnu",
    de: 'Unbekannter Haltestellencode',
    es: 'Código de parada desconocido',
  },
  minutesShort: { en: 'min', fr: 'min', de: 'Min', es: 'min' },
  refreshed: {
    en: 'Schedule refreshed.',
    fr: 'Horaires actualisés.',
    de: 'Fahrplan aktualisiert.',
    es: 'Horarios actualizados.',
  },
};

/** "12 min" in the four languages. */
export function minutesText(minutes) {
  return Object.fromEntries(
    Object.entries(MESSAGES.minutesShort).map(([lang, unit]) => [lang, `${minutes} ${unit}`]),
  );
}

/** Build a four-language message from a function of the language. */
export function perLanguage(build) {
  return Object.fromEntries(['en', 'fr', 'de', 'es'].map((lang) => [lang, build(lang)]));
}
