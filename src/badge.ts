import { clock, type Feedback } from './session';

export function createBadge(
  render: (elapsed: number | null) => void,
  timers: Pick<Window, 'setTimeout' | 'clearTimeout'> = window,
  now = clock,
) {
  let latest = 0;
  let timeout: number | undefined;
  function cancel() {
    if (timeout !== undefined) timers.clearTimeout(timeout);
    timeout = undefined;
  }
  function clear() {
    cancel();
    latest = now();
    render(null);
  }
  function receive(message: Feedback) {
    // A newer result can expire sooner if the user shortened the duration.
    if (message.at < latest) return;
    latest = message.at;
    cancel();
    if (message.elapsed === null || message.expires <= now()) {
      render(null);
      return;
    }
    render(message.elapsed);
    const handle = timers.setTimeout(() => {
      if (timeout !== handle) return;
      timeout = undefined;
      render(null);
    }, message.expires - now());
    timeout = handle;
  }
  return { receive, clear, cancel };
}
