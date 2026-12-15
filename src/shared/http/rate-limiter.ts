// A limit read from the environment: a whole number of at least 1, otherwise the default (never 0 or NaN,
// which would block every request or none).
export function positiveIntegerSetting(raw: string | undefined, fallback: number): number {
  if (raw === undefined || !/^\d+$/.test(raw.trim())) return fallback;
  const value = Number(raw.trim());
  return value >= 1 ? value : fallback;
}

// Tasks running at once per key (one Node.js instance, like RateLimiter): a slot is freed when the task ends.
export class ConcurrencyLimiter {
  private readonly running = new Map<string, number>();

  constructor(private readonly limit: number) {}

  async run<T>(key: string, task: () => Promise<T>): Promise<{ ran: true; value: T } | { ran: false }> {
    const current = this.running.get(key) ?? 0;
    if (current >= this.limit) return { ran: false };
    this.running.set(key, current + 1);
    try {
      return { ran: true, value: await task() };
    } finally {
      const left = (this.running.get(key) ?? 1) - 1;
      if (left > 0) this.running.set(key, left);
      else this.running.delete(key);
    }
  }
}

// Fixed-window limiter kept in memory, per key (client IP): enough for one Node.js instance (V1).
// Several instances would need a shared store behind the same interface.
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  // Records the attempt when it is allowed.
  allow(key: string): boolean {
    const now = this.now();
    const recent = (this.hits.get(key) ?? []).filter((at) => now - at < this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 10_000) this.prune(now);
    return true;
  }

  private prune(now: number): void {
    for (const [key, times] of this.hits) if (times.every((at) => now - at >= this.windowMs)) this.hits.delete(key);
  }
}
