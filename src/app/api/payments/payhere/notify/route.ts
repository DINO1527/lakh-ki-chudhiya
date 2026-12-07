import { readLimitedBody, RequestBodyTooLarge } from "@/features/payments/server/request-body";
import {
  getPayHereConfig,
  paymentCallbackClient,
  verifyPayHereNotification,
} from "@/features/payments/server/payhere";
import { jsonError } from "@/features/cart/server/request-validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  // No cookie/session or Origin trust: only the provider signature authorizes this endpoint.
  const config = getPayHereConfig();
  if (!config) return jsonError("Payment verification is unavailable.", 503);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded")
    return jsonError("Invalid notification.", 415);
  try {
    const text = await readLimitedBody(request, 16_384);
    if (new TextEncoder().encode(text).length > 16_384)
      return jsonError("Notification too large.", 413);
    const notification = verifyPayHereNotification(new URLSearchParams(text), config);
    if (!notification) return jsonError("Invalid notification.", 400);
    const { error } = await paymentCallbackClient(config).rpc("apply_card_payment_notification", {
      p_attempt_id: notification.attemptId,
      p_payment_id: notification.paymentId,
      p_amount_minor: notification.amountMinor,
      p_currency: "LKR",
      p_status_code: notification.statusCode,
      p_mode: config.mode,
      p_merchant_id: config.merchantId,
    });
    if (error)
      return jsonError("Notification could not be recorded.", error.code === "22023" ? 400 : 503);
    return new Response("OK", { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof RequestBodyTooLarge) return jsonError("Request too large.", 413);
    return jsonError("Notification could not be recorded.", 503);
  }
}
