import { QueueInteractionScore as Score } from '@remnote/plugin-sdk';

export const recallLimit = 10 * 60_000;
const completionWindow = 15_000;
const capacity = 32;

interface Attempt {
  order: number;
  loaded: number;
  elapsed?: number;
}

type RecordSlot = { until: number; attempt?: Attempt };

function cardId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function graded(score: unknown) {
  return score === Score.AGAIN || score === Score.HARD || score === Score.GOOD || score === Score.EASY;
}

export class RecallTimer {
  private readonly records = new Map<string, RecordSlot>();
  private current?: string;
  private order = 0;
  private lastShown = 0;
  private blockedUntil = 0;

  constructor(private readonly now: () => number) {}

  // A guard with no attempt prevents late completions from matching a quick retry.
  private guard(id: string, now: number) {
    this.records.set(id, { until: now + completionWindow });
    if (this.current === id) this.current = undefined;
  }

  private prune(now: number) {
    for (const [id, slot] of this.records) {
      if (slot.until <= now) this.records.delete(id);
    }
  }

  interrupt() {
    const now = this.now();
    this.prune(now);
    for (const [id, slot] of this.records) {
      if (slot.attempt) this.guard(id, now);
    }
    this.current = undefined;
  }

  load(id: unknown) {
    const now = this.now();
    this.prune(now);
    // An unrevealed card cannot yield a timing after navigation.
    if (this.current && this.records.get(this.current)?.attempt) this.guard(this.current, now);
    this.current = undefined;
    if (!cardId(id) || now < this.blockedUntil) return;
    if (this.records.has(id)) return this.guard(id, now);
    if (this.records.size >= capacity) {
      // Evicting just one ID could let its late grade time another attempt.
      this.records.clear();
      this.blockedUntil = now + completionWindow;
      return;
    }
    this.current = id;
    this.records.set(id, { until: now + recallLimit, attempt: { loaded: now, order: ++this.order } });
  }

  reveal(id: unknown) {
    const now = this.now();
    const active = this.current;
    if (!active) return;
    if (active !== id) {
      // A duplicate reveal for a known, recent card can arrive after the next load.
      // Missing or unknown IDs still make this attempt ambiguous.
      const previous = cardId(id) && this.records.get(id);
      if (previous && now < previous.until) return;
      return this.guard(active, now);
    }
    const slot = this.records.get(active);
    this.current = undefined;
    if (!slot?.attempt || now >= slot.until) return;
    slot.attempt.elapsed = now - slot.attempt.loaded;
    slot.until = now + completionWindow;
  }

  complete(id: unknown, score: unknown): number | undefined {
    if (!cardId(id)) {
      if (graded(score)) this.interrupt();
      return;
    }
    const now = this.now();
    const slot = this.records.get(id);
    if (!slot) return;
    this.guard(id, now);
    const attempt = slot.attempt;
    if (!graded(score) || now >= slot.until || attempt?.elapsed === undefined) return;
    if (attempt.order <= this.lastShown) return;
    this.lastShown = attempt.order;
    return attempt.elapsed;
  }
}
