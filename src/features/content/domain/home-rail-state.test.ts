import { describe, it, expect } from "vitest";
import { normalizeLoopOffset, railViewIndex, railViewOffset } from "./home-rail-state";
describe("looping homepage rails", () => {
  it.each([-2100, -1, 0, 999, 1000, 1999, 2000, 4001])(
    "wraps %s into the interactive middle copy without changing its visual phase",
    (offset) => {
      const value = normalizeLoopOffset(offset, 1000);
      expect(value).toBeGreaterThanOrEqual(1000);
      expect(value).toBeLessThan(2000);
      expect((((value - offset) % 1000) + 1000) % 1000).toBe(0);
    },
  );
  it.each([2, 3, 4, 5, 12])("maps exactly three navigation dots for %s items", (count) => {
    for (const view of [0, 1, 2])
      expect(railViewIndex(railViewOffset(view, 1200, count), 1200, count)).toBe(view);
  });
  it("handles a collapsed rail and clamps invalid dot positions", () => {
    expect(normalizeLoopOffset(50, 0)).toBe(0);
    expect(railViewIndex(30, 0, 0)).toBe(0);
    expect(railViewOffset(-1, 1000, 5)).toBe(1000);
    expect(railViewOffset(9, 1000, 5)).toBe(1800);
  });
});
