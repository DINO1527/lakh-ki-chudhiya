import { describe, expect, it } from "vitest";
import { orderActions, orderActionHint, adminOrderResultHref } from "./order-workflow";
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
  it("requires stock confirmation before dispatch shortcuts", () => {
    expect(orderActions("pending_confirmation", true)).toEqual(["confirmed", "cancelled"]);
    expect(orderActions("confirmed", true)).toContain("dispatched");
    expect(orderActions("processing", false)).toEqual(["dispatched", "packed"]);
  });
  it("requires a separate delivery confirmation and never cancels shipped stock", () => {
    expect(orderActions("dispatched", true)).toEqual(["delivered"]);
    expect(orderActions("confirmed", false)).not.toContain("cancelled");
    for (const status of ["delivered", "delivery_failed", "cancelled", "unknown"])
      expect(orderActions(status, true)).toEqual([]);
    expect(orderActionHint("dispatched")).toContain("Payment stays separate");
  });
});
