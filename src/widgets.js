// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`), keyed like the manifest.
//
// `next_departures` lists the upcoming buses of one stop. The minutes are
// computed when the core pulls the content, so the TTL is one minute.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { findStopCode } from './devices/index.js';
import { MESSAGES, departureText } from './messages.js';

const logger = createLogger({ name: 'widgets' });

export const NEXT_DEPARTURES_WIDGET = 'next_departures';
const ACTIONS = { REFRESH: 'refresh' };

const translate = (texts, language) => texts[language] ?? texts.en;
const cut = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

// A bus leaving soon is highlighted.
function colorOf(minutes) {
  if (minutes <= 3) {
    return WIDGET_COLORS.DANGER;
  }
  return minutes <= 10 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS;
}

export const WIDGETS = {
  [NEXT_DEPARTURES_WIDGET]: {
    // `settings.stop` is the external_id of the chosen stop device; without
    // one, the first configured stop is shown.
    async get(gladys, { settings = {}, language = 'en', config, service }) {
      logger.debug(`onWidgetGet <- ${NEXT_DEPARTURES_WIDGET}`);
      const code =
        (settings.stop && findStopCode(gladys, config, { external_id: settings.stop })) ||
        config.stops[0];
      if (!code) {
        return {
          ttl_seconds: 60,
          components: [{ type: 'text', text: MESSAGES.noStop, variant: 'body' }],
        };
      }
      const [stop] = await service.departures([code]);
      const unit = translate(MESSAGES.minutesShort, language);
      const components = [
        { type: 'text', text: cut(stop.name ?? `RTL ${code}`, 40), variant: 'heading' },
      ];
      if (stop.departures.length === 0) {
        components.push({ type: 'text', text: MESSAGES.noDeparture, variant: 'body' });
      } else {
        components.push({
          type: 'status',
          items: stop.departures.map((d) => ({
            label: cut(departureText(d), 40),
            value: `${d.minutes} ${unit}`,
            icon: 'clock',
            color: colorOf(d.minutes),
          })),
        });
      }
      components.push({
        type: 'button',
        label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH },
      });
      return { ttl_seconds: 60, components };
    },

    // The refresh re-reads the schedule from the disk cache. It never fires a
    // scene event: a button must not trigger scenes by itself.
    async action(gladys, { actionKey, service }) {
      logger.info(`onWidgetAction <- ${NEXT_DEPARTURES_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        service.invalidate();
        return MESSAGES.refreshed;
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};
