import { declareIndexPlugin, WidgetLocation } from '@remnote/plugin-sdk';
import { watchDuration } from '../duration';
import { subscribe } from '../session';

let stop: (() => void) | undefined;
const location = WidgetLocation.QueueBelowTopBar;

declareIndexPlugin(
  async (plugin) => {
    stop?.();
    const duration = watchDuration(plugin.settings, plugin.event);
    const unsubscribe = subscribe(plugin.event, document, (message) => {
      void plugin.messaging.broadcast(message);
    }, undefined, duration.current);
    stop = () => {
      duration.stop();
      unsubscribe();
    };
    await Promise.all([
      duration.ready,
      plugin.app.registerWidget('result', location, { dimensions: { height: 28, width: '100%' } }),
    ]);
  },
  async (plugin) => {
    stop?.();
    stop = undefined;
    await plugin.app.unregisterWidget('result', location);
  },
);
