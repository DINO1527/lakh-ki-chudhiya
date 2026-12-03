import { describe, expect, it, vi } from "vitest";
import { completeMediaCleanup } from "./media-cleanup";

describe("private media cleanup", () => {
  it("removes all related files in one operation and acknowledges the durable entries", async () => {
    const remove = vi.fn().mockResolvedValue(true),
      acknowledge = vi.fn().mockResolvedValue(true);
    expect(await completeMediaCleanup(["a", "b", "a"], { remove, acknowledge })).toBe(true);
    expect(remove).toHaveBeenCalledExactlyOnceWith(["a", "b"]);
    expect(acknowledge).toHaveBeenCalledExactlyOnceWith(["a", "b"]);
  });
  it("retries transient failures within the same action", async () => {
    const remove = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true),
      acknowledge = vi.fn().mockResolvedValue(true);
    expect(await completeMediaCleanup(["a"], { remove, acknowledge })).toBe(true);
    expect(remove).toHaveBeenCalledTimes(2);
    expect(acknowledge).toHaveBeenCalledTimes(1);
  });
  it("keeps cleanup entries after persistent storage failure", async () => {
    const remove = vi.fn().mockRejectedValue(new Error("network")),
      acknowledge = vi.fn();
    expect(await completeMediaCleanup(["a"], { remove, acknowledge })).toBe(false);
    expect(remove).toHaveBeenCalledTimes(3);
    expect(acknowledge).not.toHaveBeenCalled();
  });
  it("retries acknowledgement without losing the queued file path", async () => {
    const remove = vi.fn().mockResolvedValue(true),
      acknowledge = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    expect(await completeMediaCleanup(["a"], { remove, acknowledge })).toBe(true);
    expect(acknowledge).toHaveBeenCalledTimes(2);
  });
});
