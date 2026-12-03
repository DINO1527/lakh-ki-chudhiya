import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  staff: vi.fn(),
  rpc: vi.fn(),
  guard: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("./access", () => ({ requireStaff: mocks.staff }));
vi.mock("./action-logger", () => ({ logAdminActionFailure: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/features/customers/server/auth-guard", () => ({ checkMutationAttempt: mocks.guard }));
import { closeUnchargedCardAttempt } from "./card-reconciliation-actions";
function form() {
  const data = new FormData();
  data.set("attempt_id", "11111111-1111-4111-8111-111111111111");
  data.set("reason", "Provider confirmed no charge TEST-1");
  data.set("provider_checked", "on");
  return data;
}
describe("owner-only nonpayment reconciliation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.staff.mockResolvedValue({ supabase: { rpc: mocks.rpc } });
    mocks.rpc.mockResolvedValue({ error: null });
    mocks.guard.mockResolvedValue(null);
  });
  it("requires owner access and attested provider-confirmed nonpayment", async () => {
    const data = form();
    data.delete("provider_checked");
    await expect(closeUnchargedCardAttempt(data)).rejects.toThrow("error=reconcile");
    expect(mocks.rpc).not.toHaveBeenCalled();
    await expect(closeUnchargedCardAttempt(form())).rejects.toThrow("saved=1");
    expect(mocks.staff).toHaveBeenCalledWith(["owner"]);
    expect(mocks.rpc).toHaveBeenCalledWith("close_uncharged_card_attempt", {
      p_attempt_id: "11111111-1111-4111-8111-111111111111",
      p_reason: "Provider confirmed no charge TEST-1",
    });
  });
  it("does not bypass authorization or database age/state checks", async () => {
    mocks.staff.mockRejectedValueOnce(new Error("denied"));
    await expect(closeUnchargedCardAttempt(form())).rejects.toThrow("denied");
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValueOnce({ error: { code: "22023" } });
    await expect(closeUnchargedCardAttempt(form())).rejects.toThrow("error=reconcile");
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
  it("does not claim success after a transport failure", async () => {
    mocks.rpc.mockRejectedValueOnce(new Error("private"));
    await expect(closeUnchargedCardAttempt(form())).rejects.toThrow("error=reconcile");
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
});
