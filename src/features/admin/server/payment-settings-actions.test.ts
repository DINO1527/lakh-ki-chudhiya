import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  staff: vi.fn(),
  rpc: vi.fn(),
  guard: vi.fn(),
  config: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("./access", () => ({ requireStaff: mocks.staff }));
vi.mock("./action-logger", () => ({ logAdminActionFailure: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/features/customers/server/auth-guard", () => ({ checkMutationAttempt: mocks.guard }));
vi.mock("@/features/payments/server/payhere", () => ({ getPayHereConfig: mocks.config }));
import { savePaymentSettings } from "./payment-settings-actions";
const initial = { status: "idle" as const, message: "" };
function form() {
  const data = new FormData();
  data.set("whatsapp_number", "");
  data.set("cod_enabled", "on");
  data.set("cod_max_total", "10000.01");
  data.set("updated_at", "2026-12-03T00:00:00Z");
  return data;
}
describe("owner payment settings", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.staff.mockResolvedValue({ supabase: { rpc: mocks.rpc } });
    mocks.rpc.mockResolvedValue({ error: null });
    mocks.guard.mockResolvedValue(null);
    mocks.config.mockReturnValue(null);
  });
  it("saves COD without WhatsApp and exact minor units with optimistic concurrency", async () => {
    expect(await savePaymentSettings(initial, form())).toHaveProperty("status", "success");
    expect(mocks.staff).toHaveBeenCalledWith(["owner"]);
    expect(mocks.rpc).toHaveBeenCalledWith("save_payment_settings", {
      p_whatsapp_number: null,
      p_cod_enabled: true,
      p_card_enabled: false,
      p_cod_max_total_minor: 1000001,
      p_expected_updated_at: "2026-12-03T00:00:00Z",
    });
  });
  it("rejects activating an unavailable provider", async () => {
    const data = form();
    data.set("card_enabled", "on");
    expect(await savePaymentSettings(initial, data)).toHaveProperty("status", "error");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("rejects malformed limits and support numbers", async () => {
    for (const [name, value] of [
      ["cod_max_total", "-1"],
      ["cod_max_total", "1e4"],
      ["whatsapp_number", "abc94771234567"],
    ]) {
      const data = form();
      data.set(name, value);
      expect(await savePaymentSettings(initial, data)).toHaveProperty("status", "error");
    }
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("denies non-owners and rate limited requests", async () => {
    mocks.staff.mockRejectedValueOnce(new Error("denied"));
    await expect(savePaymentSettings(initial, form())).rejects.toThrow("denied");
    mocks.guard.mockResolvedValue("rate-limit");
    expect(await savePaymentSettings(initial, form())).toHaveProperty("status", "error");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("handles stale settings, missing migrations and transport failure without leaking details", async () => {
    for (const code of ["40001", "PGRST202", "42501"]) {
      mocks.rpc.mockResolvedValue({ error: { code, message: "private" } });
      const result = await savePaymentSettings(initial, form());
      expect(result.status).toBe("error");
      expect(result.message).not.toContain("private");
    }
    mocks.rpc.mockRejectedValue(new Error("private network detail"));
    expect(await savePaymentSettings(initial, form())).toHaveProperty("status", "error");
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
});
