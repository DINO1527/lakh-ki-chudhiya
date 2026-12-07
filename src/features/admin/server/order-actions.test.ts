import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ staff: vi.fn(), rpc: vi.fn(), revalidate: vi.fn() }));
vi.mock("./access", () => ({ requireStaff: mocks.staff }));
vi.mock("./action-logger", () => ({ logAdminActionFailure: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
import { transitionOrderStatus } from "./order-actions";
function form() {
  const data = new FormData();
  data.set("order_id", "11111111-1111-4111-8111-111111111111");
  data.set("expected_status", "confirmed");
  data.set("next_status", "dispatched");
  data.set("reason", "Handed to courier");
  return data;
}
describe("admin order progress boundary", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.staff.mockResolvedValue({ supabase: { rpc: mocks.rpc } });
    mocks.rpc.mockResolvedValue({ error: null });
  });
  it("authorizes once and dispatches through a single transactional RPC", async () => {
    await expect(transitionOrderStatus(form())).rejects.toThrow("redirect:/admin/orders?saved=1");
    expect(mocks.staff).toHaveBeenCalledOnce();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("advance_admin_order", {
      p_order_id: "11111111-1111-4111-8111-111111111111",
      p_expected_status: "confirmed",
      p_next_status: "dispatched",
      p_reason: "Handed to courier",
    });
    for (const path of ["/admin/inventory", "/shop", "/account", "/account/orders"])
      expect(mocks.revalidate).toHaveBeenCalledWith(path);
  });
  it.each([
    ["expected_status", ""],
    ["next_status", "paid"],
    ["order_id", "bad"],
    ["reason", "   "],
  ])("rejects invalid %s without writing", async (name, value) => {
    const data = form();
    data.set(name, value);
    await expect(transitionOrderStatus(data)).rejects.toThrow("error=invalid");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it.each([
    ["40001", "stale"],
    ["PGRST202", "database_update"],
    ["23514", "transition"],
  ])("reports %s without claiming success", async (code, message) => {
    mocks.rpc.mockResolvedValue({ error: { code, message: "private details" } });
    await expect(transitionOrderStatus(form())).rejects.toThrow(`error=${message}`);
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
  it("cannot mutate without staff access", async () => {
    mocks.staff.mockRejectedValue(new Error("denied"));
    await expect(transitionOrderStatus(form())).rejects.toThrow("denied");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
