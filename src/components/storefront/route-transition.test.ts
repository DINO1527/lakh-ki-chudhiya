import { describe, it, expect } from "vitest";
import { canAnimateRoute } from "./route-transition";
const current = "https://lacora.example/shop?sort=newest";
describe("storefront route curtains", () => {
  it("animates an internal page change", () =>
    expect(canAnimateRoute("/collections", current)).toBe(true));
  it.each(["#products", "?sort=price", "/shop#products", "/shop?collection=bridal"])(
    "preserves same-page navigation: %s",
    (href) => expect(canAnimateRoute(href, current)).toBe(false),
  );
  it.each([
    "https://other.example/shop",
    "mailto:hello@example.test",
    "javascript:void(0)",
    "https://[bad",
  ])("preserves external or unsupported destinations: %s", (href) =>
    expect(canAnimateRoute(href, current)).toBe(false),
  );
  it("preserves new tabs and downloadable links, including an empty download attribute", () => {
    expect(canAnimateRoute("/guide.pdf", current, { download: true })).toBe(false);
    expect(canAnimateRoute("/collections", current, { target: "_blank" })).toBe(false);
    expect(canAnimateRoute("/collections", current, { optOut: true })).toBe(false);
  });
});
