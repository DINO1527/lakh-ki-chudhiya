import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  user: vi.fn(),
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  order: vi.fn(),
  limit: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  isSupabaseServerConfigured: () => true,
  createSupabaseServerClient: async () => ({
    auth: { getUser: mocks.user },
    rpc: mocks.rpc,
    from: mocks.from,
  }),
}));
vi.mock("@/features/payments/server/payhere", () => ({ getPayHereConfig: () => null }));
vi.mock("@/features/products/server/public-catalogue", () => ({
  getPublicCartPreviews: async () => ({ status: "ready", data: [] }),
}));
import { POST } from "./route";
const items = [{ variantId: "11111111-1111-4111-8111-111111111111", quantity: 1 }];
const request = (extra: Record<string, unknown> = {}) =>
  new Request("https://uat.example.test/api/cart/quote", {
    method: "POST",
    body: JSON.stringify({ items, ...extra }),
  });
describe("delivery quote address selection", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.user.mockResolvedValue({ data: { user: { id: "customer-a" } }, error: null });
    const chain = {
      select: mocks.select,
      eq: mocks.eq,
      order: mocks.order,
      limit: mocks.limit,
      maybeSingle: mocks.maybeSingle,
    };
    for (const fn of [mocks.from, mocks.select, mocks.eq, mocks.order, mocks.limit])
      fn.mockReturnValue(chain);
    mocks.maybeSingle.mockResolvedValue({ data: { district_code: "colombo" }, error: null });
    mocks.rpc.mockResolvedValue({ data: { items: [], total_minor: 80000 }, error: null });
  });
  it("uses the signed-in customer's preferred address for a bag quote", async () => {
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(mocks.from).toHaveBeenCalledWith("customer_addresses");
    expect(mocks.eq).toHaveBeenCalledWith("user_id", "customer-a");
    expect(mocks.order).toHaveBeenCalledWith("is_default", { ascending: false });
    expect(mocks.order).toHaveBeenCalledWith("updated_at", { ascending: false });
    expect(mocks.limit).toHaveBeenCalledWith(1);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "quote_delivery_cart",
      expect.objectContaining({ p_district_code: "colombo" }),
    );
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it.each(["gampaha", "", null])(
    "honors an explicit district (%s) without loading the default",
    async (districtCode) => {
      expect((await POST(request({ districtCode }))).status).toBe(200);
      expect(mocks.user).not.toHaveBeenCalled();
      expect(mocks.from).not.toHaveBeenCalled();
      expect(mocks.rpc).toHaveBeenCalledWith(
        "quote_delivery_cart",
        expect.objectContaining({ p_district_code: districtCode }),
      );
    },
  );
  it("does not guess a district for an incomplete saved address", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { district_code: null }, error: null });
    await POST(request());
    expect(mocks.rpc).toHaveBeenCalledWith(
      "quote_delivery_cart",
      expect.objectContaining({ p_district_code: null }),
    );
  });
  it("allows a guest to get a quote without a saved address", async () => {
    mocks.user.mockResolvedValue({
      data: { user: null },
      error: { name: "AuthSessionMissingError" },
    });
    expect((await POST(request())).status).toBe(200);
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith(
      "quote_delivery_cart",
      expect.objectContaining({ p_district_code: null }),
    );
  });
  it("fails clearly when saved-address loading fails", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: { message: "private SQL" } });
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private SQL");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("rejects an invalid session instead of displaying an unrelated default", async () => {
    mocks.user.mockResolvedValue({ data: { user: null }, error: { name: "AuthApiError" } });
    expect((await POST(request())).status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
