import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  user: vi.fn(),
  guard: vi.fn(),
  config: vi.fn(),
  cookie: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.cookie }) }));
vi.mock("@/features/customers/server/auth-guard", () => ({ checkMutationAttempt: mocks.guard }));
vi.mock("@/features/payments/server/payhere", () => ({ getPayHereConfig: mocks.config }));
vi.mock("@/lib/supabase/server", () => ({
  isSupabaseServerConfigured: () => true,
  createSupabaseServerClient: async () => ({ auth: { getUser: mocks.user }, rpc: mocks.rpc }),
}));
import { POST } from "./route";
const details = {
  items: [{ variantId: "11111111-1111-4111-8111-111111111111", quantity: 1 }],
  idempotencyKey: "22222222-2222-4222-8222-222222222222",
  paymentMethod: "cod",
  customerName: "Synthetic Checkout",
  customerEmail: "test@example.test",
  customerPhone: "0771234567",
  deliveryAddress: "1 Fixture Lane",
  deliveryCity: "Colombo",
  deliveryDistrict: "colombo",
  deliveryPostalCode: "",
  deliveryNote: "",
  confirmedSubtotalMinor: 10000,
  confirmedQuoteHash: "a".repeat(32),
};
function request(body = details, origin = "https://uat.example.test") {
  return new Request("https://uat.example.test/api/checkout", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
describe("card/COD checkout boundary", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.guard.mockResolvedValue(null);
    mocks.config.mockReturnValue(null);
    mocks.user.mockResolvedValue({ data: { user: { id: "customer" } }, error: null });
    mocks.rpc.mockResolvedValue({ data: { id: "saved", reference: "LKC-TEST-123" }, error: null });
  });
  it("persists COD through the atomic RPC and ignores client price overrides", async () => {
    const response = await POST(request({ ...details, total_minor: 1 } as typeof details));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(mocks.rpc).toHaveBeenCalledWith(
      "create_district_order",
      expect.objectContaining({
        p_payment_method: "cod",
        p_guest_access_hash: null,
        p_confirmed_subtotal_minor: 10000,
      }),
    );
    expect(mocks.rpc.mock.calls[0][1]).not.toHaveProperty("total_minor");
  });
  it("removes the legacy seller method and blocks absent card configuration", async () => {
    expect((await POST(request({ ...details, paymentMethod: "manual" }))).status).toBe(400);
    expect((await POST(request({ ...details, paymentMethod: "card" }))).status).toBe(503);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("requires card email even when a gateway is ready", async () => {
    mocks.config.mockReturnValue({ ready: true });
    const response = await POST(request({ ...details, paymentMethod: "card", customerEmail: "" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toHaveProperty("fieldErrors.customerEmail");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("denies cross-origin, rate-limit and invalid guest access", async () => {
    expect((await POST(request(details, "https://attacker.example"))).status).toBe(403);
    mocks.guard.mockResolvedValueOnce("rate-limit");
    expect((await POST(request())).status).toBe(429);
    mocks.user.mockResolvedValue({
      data: { user: null },
      error: { name: "AuthSessionMissingError" },
    });
    expect((await POST(request())).status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("preserves replay responses and returns actionable conflict errors", async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: { id: "saved", reference: "LKC-TEST-123", replayed: true },
      error: null,
    });
    expect(await (await POST(request())).json()).toHaveProperty("replayed", true);
    mocks.rpc.mockResolvedValueOnce({ error: { code: "23505", message: "private SQL" } });
    const response = await POST(request());
    expect(response.status).toBe(409);
    expect(await response.text()).not.toContain("private SQL");
  });
  it("returns uncertainty on transport failure without clearing the saved request", async () => {
    mocks.rpc.mockRejectedValue(new Error("secret provider detail"));
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("secret provider detail");
  });
});
