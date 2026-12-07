import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  staff: vi.fn(),
  rpc: vi.fn(),
  read: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("./access", () => ({ requireStaff: mocks.staff }));
vi.mock("./action-logger", () => ({ logAdminActionFailure: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
import { updateProduct } from "./product-actions";
const id = "11111111-1111-4111-8111-111111111111";
function form(sort = "2") {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    product_id: id,
    title: "Synthetic",
    slug: "synthetic",
    description: "",
    material: "",
    care_instructions: "Synthetic care",
    set_count: "2",
    sort_order: sort,
    average_set_weight_grams: "100",
    reviews_enabled: "on",
  }))
    data.set(key, value);
  return data;
}
describe("atomic product detail save boundary", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const query = { select: () => query, eq: () => query, maybeSingle: mocks.read };
    mocks.staff.mockResolvedValue({ supabase: { from: () => query, rpc: mocks.rpc } });
    mocks.read.mockResolvedValue({ data: { sort_order: 2 }, error: null });
    mocks.rpc.mockResolvedValue({ error: null });
  });
  it("uses one save RPC without requesting an unchanged reorder", async () => {
    await expect(updateProduct(form())).rejects.toThrow("saved=1");
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      "save_product_shipping_details",
      expect.objectContaining({
        p_product_id: id,
        p_sort_order: null,
        p_average_set_weight_grams: 100,
        p_reviews_enabled: true,
      }),
    );
  });
  it("passes a requested move into that same transaction", async () => {
    await expect(updateProduct(form("1"))).rejects.toThrow("saved=1");
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      "save_product_shipping_details",
      expect.objectContaining({ p_sort_order: 1 }),
    );
  });
  it("does not report success or invalidate on a failed save", async () => {
    mocks.rpc.mockResolvedValue({ error: { code: "22023" } });
    await expect(updateProduct(form("1"))).rejects.toThrow("error=save");
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
});
