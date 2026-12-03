import { describe, expect, it, vi } from "vitest";
import { createPublishedMediaUrlCache } from "./published-media-url-cache";

describe("published media URL reuse", () => {
  it("reuses URLs across page visits, preserves order and signs only new paths", async () => {
    const urls = createPublishedMediaUrlCache();
    const sign = vi.fn(async (paths: string[]) => paths.map((path) => "signed:" + path));
    expect(await urls("uat", ["a", "b"], sign, 0)).toEqual(["signed:a", "signed:b"]);
    expect(await urls("uat", ["b", "a", "c", "a"], sign, 100)).toEqual([
      "signed:b",
      "signed:a",
      "signed:c",
      "signed:a",
    ]);
    expect(sign.mock.calls.map(([paths]) => paths)).toEqual([["a", "b"], ["c"]]);
  });
  it("expires reuse well before the one-hour token and separates projects", async () => {
    const urls = createPublishedMediaUrlCache();
    const sign = vi.fn(async () => ["signed"]);
    await urls("uat", ["a"], sign, 0);
    await urls("uat", ["a"], sign, 299_999);
    expect(sign).toHaveBeenCalledTimes(1);
    await urls("uat", ["a"], sign, 300_000);
    await urls("live", ["a"], sign, 300_001);
    expect(sign).toHaveBeenCalledTimes(3);
  });
  it("never includes an old path unless the current published query supplies it", async () => {
    const urls = createPublishedMediaUrlCache();
    const sign = vi.fn(async (paths: string[]) => paths.map((path) => "signed:" + path));
    await urls("uat", ["archived", "current"], sign, 0);
    expect(await urls("uat", ["current"], sign, 10)).toEqual(["signed:current"]);
    expect(await urls("uat", [], sign, 10)).toEqual([]);
  });
  it("fails closed on signing failures and retries without storing partial results", async () => {
    const urls = createPublishedMediaUrlCache();
    const sign = vi
      .fn()
      .mockResolvedValueOnce(["signed:a", null])
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(["signed:a", "signed:b"]);
    for (let attempt = 0; attempt < 3; attempt++) {
      expect(await urls("uat", ["a", "b"], sign, 0)).toBeNull();
    }
    expect(await urls("uat", ["a", "b"], sign, 0)).toEqual(["signed:a", "signed:b"]);
    expect(sign).toHaveBeenCalledTimes(4);
  });
  it("bounds isolate memory without dropping results for a large request", async () => {
    const urls = createPublishedMediaUrlCache();
    const sign = vi.fn(async (paths: string[]) => paths.map((path) => "signed:" + path));
    const paths = Array.from({ length: 300 }, (_, index) => String(index));
    expect(await urls("uat", paths, sign, 0)).toHaveLength(300);
    await urls("uat", ["0"], sign, 1);
    expect(sign.mock.calls[1]).toEqual([["0"]]);
  });
});
