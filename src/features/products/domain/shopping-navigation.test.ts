import { describe, expect, it } from "vitest";
import { productDetailsHref, shoppingReturnHref } from "./shopping-navigation";

describe("shopping return navigation", () => {
  it("preserves catalogue filters and pagination", () => {
    const destination = "/shop?collection=bridal&size=2-6&page=3";
    expect(shoppingReturnHref(destination)).toBe(destination);
    expect(productDetailsHref("ruby", destination)).toBe(
      `/products/ruby?from=${encodeURIComponent(destination)}`,
    );
    expect(shoppingReturnHref("/cart")).toBe("/cart");
  });
  it("uses a safe catalogue fallback for external and unrelated destinations", () => {
    for (const value of [
      undefined,
      "https://evil.example/shop",
      "//evil.example/shop",
      "/admin",
      "/checkout",
      "/shop\\evil",
      "/shop\n",
    ]) {
      expect(shoppingReturnHref(value)).toBe("/shop");
    }
  });
});
