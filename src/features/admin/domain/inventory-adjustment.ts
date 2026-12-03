export type InventoryAdjustmentState = Readonly<{
  status: "idle" | "success" | "error";
  message: string;
}>;

export function inventoryDelta(direction: unknown, quantity: unknown): number | null {
  if ((direction !== "add" && direction !== "remove") || typeof quantity !== "string") return null;
  if (!/^[0-9]{1,10}$/.test(quantity)) return null;
  const amount = Number(quantity);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 2_147_483_647) return null;
  return direction === "remove" ? -amount : amount;
}
