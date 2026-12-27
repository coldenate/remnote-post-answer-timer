import assert from 'node:assert/strict';
import test from 'node:test';
import { QueueEvent as E, QueueInteractionScore as Score, type AppEvent, type EventCallbackFn } from '@remnote/plugin-sdk';
import { subscribe, type Feedback } from '../src/session';

class Page extends EventTarget {
  hidden = false;
  visibility(hidden: boolean) {
    this.hidden = hidden;
    this.dispatchEvent(new Event('visibilitychange'));
  }
}

function queue(getDuration?: () => number) {
  let time = 0;
  const page = new Page();
  const listeners = new Map<AppEvent, Set<EventCallbackFn>>();
  const log: Feedback[] = [];
  const activate = () => subscribe({
    addListener(name, key, fn) {
      assert.equal(key, undefined);
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name)!.add(fn);
    },
    removeListener(name, key, fn) {
      if (fn) listeners.get(name)?.delete(fn);
    },
  }, page, (feedback) => log.push(feedback), () => time, getDuration);
  const stop = activate();
  function emit(name: AppEvent, cardId?: unknown, score?: unknown) {
    for (const listener of listeners.get(name) ?? []) listener({ cardId, score });
  }
  emit(E.QueueEnter);
  return {
    log, emit, page, stop, activate,
    advance(ms: number) { time += ms; },
    load(id: unknown) { emit(E.QueueLoadCard, id); },
    reveal(id: unknown) { emit(E.RevealAnswer, id); },
    grade(id: unknown, score: unknown = Score.GOOD) { emit(E.QueueCompleteCard, id, score); },
  };
}

test('slow then fast: completion after the next load leaves its start intact; skip is silent', () => {
  const q = queue();
  q.load('A');
  q.advance(4200);
  q.reveal('A');
  q.advance(650);
  q.reveal('A');
  q.load('B');
  q.advance(250);
  assert.equal(q.log.length, 0);
  q.grade('A');
  assert.deepEqual(q.log, [{ at: 5100, elapsed: 4200, expires: 8600 }]);
  q.advance(450);
  q.reveal('B');
  q.advance(200);
  q.grade('B', Score.AGAIN);
  q.load('C');
  q.advance(800);
  q.reveal('C');
  q.grade('C', Score.TOO_EARLY);
  assert.deepEqual(q.log, [{ at: 5100, elapsed: 4200, expires: 8600 }, { at: 5750, elapsed: 700, expires: 9250 }]);
});

test('only the four review grades count, including zero; rejected completions consume the attempt', () => {
  for (const score of [Score.AGAIN, Score.HARD, Score.GOOD, Score.EASY]) {
    const q = queue();
    q.load('A'); q.advance(500); q.reveal('A'); q.grade('A', score); q.grade('A');
    assert.deepEqual(q.log, [{ at: 500, elapsed: 500, expires: 4000 }]);
  }
  for (const score of [Score.TOO_EARLY, Score.VIEWED_AS_LEECH, Score.RESET, Score.MANUAL_DATE,
    Score.MANUAL_EASE, undefined, null, '1', false, 99]) {
    const q = queue();
    q.load('A'); q.reveal('A'); q.emit(E.QueueCompleteCard, 'A', score); q.grade('A');
    assert.equal(q.log.length, 0);
  }
});

test('undo before commit, duplicate after a quick retry, and repeat after expiry', () => {
  const q = queue();
  q.load('A'); q.advance(400); q.reveal('A'); q.load('B');
  q.load('A'); q.advance(300); q.reveal('A'); q.grade('A'); q.grade('A');
  assert.equal(q.log.length, 0);
  q.advance(15_001);
  q.load('A'); q.advance(900); q.reveal('A'); q.grade('A');
  q.load('A'); q.advance(350); q.reveal('A'); q.grade('A'); q.grade('A');
  assert.deepEqual(q.log.map((r) => r?.elapsed), [900]);
});

test('older late completions never overwrite a newer result', () => {
  const q = queue();
  q.load('A'); q.advance(100); q.reveal('A');
  q.load('B'); q.advance(300); q.reveal('B'); q.grade('B'); q.grade('A');
  assert.deepEqual(q.log.map((r) => r?.elapsed), [300]);
});

test('checkpoint and missing IDs cannot claim a duration; no fallback to grade time', () => {
  const q = queue();
  q.load('A'); q.advance(200); q.load(undefined); q.emit(E.QueueCompleteCard);
  q.reveal('A'); q.grade('A');
  for (const id of [undefined, '', '  ', null, 42]) {
    q.load(id); q.reveal(id); q.grade(id);
  }
  q.load('B'); q.reveal(undefined); q.grade('B');
  q.load('C'); q.reveal('D'); q.grade('C');
  q.load('E'); q.reveal('E'); q.grade(undefined); q.grade('E');
  q.load('F'); q.grade('F'); q.reveal('F'); q.grade('F');
  assert.equal(q.log.length, 0);
  q.load('G'); q.advance(900); q.reveal('G'); q.load(undefined); q.emit(E.QueueCompleteCard); q.grade('G');
  assert.deepEqual(q.log.map((r) => r?.elapsed), [900]);
});

test('queue exit, entry and hidden intervals discard uncertain attempts', () => {
  const q = queue();
  q.load('A'); q.reveal('A'); q.emit(E.QueueExit); q.grade('A');
  q.load('B'); q.reveal('B'); q.grade('B');
  q.emit(E.QueueEnter); q.load('C'); q.advance(100); q.page.visibility(true);
  q.advance(4000); q.load('D'); q.page.visibility(false);
  q.reveal('C'); q.grade('C'); q.reveal('D'); q.grade('D');
  q.load('E'); q.reveal('E'); q.page.visibility(true); q.page.visibility(false); q.grade('E');
  q.load('F'); q.reveal('F'); q.emit(E.QueueEnter); q.grade('F');
  assert.equal(q.log.length, 0);
  q.load('G'); q.advance(500); q.reveal('G'); q.grade('G'); q.emit(E.QueueExit);
  assert.deepEqual(q.log.map((r) => r.elapsed), [500, null]);
});

test('deactivation detaches the old session and reactivation produces one fresh result', () => {
  const q = queue();
  q.load('A'); q.reveal('A'); q.stop(); q.grade('A');
  const stop = q.activate();
  q.emit(E.QueueEnter); q.grade('A'); q.load('B'); q.advance(310); q.reveal('B'); q.grade('B');
  assert.deepEqual(q.log, [{ at: 310, elapsed: 310, expires: 3810 }]);
  stop(); q.page.visibility(true); q.page.visibility(false); q.emit(E.QueueEnter);
  q.load('C'); q.reveal('C'); q.grade('C');
  assert.deepEqual(q.log, [{ at: 310, elapsed: 310, expires: 3810 }, { at: 310, elapsed: null }]);
});

test('rapid grades use the current display length without changing recall or reviving earlier attempts', () => {
  let duration = 7250;
  const q = queue(() => duration);
  q.load('A'); q.advance(400); q.reveal('A');
  q.load('B'); q.advance(80); q.reveal('B'); q.grade('B');
  q.load('C'); q.advance(50); q.reveal('C');
  duration = 625;
  q.advance(120); q.grade('C'); q.grade('A'); q.grade('B');
  q.load('skip'); q.load(undefined); q.emit(E.QueueCompleteCard);
  q.load('no reveal'); q.grade('no reveal');
  q.load('C'); q.reveal('C'); q.grade('C');
  assert.deepEqual(q.log, [
    { at: 480, elapsed: 80, expires: 7730 },
    { at: 650, elapsed: 50, expires: 1275 },
  ]);
});

test('exit clears a long badge, drops a deferred grade and preserves the setting on re-entry', () => {
  const q = queue(() => 12000);
  q.load('A'); q.advance(500); q.reveal('A'); q.grade('A');
  q.load('B'); q.reveal('B'); q.advance(6000);
  q.emit(E.QueueExit); q.emit(E.QueueEnter);
  q.grade('B'); q.load('A'); q.reveal('A'); q.grade('A');
  q.load('C'); q.advance(250); q.reveal('C'); q.grade('C');
  q.advance(12000); q.emit(E.QueueExit);
  assert.deepEqual(q.log, [
    { at: 500, elapsed: 500, expires: 12500 },
    { at: 6500, elapsed: null },
    { at: 6750, elapsed: 250, expires: 18750 },
  ]);
});

test('recall and completion deadlines, capacity overflow and recovery', () => {
  const q = queue();
  q.load('A'); q.advance(600_000); q.reveal('A'); q.grade('A');
  q.load('B'); q.reveal('B'); q.advance(15_000); q.grade('B');
  q.advance(15_000);
  for (let i = 0; i < 33; i++) { q.load(String(i)); q.reveal(String(i)); }
  q.grade('0'); q.grade('32'); q.load('0'); q.reveal('0'); q.grade('0');
  assert.equal(q.log.length, 0);
  q.advance(15_001); q.load('Z'); q.advance(80); q.reveal('Z'); q.grade('Z');
  assert.deepEqual(q.log.map((r) => r?.elapsed), [80]);
});

test('a delayed duplicate reveal for the previous card leaves the current attempt intact', () => {
  for (const graded of [false, true]) {
    const q = queue();
    q.load('A'); q.advance(450); q.reveal('A');
    if (graded) q.grade('A');
    q.load('B'); q.advance(100); q.reveal('A');
    if (!graded) q.grade('A');
    q.advance(150); q.reveal('B'); q.advance(50); q.grade('B');
    assert.deepEqual(q.log.map(r => r.elapsed), [450, 250]);
  }
});

test('unknown, missing or expired reveal IDs still invalidate an uncertain attempt', () => {
  for (const stale of [undefined, null, 'unknown', 'A']) {
    const q = queue();
    q.load('A'); q.advance(300); q.reveal('A'); q.grade('A');
    q.load('B'); q.advance(15_001); q.reveal(stale); q.reveal('B'); q.grade('B');
    assert.deepEqual(q.log.map(r => r.elapsed), [300]);
  }
});
