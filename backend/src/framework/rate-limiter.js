/**
 * Limits how many *unsuccessful* attempts a key (e.g. client address + account) may make in a
 * fixed window. Every attempt is counted when it STARTS, so a burst of parallel requests cannot
 * all slip through while the first ones are still being checked; a success resets the key, and
 * an attempt that failed for another reason than the limited one (e.g. a malformed body) is
 * handed back with `release`. In-memory: fine for a single process (see README, limitations).
 */
export class FailureLimiter {
  #entries = new Map(); // key -> { count, resetAt }

  constructor({ max, windowMs }, now = Date.now) {
    this.max = max;
    this.windowMs = windowMs;
    this.now = now;
  }

  /**
   * Register an attempt.
   * @returns {number} 0 when it may proceed, otherwise the seconds to wait (attempt not counted).
   */
  attempt(key) {
    const now = this.now();
    let entry = this.#entries.get(key);
    if (!entry || entry.resetAt <= now) {
      this.#sweep(now);
      entry = { count: 0, resetAt: now + this.windowMs };
      this.#entries.set(key, entry);
    }
    if (entry.count >= this.max) return Math.ceil((entry.resetAt - now) / 1000);
    entry.count += 1;
    return 0;
  }

  /** Forget the key (successful login). */
  reset(key) {
    this.#entries.delete(key);
  }

  /** Give one attempt back (the request failed for a reason that should not count). */
  release(key) {
    const entry = this.#entries.get(key);
    if (entry && entry.count > 0) entry.count -= 1;
  }

  /** Drop expired keys so the map cannot grow without bound. */
  #sweep(now) {
    if (this.#entries.size < 1000) return;
    for (const [key, entry] of this.#entries) if (entry.resetAt <= now) this.#entries.delete(key);
  }
}
