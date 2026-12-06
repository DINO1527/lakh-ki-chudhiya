import { normalizeCartItems, type CartItem } from "./cart";

type SyncState = "saving" | "saved" | "error";
export function createCartSyncQueue({
  initialItems,
  save,
  onState,
  onSaved,
}: {
  initialItems: readonly CartItem[];
  save: (items: readonly CartItem[], signal: AbortSignal) => Promise<void>;
  onState: (state: SyncState) => void;
  onSaved: () => void;
}) {
  const keyFor = (items: readonly CartItem[]) => JSON.stringify(normalizeCartItems(items));
  let acknowledged: string | null = keyFor(initialItems);
  let latest = normalizeCartItems(initialItems);
  let active = false;
  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const controller = new AbortController();

  async function run() {
    if (disposed || active) return;
    const snapshot = latest;
    const key = keyFor(snapshot);
    if (key === acknowledged) {
      onState("saved");
      onSaved();
      return;
    }
    active = true;
    onState("saving");
    try {
      await save(snapshot, controller.signal);
      if (disposed) return;
      acknowledged = key;
      if (keyFor(latest) === key) {
        onState("saved");
        onSaved();
      }
    } catch {
      // A failed response can follow a committed write. Re-send the next desired
      // snapshot even if it matches the previously acknowledged server state.
      acknowledged = null;
      if (!disposed && keyFor(latest) === key) onState("error");
    } finally {
      active = false;
      // Only send the latest desired snapshot after the previous request settles.
      if (!disposed && keyFor(latest) !== key) timer = setTimeout(() => void run(), 0);
    }
  }
  return {
    schedule(items: readonly CartItem[]) {
      if (disposed) return;
      latest = normalizeCartItems(items);
      clearTimeout(timer);
      if (active || keyFor(latest) !== acknowledged) onState("saving");
      timer = setTimeout(() => void run(), 250);
    },
    dispose() {
      disposed = true;
      clearTimeout(timer);
      controller.abort();
    },
  };
}
