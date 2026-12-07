import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCartSyncQueue } from "./cart-sync";
const id = "11111111-1111-4111-8111-111111111111";
const line = (quantity: number) => [{ variantId: id, quantity }];
describe("cart snapshot sync queue", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  function setup(initial = line(1)) {
    const save = vi
      .fn<
        (
          _: readonly { variantId: string; quantity: number }[],
          signal: AbortSignal,
        ) => Promise<void>
      >()
      .mockResolvedValue();
    const onState = vi.fn();
    const onSaved = vi.fn();
    return {
      save,
      onState,
      onSaved,
      queue: createCartSyncQueue({ initialItems: initial, save, onState, onSaved }),
    };
  }
  it("skips unchanged hydration and repeated snapshots", async () => {
    const t = setup();
    t.queue.schedule(line(1));
    await vi.advanceTimersByTimeAsync(250);
    expect(t.save).not.toHaveBeenCalled();
    t.queue.schedule(line(2));
    await vi.advanceTimersByTimeAsync(250);
    t.queue.schedule(line(2));
    await vi.advanceTimersByTimeAsync(250);
    expect(t.save).toHaveBeenCalledTimes(1);
    t.queue.dispose();
  });
  it("shows pending state before a changed snapshot's debounce finishes", () => {
    const t = setup();
    t.queue.schedule(line(2));
    expect(t.onState).toHaveBeenLastCalledWith("saving");
    expect(t.save).not.toHaveBeenCalled();
    t.queue.dispose();
  });
  it("coalesces rapid edits and never overlaps saves", async () => {
    const t = setup();
    let resolve!: () => void;
    t.save.mockImplementationOnce(
      () =>
        new Promise<void>((r) => {
          resolve = r;
        }),
    );
    t.queue.schedule(line(2));
    await vi.advanceTimersByTimeAsync(250);
    t.queue.schedule(line(3));
    t.queue.schedule(line(4));
    await vi.advanceTimersByTimeAsync(250);
    expect(t.save).toHaveBeenCalledTimes(1);
    expect(t.onSaved).not.toHaveBeenCalled();
    resolve();
    await vi.advanceTimersByTimeAsync(1);
    expect(t.save).toHaveBeenCalledTimes(2);
    expect(t.save.mock.calls[1][0]).toEqual(line(4));
    expect(t.onSaved).toHaveBeenCalledTimes(1);
    t.queue.dispose();
  });
  it("restores a reverted snapshot after an in-flight different snapshot settles", async () => {
    const t = setup();
    let resolve!: () => void;
    t.save.mockImplementationOnce(
      () =>
        new Promise<void>((r) => {
          resolve = r;
        }),
    );
    t.queue.schedule(line(2));
    await vi.advanceTimersByTimeAsync(250);
    t.queue.schedule(line(1));
    resolve();
    await vi.advanceTimersByTimeAsync(1);
    expect(t.save.mock.calls.map((c) => c[0])).toEqual([line(2), line(1)]);
    t.queue.dispose();
  });
  it("keeps a failed payload retryable and never acknowledges failure", async () => {
    const t = setup();
    t.save.mockRejectedValueOnce(new Error("offline"));
    t.queue.schedule(line(2));
    await vi.advanceTimersByTimeAsync(250);
    expect(t.onState).toHaveBeenLastCalledWith("error");
    expect(t.onSaved).not.toHaveBeenCalled();
    t.queue.schedule(line(2));
    await vi.advanceTimersByTimeAsync(250);
    expect(t.save).toHaveBeenCalledTimes(2);
    expect(t.onSaved).toHaveBeenCalledOnce();
    t.queue.dispose();
  });
  it("disposes pending work and aborts in-flight work without clearing retry state", async () => {
    const t = setup();
    let resolve!: () => void;
    t.save.mockImplementationOnce(
      () =>
        new Promise<void>((r) => {
          resolve = r;
        }),
    );
    t.queue.schedule(line(2));
    await vi.advanceTimersByTimeAsync(250);
    const signal = t.save.mock.calls[0][1];
    t.queue.dispose();
    resolve();
    await vi.advanceTimersByTimeAsync(500);
    expect(signal.aborted).toBe(true);
    expect(t.onSaved).not.toHaveBeenCalled();
  });
});
