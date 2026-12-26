import { SettingEvents, type RNPlugin } from '@remnote/plugin-sdk';

const id = 'badge-seconds';
export const defaultMs = 3500;

export function durationMs(value: unknown): number {
  if (typeof value === 'string') {
    const text = value.trim();
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return defaultMs;
    value = Number(text);
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) return defaultMs;
  return Math.round(Math.max(0.5, Math.min(30, value)) * 1000);
}

type Settings = Pick<RNPlugin['settings'], 'registerStringSetting' | 'getSetting'>;
type Events = Pick<RNPlugin['event'], 'addListener' | 'removeListener'>;

export function watchDuration(settings: Settings, events: Events) {
  let ms = defaultMs;
  let revision = 0;
  let stopped = false;
  async function refresh() {
    const request = ++revision;
    const value = await settings.getSetting(id);
    if (!stopped && request === revision) ms = durationMs(value);
  }
  // A text field keeps fractional seconds intact even in integer-only number controls.
  const ready = settings.registerStringSetting({
    id,
    title: 'Badge duration (seconds)',
    description: 'Show each new result for 0.5–30 seconds. Use a decimal point, e.g. 2.75. Values outside the range are limited; blank or invalid input uses 3.5. Recall is measured from card load to reveal.',
    defaultValue: String(defaultMs / 1000),
  }).then(() => {
    if (stopped) return;
    events.addListener(SettingEvents.SettingChanged, id, refresh);
    return refresh();
  });
  return {
    ready,
    current: () => ms,
    stop() {
      stopped = true;
      events.removeListener(SettingEvents.SettingChanged, id, refresh);
    },
  };
}
