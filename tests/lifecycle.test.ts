import assert from 'node:assert/strict';
import test from 'node:test';
import { QueueEvent, QueueInteractionScore, type EventCallbackFn } from '@remnote/plugin-sdk';
import { createLifecycle } from '../src/lifecycle';
import type { Feedback } from '../src/session';

const page = () => Object.assign(new EventTarget(), { hidden: false });
function fixture() {
  const listeners = new Map<string, EventCallbackFn>();
  const toasts: string[] = [];
  const messages: Feedback[] = [];
  const plugin: Parameters<ReturnType<typeof createLifecycle>['activate']>[0] = {
    app: {
      async registerWidget() {},
      async unregisterWidget() {},
      async toast(text) { toasts.push(text); },
    },
    settings: {
      async registerStringSetting() {},
      async getSetting<T>() { return '6' as T; },
    },
    event: {
      addListener(event, _key, fn) { listeners.set(event, fn); },
      removeListener(event, _key, fn) { if (listeners.get(event) === fn) listeners.delete(event); },
    },
    messaging: { async broadcast(message) { messages.push(message); } },
  };
  function review(cardId: string) {
    listeners.get(QueueEvent.QueueEnter)?.({});
    listeners.get(QueueEvent.QueueLoadCard)?.({ cardId });
    listeners.get(QueueEvent.RevealAnswer)?.({ cardId });
    listeners.get(QueueEvent.QueueCompleteCard)?.({ cardId, score: QueueInteractionScore.GOOD });
  }
  return { plugin, listeners, messages, toasts, review };
}

async function reject() { throw Error('simulated host failure'); }

test('a failed widget registration removes listeners and does not emit later grades', async () => {
  const timer = createLifecycle(page());
  const q = fixture();
  q.plugin.app.registerWidget = reject;
  await timer.activate(q.plugin);
  q.review('A');
  assert.equal(q.listeners.size, 0);
  assert.equal(q.messages.length, 0);
  assert.equal(q.toasts.length, 1);
  q.plugin.app.registerWidget = async () => {};
  await timer.activate(q.plugin);
  q.review('B');
  assert.equal(q.messages.length, 1);
  await timer.deactivate(q.plugin);
  assert.equal(q.listeners.size, 0);
});

test('a failed setting registration uses the default and rejected delivery or teardown is safe', async () => {
  const timer = createLifecycle(page());
  const q = fixture();
  q.plugin.settings.registerStringSetting = reject;
  q.plugin.app.unregisterWidget = reject;
  await timer.activate(q.plugin);
  assert.match(q.toasts[0], /3\.5/);
  const broadcast = q.plugin.messaging.broadcast;
  q.plugin.messaging.broadcast = reject;
  q.review('A');
  q.plugin.messaging.broadcast = broadcast;
  q.review('B');
  const grade = q.messages.find(m => m.elapsed !== null);
  assert.ok(grade && grade.elapsed !== null);
  assert.equal(grade.expires - grade.at, 3500);
  await timer.deactivate(q.plugin);
  assert.equal(q.listeners.size, 0);
});

test('late registration failure or deactivation cannot tear down the replacement session', async () => {
  const timer = createLifecycle(page());
  const a = fixture();
  const b = fixture();
  const pending = Promise.withResolvers<void>();
  a.plugin.app.registerWidget = () => pending.promise;
  const first = timer.activate(a.plugin);
  await timer.activate(b.plugin);
  pending.reject(Error('stale activation'));
  await first;
  await timer.deactivate(a.plugin);
  a.review('A'); b.review('B');
  assert.equal(a.listeners.size, 0);
  assert.equal(a.toasts.length, 0);
  assert.equal(a.messages.length, 0);
  assert.equal(b.messages.length, 1);
  await timer.deactivate(b.plugin);
});
