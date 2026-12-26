/// <reference lib="es2024.promise" />
import assert from 'node:assert/strict';
import test from 'node:test';
import { SettingEvents, type EventCallbackFn } from '@remnote/plugin-sdk';
import { createBadge } from '../src/badge';
import { durationMs, watchDuration } from '../src/duration';

test('fractional seconds round to milliseconds, clamp to limits and reject malformed input', () => {
  for (const invalid of [undefined, null, false, [], {}, '', '  ', '1s', '2,5', '0x10', '1e1', 'Infinity', NaN, Infinity]) {
    assert.equal(durationMs(invalid), 3500);
  }
  assert.equal(durationMs(' 2.7506 '), 2751);
  assert.equal(durationMs('.625'), 625);
  assert.equal(durationMs(1.125), 1125);
  for (const small of ['-2', 0, 0.499, '.5']) assert.equal(durationMs(small), 500);
  for (const large of ['30', 30.5, '100000']) assert.equal(durationMs(large), 30000);
});

test('saved duration is reactive; late reads cannot overwrite a newer edit or survive teardown', async () => {
  let listener: EventCallbackFn | undefined;
  let settingId = '';
  const reads: ((value: string) => void)[] = [];
  const setting = watchDuration({
    async registerStringSetting(field) {
      settingId = field.id;
      assert.equal(field.defaultValue, '3.5');
    },
    getSetting<T>(id: string) {
      assert.equal(id, settingId);
      const { promise, resolve } = Promise.withResolvers<T>();
      reads.push(value => resolve(value as T));
      return promise;
    },
  }, {
    addListener(event, key, callback) {
      if (event === SettingEvents.SettingChanged && key === settingId) listener = callback;
    },
    removeListener(event, key, callback) {
      if (event === SettingEvents.SettingChanged && key === settingId && listener === callback) listener = undefined;
    },
  });
  assert.equal(setting.current(), 3500);
  await Promise.resolve();
  reads[0]('8.25');
  await setting.ready;
  assert.equal(setting.current(), 8250);
  assert.ok(listener);
  listener(undefined); listener(undefined);
  reads[2]('1.75'); reads[1]('12');
  await Promise.resolve();
  assert.equal(setting.current(), 1750);
  listener(undefined); reads[3]('oops');
  await Promise.resolve();
  assert.equal(setting.current(), 3500);
  listener(undefined); setting.stop(); reads[4]('9');
  await Promise.resolve();
  assert.equal(setting.current(), 3500);
  assert.equal(listener, undefined);
});

function display() {
  let time = 0;
  const renders: (number | null)[] = [];
  const jobs: { run: () => void; delay: number | undefined; cancelled: boolean }[] = [];
  const badge = createBadge(value => renders.push(value), {
    setTimeout(handler, delay) {
      if (typeof handler !== 'function') throw Error('Expected a timer callback');
      return jobs.push({ run: () => handler(), delay, cancelled: false }) - 1;
    },
    clearTimeout(id) { if (id !== undefined) jobs[id].cancelled = true; },
  }, () => time);
  return { ...badge, renders, jobs, at(ms: number) { time = ms; } };
}

test('a shorter replacement wins over an older deadline, a late broadcast and an already queued hide', () => {
  const b = display();
  const first = { at: 100, elapsed: 4200, expires: 3600 };
  b.at(150); b.receive(first);
  assert.equal(b.jobs[0].delay, 3450);
  b.at(350); b.receive({ at: 300, elapsed: 700, expires: 925 });
  assert.equal(b.jobs[0].cancelled, true);
  assert.equal(b.jobs[1].delay, 575);
  b.jobs[0].run(); b.receive(first);
  assert.deepEqual(b.renders, [4200, 700]);
  b.at(925); b.jobs[1].run(); b.receive(first);
  assert.deepEqual(b.renders, [4200, 700, null]);
});

test('a new long badge survives the first deadline; exit, background and disposal invalidate stale jobs', () => {
  const b = display();
  b.receive({ at: 0, elapsed: 500, expires: 500 });
  b.at(400); b.receive({ at: 400, elapsed: 220, expires: 30400 });
  b.at(500); b.jobs[0].run();
  assert.deepEqual(b.renders, [500, 220]);
  b.at(700); b.receive({ at: 700, elapsed: null });
  b.receive({ at: 600, elapsed: 900, expires: 4100 });
  b.at(850); b.receive({ at: 850, elapsed: 130, expires: 4350 });
  b.at(950); b.clear(); b.jobs[2].run();
  b.receive({ at: 900, elapsed: 40, expires: 4400 });
  b.at(3000); b.receive({ at: 1000, elapsed: 300, expires: 2000 });
  assert.deepEqual(b.renders, [500, 220, null, 130, null, null]);
  b.receive({ at: 3000, elapsed: 125, expires: 6500 });
  b.cancel(); b.jobs[3].run();
  assert.equal(b.renders[b.renders.length - 1], 125);
  assert.ok(b.jobs.every(job => job.cancelled));
});
