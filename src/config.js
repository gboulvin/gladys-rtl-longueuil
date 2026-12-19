// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// the manifest. This module provides the defaults and normalizes the received
// object, so the rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// The most stops one installation follows: each one is a device polled every
// minute, and the schedule read stays small.
export const MAX_STOPS = 5;

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  stop_codes: '',
  alert_minutes: 10,
};

/**
 * Turn the free text typed by the user ("31001, 31002") into stop codes: the
 * public codes printed on the signs, without duplicates, at most MAX_STOPS.
 * @param {unknown} text
 * @returns {string[]}
 */
export function parseStopCodes(text) {
  const codes = String(text ?? '')
    .split(/[\s,;]+/)
    .filter((code) => /^[A-Za-z0-9_-]{1,20}$/.test(code));
  return [...new Set(codes)].slice(0, MAX_STOPS);
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const alert = Number(raw.alert_minutes ?? DEFAULT_CONFIG.alert_minutes);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    stop_codes: String(raw.stop_codes ?? DEFAULT_CONFIG.stop_codes),
    alert_minutes: Number.isFinite(alert) ? Math.min(60, Math.max(1, alert)) : 10,
    // Derived: the parsed list, which the rest of the code reads.
    stops: parseStopCodes(raw.stop_codes),
  };
}
