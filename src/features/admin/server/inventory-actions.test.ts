import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ staff: vi.fn(), rpc: vi.fn(), revalidate: vi.fn() }));
vi.mock("./access", () => ({ requireStaff: mocks.staff }));
vi.mock("./action-logger", () => ({ logAdminActionFailure: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { adjustInventory } from "./inventory-actions";
const initial = { status: "idle" as const, message: "" };
function form() {
  const data = new FormData();
  data.set("variant_id", "11111111-1111-4111-8111-111111111111");
  data.set("idempotency_key", "22222222-2222-4222-8222-222222222222");
  data.set("direction", "remove");
  data.set("quantity", "2");
  data.set("reason", " Damaged sets ");
  return data;
}
describe("staff stock adjustment boundary", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.staff.mockResolvedValue({ supabase: { rpc: mocks.rpc } });
    mocks.rpc.mockResolvedValue({ error: null });
  });
  it("authorizes and sends an idempotent signed delta, never client stock counts", async () => {
    expect(await adjustInventory(initial, form())).toMatchObject({ status: "success" });
    expect(mocks.staff).toHaveBeenCalledOnce();
    expect(mocks.rpc).toHaveBeenCalledWith("adjust_inventory_once", {
      p_variant_id: "11111111-1111-4111-8111-111111111111",
      p_quantity_delta: -2,
      p_reason: "Damaged sets",
      p_idempotency_key: "22222222-2222-4222-8222-222222222222",
    });
    expect(mocks.revalidate).toHaveBeenCalledWith("/shop");
  });
  it("blocks invalid quantities, missing retry keys and whitespace reasons", async () => {
    for (const [name, value] of [
      ["quantity", "0"],
      ["quantity", "1.5"],
      ["idempotency_key", ""],
      ["reason", "   "],
    ]) {
      const data = form();
      data.set(name, value);
      expect(await adjustInventory(initial, data)).toHaveProperty("status", "error");
    }
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("returns safe failure feedback without claiming a successful save", async () => {
    mocks.rpc.mockResolvedValue({ error: { code: "23514", message: "private detail" } });
    const result = await adjustInventory(initial, form());
    expect(result.status).toBe("error");
    expect(result.message).not.toContain("private detail");
    expect(mocks.revalidate).not.toHaveBeenCalled();
    mocks.rpc.mockRejectedValue(new Error("network"));
    expect(await adjustInventory(initial, form())).toMatchObject({
      status: "error",
      message: expect.stringContaining("Check stock history"),
    });
  });
  it("does not proceed when staff authorization fails", async () => {
    mocks.staff.mockRejectedValue(new Error("denied"));
    await expect(adjustInventory(initial, form())).rejects.toThrow("denied");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
