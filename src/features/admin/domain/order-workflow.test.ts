import { describe, expect, it } from "vitest";
import {
  orderActions,
  orderActionHint,
  adminOrderResultHref,
  selectOrderAction,
} from "./order-workflow";
describe("admin fulfilment actions", () => {
  it("retains safe list filters after mutations and ignores redirect injection", () => {
    const form = new FormData();
    form.set("return_q", "lkc-012");
    form.set("return_page", "2");
    form.set("return_status", "confirmed");
    expect(adminOrderResultHref(form, "saved", "1")).toBe(
      "/admin/orders?saved=1&q=LKC-012&page=2&status=confirmed",
    );
    form.set("return_page", "https://example.invalid");
    form.set("return_status", "https://example.invalid");
    expect(adminOrderResultHref(form, "error", "stale")).toBe(
      "/admin/orders?error=stale&q=LKC-012",
    );
  });
  it("offers every later fulfilment step from the current status", () => {
    expect(orderActions("pending_confirmation", true)).toEqual([
      "confirmed",
      "processing",
      "packed",
      "dispatched",
      "delivered",
      "cancelled",
    ]);
    expect(orderActions("confirmed", true)).toEqual([
      "processing",
      "packed",
      "dispatched",
      "delivered",
      "cancelled",
    ]);
    expect(orderActions("processing", false)).toEqual(["packed", "dispatched", "delivered"]);
  });

  it("auto-selects preceding stages through delivery and trims later stages on uncheck", () => {
    expect(selectOrderAction("pending_confirmation", "confirmed", "dispatched", true, true)).toBe(
      "dispatched",
    );
    expect(selectOrderAction("pending_confirmation", "confirmed", "delivered", true, true)).toBe(
      "delivered",
    );
    expect(selectOrderAction("pending_confirmation", "dispatched", "packed", false, true)).toBe(
      "processing",
    );
    expect(selectOrderAction("pending_confirmation", "delivered", "dispatched", false, true)).toBe(
      "packed",
    );
    expect(selectOrderAction("pending_confirmation", "dispatched", "cancelled", true, true)).toBe(
      "cancelled",
    );
    expect(selectOrderAction("pending_confirmation", "cancelled", "cancelled", false, true)).toBe(
      "confirmed",
    );
  });
  it("keeps delivery confirmation explicit and never cancels shipped stock", () => {
    expect(orderActions("dispatched", true)).toEqual(["delivered"]);
    expect(orderActions("confirmed", false)).not.toContain("cancelled");
    for (const status of ["delivered", "delivery_failed", "cancelled", "unknown"])
      expect(orderActions(status, true)).toEqual([]);
    expect(orderActionHint("dispatched", "confirmed")).toContain("Payment stays separate");
    expect(orderActionHint("delivered", "pending_confirmation")).toContain("customer receipt");
  });
});
