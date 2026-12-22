import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRateLimiter } from "./rateLimit";

describe("createRateLimiter", () => {
  beforeEach(() => void vi.useFakeTimers({ now: new Date("2026-12-22T09:00:00Z") }));
  afterEach(() => void vi.useRealTimers());

  it("allows up to the limit, then gives the seconds left in the window", () => {
    const check = createRateLimiter({ windowMs: 60_000, max: 2 });
    expect([check("a"), check("a")]).toEqual([0, 0]);
    vi.advanceTimersByTime(15_500);
    expect(check("a")).toBe(45);
    expect(check("b")).toBe(0);
  });

  it("starts again when the window ends", () => {
    const check = createRateLimiter({ windowMs: 60_000, max: 1 });
    check("a");
    vi.advanceTimersByTime(59_999);
    expect(check("a")).toBe(1);
    vi.advanceTimersByTime(1);
    expect(check("a")).toBe(0);
  });

  it("still limits an address after a flood of others", () => {
    const check = createRateLimiter({ windowMs: 60_000, max: 1 });
    check("a");
    for (let i = 0; i < 6_000; i += 1) check(`flood-${i}`);
    expect(check("a")).toBe(60);
  });
});
