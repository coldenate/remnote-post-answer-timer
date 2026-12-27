import { type RNPlugin, WidgetLocation } from '@remnote/plugin-sdk';
import { watchDuration } from './duration';
import { subscribe } from './session';

type Host = {
  app: Pick<RNPlugin['app'], 'registerWidget' | 'unregisterWidget' | 'toast'>;
  settings: Parameters<typeof watchDuration>[0];
  event: Parameters<typeof subscribe>[0];
  messaging: Pick<RNPlugin['messaging'], 'broadcast'>;
};

const location = WidgetLocation.QueueBelowTopBar;

export function createLifecycle(page: Parameters<typeof subscribe>[1]) {
  let active: { plugin: Host; stop(): void } | undefined;
  async function activate(plugin: Host) {
    active?.stop();
    const duration = watchDuration(plugin.settings, plugin.event);
    const unsubscribe = subscribe(plugin.event, page, (message) => {
      // An unavailable widget can miss a result. Retrying could show it on another card.
      void plugin.messaging.broadcast(message).catch(() => {});
    }, undefined, duration.current);
    const session = { plugin, stop() { duration.stop(); unsubscribe(); } };
    active = session;

    const preferenceReady = duration.ready.then(() => true, () => false);
    try {
      await plugin.app.registerWidget('result', location, { dimensions: { height: 28, width: '100%' } });
    } catch {
      if (active !== session) return;
      session.stop();
      active = undefined;
      await plugin.app.toast('Could not start Post-Answer Timer. Try enabling it again.').catch(() => {});
      return;
    }
    if (!await preferenceReady && active === session) {
      await plugin.app.toast('Post-Answer Timer could not load its setting. Using the default 3.5 seconds.').catch(() => {});
    }
  }
  async function deactivate(plugin: Host) {
    if (active?.plugin !== plugin) return;
    active.stop();
    active = undefined;
    // Local listeners must be gone even if the host has already removed the widget.
    await plugin.app.unregisterWidget('result', location).catch(() => {});
  }
  return { activate, deactivate };
}
