import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ staff: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("./access", () => ({ requireStaff: mocks.staff }));
vi.mock("./action-logger", () => ({ logAdminQueryFailure: vi.fn() }));
import { getAdminCustomers } from "./customer-data";
const customer = {
  userId: "customer",
  name: "Synthetic",
  email: "",
  phone: "",
  orderCount: 650,
  lastOrderReference: "QA-1",
  lastOrderStatus: "delivered",
  lastOrderAt: "2026-12-06T00:00:00Z",
};
describe("complete customer page boundary", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.staff.mockResolvedValue({ supabase: { rpc: mocks.rpc } });
  });
  it("uses the guarded paged aggregate and keeps counts larger than the old source cap", async () => {
    mocks.rpc.mockResolvedValue({
      data: { customers: [customer], total: 61, page: 3 },
      error: null,
    });
    expect(await getAdminCustomers(99)).toMatchObject({
      status: "ready",
      total: 61,
      page: 3,
      customers: [{ orderCount: 650 }],
    });
    expect(mocks.staff).toHaveBeenCalledOnce();
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("get_admin_customer_page", { p_page: 99 });
  });
  it("normalizes invalid page input and reports query errors", async () => {
    mocks.rpc.mockResolvedValue({ error: { code: "42501" }, data: null });
    expect(await getAdminCustomers(-1)).toMatchObject({ status: "error" });
    expect(mocks.rpc).toHaveBeenCalledWith("get_admin_customer_page", { p_page: 1 });
  });
  it("rejects truncated or malformed aggregate payloads instead of showing partial success", async () => {
    for (const data of [
      { customers: [customer], total: 0, page: 1 },
      { customers: [{ ...customer, orderCount: -1 }], total: 1, page: 1 },
      { customers: Array(31).fill(customer), total: 31, page: 1 },
    ]) {
      mocks.rpc.mockResolvedValue({ data, error: null });
      expect(await getAdminCustomers()).toMatchObject({ status: "error" });
    }
  });
});
