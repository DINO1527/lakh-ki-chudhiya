import { describe, expect, it } from "vitest";
import { inventoryDelta } from "./inventory-adjustment";
describe("stock direction and quantity", () => {
  it("uses whole positive sets and applies direction once", () => {
    expect(inventoryDelta("add", "5")).toBe(5);
    expect(inventoryDelta("remove", "5")).toBe(-5);
    expect(inventoryDelta("add", "2147483647")).toBe(2147483647);
  });
  it.each(["0", "-2", "1.5", "1e2", "Infinity", "", "2147483648"])(
    "rejects invalid quantity %s",
    (value) => expect(inventoryDelta("add", value)).toBeNull(),
  );
  it("rejects forged modes and nontext quantities", () => {
    expect(inventoryDelta("set", "5")).toBeNull();
    expect(inventoryDelta("add", null)).toBeNull();
  });
});
