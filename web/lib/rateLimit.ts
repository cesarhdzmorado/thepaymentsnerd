/** Fixed-window, in-memory rate limiting, as /api/subscribe does it. */

const PRUNE_AT = 5_000;

/**
 * Returns a check that counts one request for `key` and gives the seconds to
 * wait, or 0 when the request is within the limit. State lives in one server
 * instance and resets on a cold start: enough to stop a burst, not a quota.
 */
export function createRateLimiter({ windowMs, max }: { windowMs: number; max: number }): (key: string) => number {
  const windows = new Map<string, { count: number; resetAt: number }>();

  return (key) => {
    const now = Date.now();
    const entry = windows.get(key);
    if (!entry || now >= entry.resetAt) {
      // Keep a flood of addresses from growing the map for the life of the server.
      if (windows.size >= PRUNE_AT) for (const [other, { resetAt }] of windows) if (now >= resetAt) windows.delete(other);
      windows.set(key, { count: 1, resetAt: now + windowMs });
      return 0;
    }
    entry.count += 1;
    return entry.count > max ? Math.ceil((entry.resetAt - now) / 1000) : 0;
  };
}
