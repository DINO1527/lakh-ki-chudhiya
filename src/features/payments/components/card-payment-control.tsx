import { RefreshPaymentStatus } from "./refresh-payment-status";
import { canStartCardPayment } from "../domain/payment";
import { getPayHereConfig } from "../server/payhere";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function CardPaymentControl({
  reference,
  status,
  paymentStatus,
}: Readonly<{ reference: string; status: string; paymentStatus: string }>) {
  if (paymentStatus === "paid" || paymentStatus === "refunded") return null;
  const eligible = canStartCardPayment(status, paymentStatus);
  let available = false;
  if (getPayHereConfig()) {
    try {
      const client = await createSupabaseServerClient();
      const { data, error } = await client
        .from("store_settings")
        .select("card_enabled")
        .eq("singleton", true)
        .maybeSingle();
      available = !error && data?.card_enabled === true;
    } catch {
      /* A settings outage must not offer a payment launch. */
    }
  }
  return (
    <div className="order-card-payment">
      <p>
        {paymentStatus === "pending"
          ? "Payment is awaiting verification. Do not pay again. If you closed payment or were charged without an update, contact the store with your order reference."
          : status === "pending_confirmation"
            ? "The store will confirm your order and reserve your pieces before card payment opens."
            : !available
              ? "Card payment is temporarily unavailable. Your order remains saved."
              : paymentStatus === "failed"
                ? "The payment did not complete. Check your bank before trying again."
                : eligible
                  ? "Your order is ready for secure card payment."
                  : "Card payment is not available at this order stage."}
      </p>
      {eligible && available && (
        <form method="post" action="/api/payments/payhere/start">
          <input type="hidden" name="reference" value={reference} />
          <button type="submit" className="button button--primary">
            Continue to card payment
          </button>
        </form>
      )}
      <RefreshPaymentStatus />
      <p className="field-hint">
        Returning from the payment page does not confirm a payment. This page shows the saved,
        verified status.
      </p>
    </div>
  );
}
