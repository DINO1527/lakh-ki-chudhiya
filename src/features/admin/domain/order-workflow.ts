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
  const actions: Record<string, readonly string[]> = {
    pending_confirmation: ["confirmed"],
    confirmed: ["dispatched", "processing", "packed"],
    processing: ["dispatched", "packed"],
    packed: ["dispatched"],
    dispatched: ["delivered"],
  };
  const available = actions[status] ?? [];
  return canCancel && ["pending_confirmation", "confirmed", "processing", "packed"].includes(status)
    ? [...available, "cancelled"]
    : [...available];
}
export const orderActionLabels: Readonly<Record<string, string>> = {
  confirmed: "Confirm order",
  processing: "Start preparing",
  packed: "Mark packed",
  dispatched: "Dispatch",
  delivered: "Mark delivered",
  cancelled: "Cancel order",
};
export function orderActionHint(target: string) {
  if (target === "confirmed") return "Reserves the ordered sets and reduces available stock.";
  if (target === "dispatched")
    return "Completes preparation and packing, then deducts reserved sets from on-hand stock. Payment stays separate.";
  if (target === "delivered")
    return "Confirm the customer received this order. Payment stays separate.";
  if (target === "cancelled")
    return "Releases reserved sets. A recorded payment must be refunded first.";
  return "Records this preparation step in order history.";
}
