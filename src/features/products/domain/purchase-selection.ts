import { CART_QUANTITY_LIMIT } from "@/features/cart/domain/cart";
import type { ProductVariant } from "./product-variant";

export type PurchaseVariant = ProductVariant & { purchaseLimit: number };

export function remainingPurchaseQuantity(variant: PurchaseVariant, inBag: number): number {
  if (!variant.isAvailable || !Number.isSafeInteger(inBag) || inBag < 0) return 0;
  return Math.max(0, Math.min(CART_QUANTITY_LIMIT, variant.purchaseLimit) - inBag);
}

export function parsePurchaseVariants(value: unknown): PurchaseVariant[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const variants: PurchaseVariant[] = [];
  for (const row of value) {
    if (
      typeof row !== "object" ||
      row === null ||
      typeof row.id !== "string" ||
      (row.sizeCode !== null && typeof row.sizeCode !== "string") ||
      (row.innerDiameterMm !== null && typeof row.innerDiameterMm !== "number") ||
      !Number.isSafeInteger(row.priceMinor) ||
      row.priceMinor <= 0 ||
      !Number.isSafeInteger(row.purchaseLimit) ||
      row.purchaseLimit < 0 ||
      row.purchaseLimit > CART_QUANTITY_LIMIT
    )
      return null;
    variants.push({ ...row, isAvailable: row.purchaseLimit > 0 });
  }
  return variants;
}
