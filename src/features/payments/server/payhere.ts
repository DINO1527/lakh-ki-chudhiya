import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { minorToPaymentAmount, parsePaymentAmount } from "../domain/payment";

export type PayHereConfig = {
  merchantId: string;
  secret: string;
  mode: "sandbox" | "live";
  siteOrigin: string;
  callbackKey: string;
  supabaseUrl: string;
};

// This deployment gate cannot be changed by a shopper or an admin checkbox.
export function getPayHereConfig(): PayHereConfig | null {
  const {
    PAYHERE_MERCHANT_ID: merchantId,
    PAYHERE_MERCHANT_SECRET: secret,
    PAYHERE_MODE: mode,
    PAYHERE_VERIFIED: verified,
    SUPABASE_PAYMENT_CALLBACK_KEY: callbackKey,
  } = process.env;
  // Static public-variable accesses let Next inline the deployment's build configuration.
  // Provider secrets stay runtime-only and must never be NEXT_PUBLIC variables.
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (
    !merchantId ||
    !/^[0-9]{5,12}$/.test(merchantId) ||
    !secret ||
    secret.startsWith("replace-") ||
    (mode !== "sandbox" && mode !== "live") ||
    verified !== "true" ||
    !callbackKey ||
    callbackKey.startsWith("replace-") ||
    !site ||
    !supabaseUrl
  )
    return null;
  try {
    const origin = new URL(site);
    if (
      origin.protocol !== "https:" ||
      origin.origin !== site ||
      new URL(supabaseUrl).protocol !== "https:"
    )
      return null;
    // UAT credentials and live credentials must never be interchanged.
    if (
      !["uat", "live"].includes(process.env.APP_ENV ?? "") ||
      (process.env.APP_ENV === "live") !== (mode === "live")
    )
      return null;
    return { merchantId, secret, mode, siteOrigin: origin.origin, callbackKey, supabaseUrl };
  } catch {
    return null;
  }
}

export function paymentCallbackClient(config: PayHereConfig) {
  // Used only for the two narrow payment RPCs, never for browser/session reads.
  return createClient<Database>(config.supabaseUrl, config.callbackKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function md5(value: string): string {
  return createHash("md5").update(value, "utf8").digest("hex").toUpperCase();
}

export function checkoutHash(
  merchantId: string,
  attemptId: string,
  amount: string,
  secret: string,
): string {
  return md5(merchantId + attemptId + amount + "LKR" + md5(secret));
}

export function verifyPayHereNotification(form: URLSearchParams, config: PayHereConfig) {
  const fields = [
    "merchant_id",
    "order_id",
    "payment_id",
    "payhere_amount",
    "payhere_currency",
    "status_code",
    "md5sig",
  ];
  if (fields.some((name) => form.getAll(name).length !== 1 || (form.get(name)?.length ?? 0) > 100))
    return null;
  const merchant = form.get("merchant_id")!;
  const attempt = form.get("order_id")!;
  const paymentId = form.get("payment_id")!;
  const amount = form.get("payhere_amount")!;
  const currency = form.get("payhere_currency")!;
  const status = form.get("status_code")!;
  const signature = form.get("md5sig")!;
  const minor = parsePaymentAmount(amount);
  if (
    merchant !== config.merchantId ||
    currency !== "LKR" ||
    minor === null ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(attempt) ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(paymentId) ||
    !["2", "0", "-1", "-2", "-3"].includes(status) ||
    !/^[a-f0-9]{32}$/i.test(signature)
  )
    return null;
  const expected = md5(merchant + attempt + amount + currency + status + md5(config.secret));
  if (!timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(signature, "hex"))) return null;
  return { attemptId: attempt, paymentId, amountMinor: minor, statusCode: Number(status) };
}

export function hostedPaymentFields(
  config: PayHereConfig,
  attemptId: string,
  order: {
    reference: string;
    total_minor: number;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    delivery_address: string;
    delivery_city: string;
  },
) {
  const amount = minorToPaymentAmount(order.total_minor);
  const names = order.customer_name.trim().split(/\s+/);
  const destination = `${config.siteOrigin}/order/${encodeURIComponent(order.reference)}`;
  return {
    merchant_id: config.merchantId,
    return_url: destination,
    cancel_url: destination,
    notify_url: `${config.siteOrigin}/api/payments/payhere/notify`,
    first_name: names[0],
    last_name: names.slice(1).join(" ") || names[0],
    email: order.customer_email,
    phone: order.customer_phone,
    address: order.delivery_address,
    city: order.delivery_city,
    country: "Sri Lanka",
    order_id: attemptId,
    items: `Lacora order ${order.reference}`,
    currency: "LKR",
    amount,
    hash: checkoutHash(config.merchantId, attemptId, amount, config.secret),
  };
}

export function hostedPaymentHtml(
  config: PayHereConfig,
  fields: Record<string, string>,
  nonce = "",
): string {
  const escape = (value: string) =>
    value.replace(
      /[&<>"']/g,
      (character) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!,
    );
  const action =
    config.mode === "live"
      ? "https://www.payhere.lk/pay/checkout"
      : "https://sandbox.payhere.lk/pay/checkout";
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Secure card payment | Lacora</title><style nonce="${escape(nonce)}">body{margin:0;background:#fff;color:#500d1b;font:1rem/1.6 system-ui}main{max-width:34rem;margin:10vh auto;padding:1.5rem}h1{font:2.5rem/1.15 Georgia,serif}button{background:#500d1b;color:white;border:0;border-radius:.5rem;padding:1rem 1.5rem;font:inherit;cursor:pointer}button:focus-visible{outline:3px solid #b76e79;outline-offset:4px}button:disabled{opacity:.6}</style><body><main><h1>Continue to secure payment</h1><p>Your order is saved. Enter card details only on PayHere. Return to your order to check the verified payment status.</p><form method="post" action="${action}">${Object.entries(
    fields,
  )
    .map(([name, value]) => `<input type="hidden" name="${escape(name)}" value="${escape(value)}">`)
    .join(
      "",
    )}<button type="submit">Continue to PayHere${config.mode === "sandbox" ? " sandbox" : ""}</button></form><p>If you already opened payment, do not submit again. Check your order or contact support first.</p></main>${nonce ? `<script nonce="${escape(nonce)}">document.querySelector('form').addEventListener('submit',function(event){if(this.dataset.sent){event.preventDefault();return}this.dataset.sent='true';const button=this.querySelector('button');button.disabled=true;button.textContent='Opening secure payment…'});</script>` : ""}</body></html>`;
}

export function paymentStartError(message: string, status: number): Response {
  const safe = message.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!,
  );
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Payment needs attention | Lacora</title><body><main><h1>Payment needs attention</h1><p role="alert">${safe}</p><p>Use your browser’s Back button to return to your saved order. Refresh its payment status before another attempt.</p><a href="/shop">Return to shop</a></main></body></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
      },
    },
  );
}
