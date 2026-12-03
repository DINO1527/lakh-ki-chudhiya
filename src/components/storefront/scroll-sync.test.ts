import { describe, it, expect } from "vitest";
import { needsScrollResync } from "./scroll-sync";
describe("native and smooth scroll synchronization", () => {
  it.each([
    [300, 300],
    [301, 300.5],
    [304, 300],
  ])("ignores frame rounding at %s/%s", (actual, animated) =>
    expect(needsScrollResync(actual, animated)).toBe(false),
  );
  it.each([
    [7000, 4000],
    [200, 6500],
    [0, 1000],
  ])("accepts a native jump at %s/%s", (actual, animated) =>
    expect(needsScrollResync(actual, animated)).toBe(true),
  );
  it("rejects invalid offsets", () => {
    expect(needsScrollResync(NaN, 100)).toBe(false);
    expect(needsScrollResync(100, Infinity)).toBe(false);
  });
});
