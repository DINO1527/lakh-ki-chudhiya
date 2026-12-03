import { describe, expect, it } from "vitest";
import {
  canStartCardPayment,
  minorToPaymentAmount,
  parsePaymentAmount,
  paymentMethodLabel,
} from "./payment";

describe("payment rules", () => {
  it("keeps exact cents without float formatting", () => {
    for (const minor of [1, 99, 100, 10001, 2147483647])
      expect(parsePaymentAmount(minorToPaymentAmount(minor))).toBe(minor);
  });
  it("rejects ambiguous, negative, zero and unsafe amounts", () => {
    for (const amount of [
      "1",
      "1.0",
      "01.00",
      "-1.00",
      "0.00",
      "1e3",
      "1,000.00",
      "100000000000.00",
    ])
      expect(parsePaymentAmount(amount)).toBeNull();
    for (const amount of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])
      expect(() => minorToPaymentAmount(amount)).toThrow();
  });
  it("allows card payment only after confirmation and before dispatch", () => {
    expect(canStartCardPayment("confirmed", "unpaid")).toBe(true);
    expect(canStartCardPayment("packed", "failed")).toBe(true);
    for (const status of ["pending_confirmation", "dispatched", "delivered", "cancelled"])
      expect(canStartCardPayment(status, "unpaid")).toBe(false);
    for (const status of ["pending", "paid", "refunded"])
      expect(canStartCardPayment("confirmed", status)).toBe(false);
  });
  it("preserves historical methods without offering them for new checkout", () => {
    expect(paymentMethodLabel("card")).toBe("Card payment");
    expect(paymentMethodLabel("manual")).toBe("Legacy payment arrangement");
  });
});
