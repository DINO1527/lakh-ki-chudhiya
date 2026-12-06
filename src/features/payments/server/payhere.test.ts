import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  checkoutHash,
  getPayHereConfig,
  hostedPaymentFields,
  hostedPaymentHtml,
  verifyPayHereNotification,
  type PayHereConfig,
} from "./payhere";
const config: PayHereConfig = {
  merchantId: "1234567",
  secret: "synthetic-test-secret",
  mode: "sandbox",
  siteOrigin: "https://uat.example.test",
  callbackKey: "synthetic-callback-key",
  supabaseUrl: "https://db.example.test",
};
const attempt = "11111111-1111-4111-8111-111111111111";
const md5 = (value: string) => createHash("md5").update(value).digest("hex").toUpperCase();
function notification(status = "2") {
  return new URLSearchParams({
    merchant_id: config.merchantId,
    order_id: attempt,
    payment_id: "TEST-1",
    payhere_amount: "100.01",
    payhere_currency: "LKR",
    status_code: status,
    md5sig: md5(config.merchantId + attempt + "100.01LKR" + status + md5(config.secret)),
  });
}
describe("PayHere server boundary", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("verifies each signed provider status", () => {
    for (const status of ["2", "0", "-1", "-2", "-3"])
      expect(verifyPayHereNotification(notification(status), config)).toMatchObject({
        amountMinor: 10001,
        statusCode: Number(status),
      });
  });
  it("rejects tampering and malformed signatures", () => {
    for (const [field, value] of [
      ["payhere_amount", "100.02"],
      ["payhere_currency", "USD"],
      ["merchant_id", "7654321"],
      ["status_code", "9"],
      ["md5sig", "bad"],
      ["order_id", "other-order"],
      ["payment_id", "<script>"],
    ]) {
      const form = notification();
      form.set(field, value);
      expect(verifyPayHereNotification(form, config)).toBeNull();
    }
    const repeated = notification();
    repeated.append("status_code", "-1");
    expect(verifyPayHereNotification(repeated, config)).toBeNull();
  });
  it("uses server-signed exact totals and fixed HTTPS destinations", () => {
    const fields = hostedPaymentFields(config, attempt, {
      reference: "LKC-TEST-123",
      total_minor: 10001,
      customer_name: "Test <script>alert(1)</script>",
      customer_email: "synthetic@example.test",
      customer_phone: "0771234567",
      delivery_address: "1 Fixture Lane",
      delivery_city: "Colombo",
    });
    expect(fields.amount).toBe("100.01");
    expect(fields.hash).toBe(checkoutHash(config.merchantId, attempt, "100.01", config.secret));
    expect(fields.notify_url).toBe("https://uat.example.test/api/payments/payhere/notify");
    const html = hostedPaymentHtml(config, fields);
    expect(html).not.toContain(config.secret);
    expect(html).not.toContain(config.callbackKey);
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain('action="https://sandbox.payhere.lk/pay/checkout"');
  });
  it("fails closed for missing secrets, wrong origins and environment mixing", () => {
    const env = {
      PAYHERE_MERCHANT_ID: config.merchantId,
      PAYHERE_MERCHANT_SECRET: config.secret,
      PAYHERE_MODE: "sandbox",
      PAYHERE_VERIFIED: "true",
      NEXT_PUBLIC_SITE_URL: config.siteOrigin,
      SUPABASE_PAYMENT_CALLBACK_KEY: config.callbackKey,
      NEXT_PUBLIC_SUPABASE_URL: config.supabaseUrl,
      APP_ENV: "uat",
    };
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
    expect(getPayHereConfig()).not.toBeNull();
    for (const [name, value] of [
      ["PAYHERE_VERIFIED", "false"],
      ["PAYHERE_MERCHANT_SECRET", ""],
      ["SUPABASE_PAYMENT_CALLBACK_KEY", ""],
      ["NEXT_PUBLIC_SITE_URL", "http://localhost:3000"],
      ["NEXT_PUBLIC_SITE_URL", "https://uat.example.test/other"],
      ["APP_ENV", "live"],
    ]) {
      vi.stubEnv(name, value);
      expect(getPayHereConfig()).toBeNull();
      vi.stubEnv(name, env[name as keyof typeof env]);
    }
  });
});
