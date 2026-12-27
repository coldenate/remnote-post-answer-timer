import { clock, type Feedback } from './session';
import { maxMs, minMs } from './duration';
import { recallLimit } from './timer';

// The SDK accepts any payload. Validate before changing ordering or timers.
function valid(message: unknown, now: number): message is Feedback {
  if (!message || typeof message !== 'object') return false;
  const { at, elapsed, expires } = message as { at?: unknown; elapsed?: unknown; expires?: unknown };
  // Allow sub-millisecond rounding differences across the two frame clocks.
  if (typeof at !== 'number' || !Number.isFinite(at) || at < 0 || at > now + 1) return false;
  if (elapsed === null) return true;
  return typeof elapsed === 'number' && elapsed >= 0 && elapsed < recallLimit &&
    typeof expires === 'number' && expires - at >= minMs && expires - at <= maxMs;
}

export function createBadge(
  render: (elapsed: number | null) => void,
  timers: Pick<Window, 'setTimeout' | 'clearTimeout'> = window,
  now = clock,
) {
  let latest = 0;
  let cleared = false;
  let timeout: number | undefined;
  function cancel() {
    if (timeout !== undefined) timers.clearTimeout(timeout);
    timeout = undefined;
  }
  function clear() {
    cancel();
    latest = Math.max(latest, now());
    cleared = true;
    render(null);
  }
  function receive(message: unknown) {
    const current = now();
    if (!valid(message, current)) return;
    // A newer result can expire sooner if the user shortened the duration.
    if (message.at < latest || (cleared && message.at === latest)) return;
    latest = message.at;
    cancel();
    if (message.elapsed === null || message.expires <= current) {
      cleared = true;
      render(null);
      return;
    }
    cleared = false;
    render(message.elapsed);
    const handle = timers.setTimeout(() => {
      if (timeout !== handle) return;
      timeout = undefined;
      cleared = true;
      render(null);
    }, message.expires - now());
    timeout = handle;
  }
  return { receive, clear, cancel };
}
