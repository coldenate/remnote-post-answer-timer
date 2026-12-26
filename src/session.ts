import { QueueEvent, type RNPlugin } from '@remnote/plugin-sdk';
import { defaultMs } from './duration';
import { RecallTimer } from './timer';

export type Feedback = { at: number; elapsed: number; expires: number } | { at: number; elapsed: null };

// Frame-local performance.now() values have different origins.
export const clock = () => performance.timeOrigin + performance.now();

export function subscribe(
  events: Pick<RNPlugin['event'], 'addListener' | 'removeListener'>,
  page: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>,
  send: (result: Feedback) => void,
  now = clock,
  getDuration = () => defaultMs,
) {
  const timer = new RecallTimer(now);
  let inQueue = false;
  let expires = 0;
  function reset() {
    timer.interrupt();
    const at = now();
    if (expires > at) send({ at, elapsed: null });
    expires = 0;
  }
  function exit() {
    inQueue = false;
    reset();
  }
  const listeners = {
    [QueueEvent.QueueEnter]: () => {
      reset();
      inQueue = true;
    },
    [QueueEvent.QueueExit]: exit,
    [QueueEvent.QueueLoadCard]: (event?: { cardId?: unknown }) => {
      if (inQueue && !page.hidden) timer.load(event?.cardId);
    },
    [QueueEvent.RevealAnswer]: (event?: { cardId?: unknown }) => {
      if (inQueue && !page.hidden) timer.reveal(event?.cardId);
    },
    [QueueEvent.QueueCompleteCard]: (event?: { cardId?: unknown; score?: unknown }) => {
      if (!inQueue || page.hidden) return;
      const elapsed = timer.complete(event?.cardId, event?.score);
      if (elapsed === undefined) return;
      const at = now();
      expires = at + getDuration();
      send({ at, elapsed, expires });
    },
  };
  for (const name of Object.values(QueueEvent)) events.addListener(name, undefined, listeners[name]);
  page.addEventListener('visibilitychange', reset);
  return () => {
    exit();
    page.removeEventListener('visibilitychange', reset);
    for (const name of Object.values(QueueEvent)) events.removeListener(name, undefined, listeners[name]);
  };
}
