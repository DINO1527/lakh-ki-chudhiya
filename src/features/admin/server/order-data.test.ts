import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  staff: vi.fn(),
  filters: [] as { table: string; column: string; value: unknown }[],
  results: {} as Record<string, { data: unknown; error: unknown; count?: number }>,
}));
vi.mock("server-only", () => ({}));
vi.mock("./access", () => ({ requireStaff: mocks.staff }));
vi.mock("./action-logger", () => ({ logAdminQueryFailure: vi.fn() }));
import { getAdminOrders } from "./order-data";
describe("admin order list filtering and inspected lines", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.filters.length = 0;
    mocks.results = {
      orders: { data: [{ id: "order", status: "delivered" }], error: null, count: 1 },
      order_items: { data: [{ id: "item", order_id: "order" }], error: null },
      return_inspections: {
        data: [
          { order_item_id: "item", sellable_quantity: 1, damaged_quantity: 0, missing_quantity: 0 },
        ],
        error: null,
      },
    };
    mocks.staff.mockResolvedValue({
      role: "owner",
      supabase: {
        from: (table: string) => {
          const query = {
            select: () => query,
            order: () => query,
            range: () => query,
            ilike: () => query,
            eq: (column: string, value: unknown) => {
              mocks.filters.push({ table, column, value });
              return query;
            },
            in: () => query,
            then: (resolve: (value: unknown) => unknown) =>
              Promise.resolve(mocks.results[table]).then(resolve),
          };
          return query;
        },
      },
    });
  });
  it("applies the chosen status on the server and returns staff role and saved inspections", async () => {
    const result = await getAdminOrders({ page: 1, search: "", status: "delivered" });
    expect(mocks.filters).toContainEqual({ table: "orders", column: "status", value: "delivered" });
    expect(result).toMatchObject({
      status: "ready",
      role: "owner",
      total: 1,
      orders: [{ id: "order", items: [{ id: "item", inspection: { sellable_quantity: 1 } }] }],
    });
  });
  it("does not present failed inspection reads as uninspected stock", async () => {
    mocks.results.return_inspections = { data: null, error: { code: "offline" } };
    expect(await getAdminOrders({ page: 1, search: "" })).toMatchObject({
      status: "error",
      orders: [],
    });
  });
  it("does not return order data when staff authorization fails", async () => {
    mocks.staff.mockRejectedValue(new Error("denied"));
    await expect(getAdminOrders({ page: 1, search: "" })).rejects.toThrow("denied");
  });
});
