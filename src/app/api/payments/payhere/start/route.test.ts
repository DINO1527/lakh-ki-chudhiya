import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  config: vi.fn(),
  user: vi.fn(),
  rpc: vi.fn(),
  guard: vi.fn(),
  cookie: vi.fn(),
  fields: vi.fn(),
  html: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.cookie }) }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { getUser: mocks.user } }),
}));
vi.mock("@/features/customers/server/auth-guard", () => ({ checkMutationAttempt: mocks.guard }));
vi.mock("@/features/payments/server/payhere", () => ({
  paymentStartError: (message: string, status: number) => new Response(message, { status }),
  getPayHereConfig: mocks.config,
  hostedPaymentFields: mocks.fields,
  hostedPaymentHtml: mocks.html,
  paymentCallbackClient: () => ({ rpc: mocks.rpc }),
}));
import { POST } from "./route";
function request(body = "reference=LKC-TEST-123", origin = "https://uat.example.test") {
  return new Request("https://uat.example.test/api/payments/payhere/start", {
    method: "POST",
    headers: { origin },
    body,
  });
}
describe("card payment launch", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.config.mockReturnValue({
      siteOrigin: "https://uat.example.test",
      mode: "sandbox",
      merchantId: "1234567",
    });
    mocks.user.mockResolvedValue({ data: { user: { id: "verified-customer" } }, error: null });
    mocks.guard.mockResolvedValue(null);
    mocks.rpc.mockResolvedValue({
      data: { attempt_id: "attempt", total_minor: 10001 },
      error: null,
    });
    mocks.fields.mockReturnValue({ amount: "100.01" });
    mocks.html.mockReturnValue("<!doctype html><title>Secure payment</title>");
  });
  it("uses server verified identity and ignores submitted customer/total fields", async () => {
    const response = await POST(request("reference=LKC-TEST-123&customer_id=attacker&amount=1"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("referrer-policy")).toBe("origin");
    expect(mocks.rpc).toHaveBeenCalledWith("begin_card_payment", {
      p_reference: "LKC-TEST-123",
      p_customer_id: "verified-customer",
      p_guest_access_hash: null,
      p_mode: "sandbox",
      p_merchant_id: "1234567",
    });
  });
  it("rejects cross origin, missing gateway and rate limiting", async () => {
    expect((await POST(request("reference=LKC-TEST-123", "https://attacker.example"))).status).toBe(
      403,
    );
    mocks.config.mockReturnValueOnce(null);
    expect((await POST(request())).status).toBe(503);
    mocks.guard.mockResolvedValueOnce("rate-limit");
    expect((await POST(request())).status).toBe(429);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("requires valid unique references and handles expiry without charging", async () => {
    expect((await POST(request("reference=LKC-TEST-123&reference=LKC-OTHER"))).status).toBe(400);
    mocks.user.mockResolvedValueOnce({ data: { user: null }, error: { name: "AuthApiError" } });
    expect((await POST(request())).status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("passes only the guest cookie hash for guest authorization", async () => {
    mocks.user.mockResolvedValue({
      data: { user: null },
      error: { name: "AuthSessionMissingError" },
    });
    mocks.cookie.mockReturnValue({ value: "b".repeat(64) });
    expect((await POST(request())).status).toBe(200);
    const args = mocks.rpc.mock.calls[0][1];
    expect(args.p_customer_id).toBeNull();
    expect(args.p_guest_access_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(args.p_guest_access_hash).not.toBe("b".repeat(64));
  });
  it("retains a valid guest order cookie after the shopper signs in", async () => {
    mocks.cookie.mockReturnValue({ value: "b".repeat(64) });
    expect((await POST(request())).status).toBe(200);
    expect(mocks.rpc.mock.calls[0][1]).toMatchObject({
      p_customer_id: "verified-customer",
      p_guest_access_hash: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
  });
  it("prevents re-launch when SQL reports pending or unauthorized access", async () => {
    mocks.rpc.mockResolvedValueOnce({ error: { code: "23505" } });
    expect((await POST(request())).status).toBe(409);
    mocks.rpc.mockResolvedValueOnce({ error: { code: "42501" } });
    expect((await POST(request())).status).toBe(403);
    expect(mocks.html).not.toHaveBeenCalled();
  });
  it("returns uncertainty after transport failure", async () => {
    mocks.rpc.mockRejectedValue(new Error("private detail"));
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private detail");
  });
});
