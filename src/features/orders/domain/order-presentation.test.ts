import { describe, expect, it } from "vitest";
import { orderPresentation, orderDate, orderContactHref } from "./order-presentation";
describe("truthful order presentation", () => {
  it("does not label an unknown status as cancelled", () => {
    expect(orderPresentation("unknown")).toMatchObject({ label: "Status unavailable", step: -1 });
    expect(orderPresentation("cancelled").label).toBe("Order cancelled");
  });
  it("shows delivery completion separately from pending confirmation", () => {
    expect(orderPresentation("delivered").step).toBe(5);
    expect(orderPresentation("pending_confirmation").step).toBe(0);
  });
  it("does not invent a placed date", () =>
    expect(orderDate("invalid-date")).toBe("Date unavailable"));
  it("validates WhatsApp numbers and includes only the reference in the draft", () => {
    expect(orderContactHref("javascript:alert(1)", "LKC-FIXTURE")).toBeNull();
    expect(orderContactHref("94770000000", "LKC-FIXTURE")).toBe(
      "https://wa.me/94770000000?text=Hello%2C%20I%20need%20help%20with%20order%20LKC-FIXTURE.",
    );
  });
});
