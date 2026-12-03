export const ACCOUNT_SECTIONS = [
  { key: "overview", href: "/account", label: "Overview" },
  { key: "orders", href: "/account/orders", label: "Orders" },
  { key: "profile", href: "/account/profile", label: "Profile" },
  { key: "security", href: "/account/security", label: "Security" },
] as const;
export type AccountSection = (typeof ACCOUNT_SECTIONS)[number]["key"];
export type AccountDetails = {
  full_name: string;
  phone: string;
  delivery_address: string;
  delivery_city: string;
  delivery_postal_code: string;
};
export type AccountFieldErrors = Partial<
  Record<keyof AccountDetails | "current_password" | "new_password" | "confirm_password", string>
>;
export type AccountFormState = {
  status: "idle" | "error" | "saved";
  message: string;
  errors?: AccountFieldErrors;
};
export const EMPTY_ACCOUNT_STATE: AccountFormState = { status: "idle", message: "" };

export function validateAccountDetails(values: AccountDetails): AccountFieldErrors {
  const errors: AccountFieldErrors = {};
  if (!values.full_name.trim() || values.full_name.length > 120)
    errors.full_name = "Enter your name using 120 characters or fewer.";
  const phone = values.phone.trim();
  const digits = phone.replace(/\D/g, "").length;
  if (phone && (phone.length > 40 || digits < 7 || digits > 15 || !/^\+?[0-9(). -]+$/.test(phone)))
    errors.phone = "Use 7–15 digits, with an optional +, spaces, brackets or hyphens.";
  if (values.delivery_address.length > 300)
    errors.delivery_address = "Use 300 characters or fewer.";
  if (values.delivery_city.length > 100) errors.delivery_city = "Use 100 characters or fewer.";
  if (values.delivery_postal_code.length > 24)
    errors.delivery_postal_code = "Use 24 characters or fewer.";
  if (values.delivery_address.trim() && !values.delivery_city.trim())
    errors.delivery_city = "Add the city or town for this address.";
  if (values.delivery_city.trim() && !values.delivery_address.trim())
    errors.delivery_address = "Add the street address for this city or town.";
  if (values.delivery_postal_code.trim() && !values.delivery_address.trim())
    errors.delivery_address = "Add an address and city, or clear the postal code.";
  return errors;
}

export const ORDER_FILTERS = ["all", "active", "delivered", "closed"] as const;
export type OrderFilter = (typeof ORDER_FILTERS)[number];
export function orderFilter(value: unknown): OrderFilter {
  return ORDER_FILTERS.includes(value as OrderFilter) ? (value as OrderFilter) : "all";
}
export function orderPage(value: unknown): number {
  return typeof value === "string" && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1;
}
export function orderHistoryHref(filter: OrderFilter, page = 1): string {
  const query = new URLSearchParams();
  if (filter !== "all") query.set("filter", filter);
  if (page > 1) query.set("page", String(page));
  return `/account/orders${query.size ? `?${query}` : ""}`;
}
export function friendlyStatus(value: string): string {
  const labels: Record<string, string> = {
    pending_confirmation: "Awaiting confirmation",
    processing: "Being prepared",
    dispatched: "On the way",
    delivery_failed: "Delivery needs attention",
    pending_manual: "Awaiting payment confirmation",
  };
  return (
    labels[value] ?? value.replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase())
  );
}

export function accountOrderReturn(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/account/orders")) return "/account/orders";
  try {
    const url = new URL(value, "https://account.invalid");
    if (url.origin !== "https://account.invalid" || url.pathname !== "/account/orders")
      return "/account/orders";
    return orderHistoryHref(
      orderFilter(url.searchParams.get("filter")),
      orderPage(url.searchParams.get("page")),
    );
  } catch {
    return "/account/orders";
  }
}
