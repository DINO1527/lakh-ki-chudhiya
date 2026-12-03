export type CheckoutPaymentMethod = "cod" | "card";
export type PaymentSettingsState = { status: "idle" | "success" | "error"; message: string };

export function paymentMethodLabel(method: string): string {
  return method === "cod"
    ? "Cash on delivery"
    : method === "card"
      ? "Card payment"
      : "Legacy payment arrangement";
}

export function canStartCardPayment(status: string, paymentStatus: string): boolean {
  return (
    ["confirmed", "processing", "packed"].includes(status) &&
    ["unpaid", "failed"].includes(paymentStatus)
  );
}

export function minorToPaymentAmount(minor: number): string {
  if (!Number.isSafeInteger(minor) || minor < 1) throw new Error("Invalid payment amount");
  return `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;
}

export function parsePaymentAmount(amount: string): number | null {
  if (!/^(0|[1-9][0-9]{0,10})\.[0-9]{2}$/.test(amount)) return null;
  const [whole, fraction] = amount.split(".");
  const minor = Number(whole) * 100 + Number(fraction);
  return Number.isSafeInteger(minor) && minor > 0 ? minor : null;
}
