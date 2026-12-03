import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ config: vi.fn(), verify: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/features/payments/server/payhere", () => ({
  getPayHereConfig: mocks.config,
  verifyPayHereNotification: mocks.verify,
  paymentCallbackClient: () => ({ rpc: mocks.rpc }),
}));
import { POST } from "./route";
function request(text = "notification=fixture", type = "application/x-www-form-urlencoded") {
  return new Request("https://uat.example.test/api/payments/payhere/notify", {
    method: "POST",
    headers: { "content-type": type },
    body: text,
  });
}
describe("payment callback route", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.config.mockReturnValue({ mode: "sandbox", merchantId: "1234567" });
    mocks.verify.mockReturnValue({
      attemptId: "attempt",
      paymentId: "payment",
      amountMinor: 10000,
      statusCode: 2,
    });
    mocks.rpc.mockResolvedValue({ error: null });
  });
  it("needs a verified signature before calling the backend-only RPC", async () => {
    mocks.verify.mockReturnValueOnce(null);
    expect((await POST(request())).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect((await POST(request())).status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("apply_card_payment_notification", {
      p_attempt_id: "attempt",
      p_payment_id: "payment",
      p_amount_minor: 10000,
      p_currency: "LKR",
      p_status_code: 2,
      p_mode: "sandbox",
      p_merchant_id: "1234567",
    });
  });
  it("rejects wrong content types and oversized streaming bodies", async () => {
    expect((await POST(request("{}", "application/json"))).status).toBe(415);
    expect((await POST(request("a".repeat(17000)))).status).toBe(413);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("requests a provider retry for transient database failures", async () => {
    mocks.rpc.mockResolvedValueOnce({ error: { code: "08006", message: "private" } });
    expect((await POST(request())).status).toBe(503);
    mocks.rpc.mockRejectedValueOnce(new Error("private"));
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private");
  });
});
