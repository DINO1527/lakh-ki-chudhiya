const CUSTOMER_DESTINATIONS = new Set([
  "/account",
  "/cart",
  "/checkout",
  "/account/reset-password",
  "/account/profile",
  "/account/security",
]);

export function safeCustomerReturnPath(value: unknown): string {
  if (typeof value !== "string") return "/account";
  if (CUSTOMER_DESTINATIONS.has(value)) return value;
  if (/^\/account\/orders(?:\/[A-Z0-9-]+)?$/.test(value)) return value;
  return "/account";
}
