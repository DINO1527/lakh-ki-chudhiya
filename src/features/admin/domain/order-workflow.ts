export const adminOrderStatuses = [
  "pending_confirmation",
  "confirmed",
  "processing",
  "packed",
  "dispatched",
  "delivered",
  "delivery_failed",
  "cancelled",
] as const;

const orderProgression = [
  "pending_confirmation",
  "confirmed",
  "processing",
  "packed",
  "dispatched",
  "delivered",
] as const;

export function adminOrderResultHref(
  form: FormData,
  key: "error" | "saved",
  value: string,
): string {
  const query = new URLSearchParams({ [key]: value });
  const search = form.get("return_q");
  const page = form.get("return_page");
  const status = form.get("return_status");
  if (typeof search === "string") {
    const safe = search
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, "")
      .slice(0, 32);
    if (safe) query.set("q", safe);
  }
  if (typeof page === "string" && /^[0-9]{1,5}$/.test(page) && Number(page) > 1)
    query.set("page", String(Number(page)));
  if (adminOrderStatuses.some((allowed) => allowed === status)) query.set("status", String(status));
  return `/admin/orders?${query}`;
}
export function orderActions(status: string, canCancel: boolean) {
  const currentIndex = orderProgression.indexOf(status as (typeof orderProgression)[number]);
  const progression = currentIndex < 0 ? [] : orderProgression.slice(currentIndex + 1);
  const cancellable =
    canCancel && ["pending_confirmation", "confirmed", "processing", "packed"].includes(status);
  return cancellable ? [...progression, "cancelled"] : [...progression];
}

export function selectOrderAction(
  status: string,
  selected: string,
  action: string,
  checked: boolean,
  canCancel: boolean,
): string {
  const actions = orderActions(status, canCancel);
  if (!actions.includes(action)) return selected;
  if (checked) return action;
  if (action === "cancelled") return selected === action ? (actions[0] ?? "") : selected;

  const progression = actions.filter((value) => value !== "cancelled");
  const changedIndex = progression.indexOf(action);
  const selectedIndex = progression.indexOf(selected);
  return selectedIndex >= changedIndex ? (progression[changedIndex - 1] ?? "") : selected;
}
export const orderActionLabels: Readonly<Record<string, string>> = {
  confirmed: "Confirm order",
  processing: "Start preparing",
  packed: "Mark packed",
  dispatched: "Dispatch",
  delivered: "Mark delivered",
  cancelled: "Cancel order",
};
export function orderActionHint(target: string, currentStatus?: string) {
  if (target === "confirmed") return "Reserves the ordered sets and reduces available stock.";
  if (target === "delivered" && currentStatus && currentStatus !== "dispatched") {
    return "Completes every remaining step, deducts stock at dispatch, then marks delivered. Choose only after customer receipt; payment stays separate.";
  }
  if (
    currentStatus === "pending_confirmation" &&
    ["processing", "packed", "dispatched"].includes(target)
  ) {
    const nextStep =
      target === "processing"
        ? "starts preparation"
        : target === "packed"
          ? "prepares and packs"
          : "prepares, packs and dispatches";
    return `Confirms and reserves stock, then ${nextStep}. Each step is saved in order. Delivery confirmation stays separate.`;
  }
  if (target === "dispatched")
    return "Completes preparation and packing, then deducts reserved sets from on-hand stock. Payment stays separate.";
  if (target === "delivered")
    return "Confirm the customer received this order. Payment stays separate.";
  if (target === "cancelled")
    return "Releases reserved sets. A recorded payment must be refunded first.";
  return "Records this preparation step in order history.";
}
