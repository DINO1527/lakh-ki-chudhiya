import { readLimitedBody, RequestBodyTooLarge } from "@/features/payments/server/request-body";
import { cookies } from "next/headers";
import {
  getPayHereConfig,
  hostedPaymentFields,
  hostedPaymentHtml,
  paymentCallbackClient,
  paymentStartError,
} from "@/features/payments/server/payhere";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSameOriginMutation } from "@/features/cart/server/request-validation";

const jsonError = paymentStartError;
import {
  GUEST_ORDER_ACCESS_COOKIE,
  hashGuestOrderAccessToken,
} from "@/features/orders/server/guest-access";
import { checkMutationAttempt } from "@/features/customers/server/auth-guard";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginMutation(request)) return jsonError("Request origin is not allowed.", 403);
  const config = getPayHereConfig();
  if (!config || new URL(request.url).origin !== config.siteOrigin)
    return jsonError("Card payments are unavailable. Your saved order is unchanged.", 503);
  try {
    const guard = await checkMutationAttempt();
    if (guard)
      return jsonError(
        "Payment cannot be started. Wait and return to your order.",
        guard === "rate-limit" ? 429 : 503,
      );
    const body = await readLimitedBody(request, 256);
    if (body.length > 256) return jsonError("Invalid payment request.", 400);
    const form = new URLSearchParams(body);
    const reference = form.get("reference");
    if (form.getAll("reference").length !== 1 || !reference || !/^[A-Z0-9-]{8,32}$/.test(reference))
      return jsonError("Invalid order reference.", 400);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (error && error.name !== "AuthSessionMissingError")
      return jsonError("Sign in again before paying.", 401);
    const token = (await cookies()).get(GUEST_ORDER_ACCESS_COOKIE)?.value;
    const guestHash =
      token && /^[0-9a-f]{64}$/.test(token) ? await hashGuestOrderAccessToken(token) : null;
    const { data: saved, error: startError } = await paymentCallbackClient(config).rpc(
      "begin_card_payment",
      {
        p_reference: reference,
        p_customer_id: data.user?.id ?? null,
        p_guest_access_hash: guestHash,
        p_mode: config.mode,
        p_merchant_id: config.merchantId,
      },
    );
    if (startError || !saved || typeof saved !== "object" || Array.isArray(saved)) {
      return jsonError(
        "Payment could not be started. Return to your order and check its status before retrying. A pending payment must be verified by the store first.",
        startError?.code === "42501" ? 403 : 409,
      );
    }
    // SQL returns only the verified owner's immutable order and server-priced amount.
    const order = saved as {
      attempt_id: string;
      reference: string;
      total_minor: number;
      customer_name: string;
      customer_email: string;
      customer_phone: string;
      delivery_address: string;
      delivery_city: string;
    };
    const nonce = crypto.randomUUID().replaceAll("-", "");
    return new Response(
      hostedPaymentHtml(config, hostedPaymentFields(config, order.attempt_id, order), nonce),
      {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "private, no-store",
          "Referrer-Policy": "origin",
          "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; form-action https://sandbox.payhere.lk https://www.payhere.lk; frame-ancestors 'none'; base-uri 'none'`,
        },
      },
    );
  } catch (error) {
    if (error instanceof RequestBodyTooLarge) return jsonError("Request too large.", 413);
    return jsonError(
      "Payment result is uncertain. Return to your order and check its status before retrying.",
      503,
    );
  }
}
