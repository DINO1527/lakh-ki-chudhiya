import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  configured: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  sign: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  isSupabaseServerConfigured: mocks.configured,
  createSupabaseServerClient: async () => ({ rpc: mocks.rpc, from: mocks.from }),
}));
vi.mock("@/features/products/server/public-catalogue", () => ({ signPublicImages: mocks.sign }));
import { GET } from "./route";
const id = "11111111-1111-4111-8111-111111111111";
const read = (value = id, images = false) =>
  GET(new Request(`http://localhost/api/products/${value}/options${images ? "?images=1" : ""}`), {
    params: Promise.resolve({ id: value }),
  });
describe("public purchase options boundary", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.configured.mockReturnValue(true);
    mocks.rpc.mockResolvedValue({
      data: [
        { id, size_code: "2-4", inner_diameter_mm: null, price_minor: 125000, purchase_limit: 2 },
      ],
      error: null,
    });
  });
  it("rejects invalid identifiers before calling the database", async () => {
    expect((await read("invalid")).status).toBe(404);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("returns a no-store allowance without reading or signing photos", async () => {
    const response = await read();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      variants: [
        {
          id,
          sizeCode: "2-4",
          innerDiameterMm: null,
          priceMinor: 125000,
          purchaseLimit: 2,
          isAvailable: true,
        },
      ],
    });
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it("fails closed when unavailable, missing migration or database transport fails", async () => {
    mocks.configured.mockReturnValue(false);
    expect((await read()).status).toBe(503);
    mocks.configured.mockReturnValue(true);
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "42883" } });
    expect((await read()).status).toBe(503);
    mocks.rpc.mockRejectedValue(new Error("private diagnostic"));
    const response = await read();
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toContain("private diagnostic");
  });
  it("does not return options for unpublished or missing products", async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    expect((await read()).status).toBe(404);
  });
  it("explicitly requires a published parent before signing, including for staff", async () => {
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    };
    mocks.from.mockReturnValue(query);
    expect((await read(id, true)).status).toBe(404);
    expect(query.eq).toHaveBeenCalledWith("status", "published");
    expect(mocks.sign).not.toHaveBeenCalled();
  });
});
