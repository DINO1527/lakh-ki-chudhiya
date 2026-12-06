import { describe, expect, it } from "vitest";
import { parsePurchaseVariants, remainingPurchaseQuantity } from "./purchase-selection";
const variant = {
  id: "size-a",
  sizeCode: "2-4",
  innerDiameterMm: null,
  priceMinor: 125000,
  isAvailable: true,
  purchaseLimit: 3,
};
describe("purchase allowance", () => {
  it("subtracts existing bag quantities and never offers negative capacity", () => {
    expect(remainingPurchaseQuantity(variant, 1)).toBe(2);
    expect(remainingPurchaseQuantity(variant, 3)).toBe(0);
    expect(remainingPurchaseQuantity(variant, 4)).toBe(0);
    expect(remainingPurchaseQuantity({ ...variant, isAvailable: false }, 0)).toBe(0);
  });
  it("respects the cart cap even with a higher stock allowance", () => {
    expect(remainingPurchaseQuantity({ ...variant, purchaseLimit: 150 }, 98)).toBe(1);
  });
  it("fails closed on malformed availability responses", () => {
    for (const purchaseLimit of [-1, 100, 1.5, NaN, undefined])
      expect(parsePurchaseVariants([{ ...variant, purchaseLimit }])).toBeNull();
    expect(parsePurchaseVariants([{ ...variant, priceMinor: -1 }])).toBeNull();
    expect(parsePurchaseVariants({})).toBeNull();
    expect(parsePurchaseVariants(Array(101).fill(variant))).toBeNull();
  });
  it("derives availability from allowance rather than a stale boolean", () => {
    expect(parsePurchaseVariants([{ ...variant, purchaseLimit: 0 }])?.[0].isAvailable).toBe(false);
    expect(parsePurchaseVariants([{ ...variant, isAvailable: false }])?.[0].isAvailable).toBe(true);
  });
});
