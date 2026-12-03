import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  client: vi.fn(),
  from: vi.fn(),
  filters: [] as { table: string; column: string; value: unknown }[],
  results: {} as Record<string, { data: unknown; error: unknown }>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  isSupabaseServerConfigured: () => true,
  createSupabaseServerClient: mocks.client,
}));
import { getOrderReviewOptions, getOrderReviewReminders } from "./order-reviews";
describe("review option privacy and eligibility", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.filters.length = 0;
    mocks.results = {
      orders: { data: { id: "fixture-order", status: "delivered" }, error: null },
      order_items: {
        data: [
          {
            id: "fixture-item",
            order_id: "fixture-order",
            variant_id: "fixture-variant",
            product_title: "Fixture piece",
            variant_label: "2-4",
            quantity: 2,
          },
        ],
        error: null,
      },
      product_reviews: {
        data: [
          {
            order_item_id: "fixture-item",
            rating: 4,
            comment: "Fixture comment",
            status: "approved",
          },
        ],
        error: null,
      },
      product_variants: {
        data: [{ id: "fixture-variant", product_id: "fixture-product" }],
        error: null,
      },
      products: {
        data: [{ id: "fixture-product", status: "published", reviews_enabled: true }],
        error: null,
      },
    };
    mocks.user.mockResolvedValue({ data: { user: { id: "fixture-owner" } }, error: null });
    mocks.from.mockImplementation((table: string) => {
      const query = {
        select: () => query,
        eq: (column: string, value: unknown) => {
          mocks.filters.push({ table, column, value });
          return query;
        },
        in: (column: string, value: unknown) => {
          mocks.filters.push({ table, column, value });
          return query;
        },
        limit: () => query,
        order: () => query,
        maybeSingle: () => Promise.resolve(mocks.results[table]),
        then: (resolve: (result: unknown) => unknown) =>
          Promise.resolve(mocks.results[table]).then(resolve),
      };
      return query;
    });
    mocks.client.mockResolvedValue({ auth: { getUser: mocks.user }, from: mocks.from });
  });
  it("scopes both order and review reads to the verified customer", async () => {
    const result = await getOrderReviewOptions("fixture-order");
    expect(result).toMatchObject({
      status: "ready",
      items: [{ id: "fixture-item", quantity: 2, canReview: true, review: { status: "approved" } }],
    });
    expect(mocks.filters).toContainEqual({
      table: "orders",
      column: "customer_id",
      value: "fixture-owner",
    });
    expect(mocks.filters).toContainEqual({
      table: "product_reviews",
      column: "user_id",
      value: "fixture-owner",
    });
  });
  it("does not expose item/review options for another customer's order", async () => {
    mocks.results.orders = { data: null, error: null };
    expect(await getOrderReviewOptions("another-order")).toEqual({ status: "ineligible" });
    expect(mocks.from).toHaveBeenCalledTimes(1);
  });
  it("does not offer reviews before delivery", async () => {
    mocks.results.orders = { data: { id: "fixture-order", status: "dispatched" }, error: null };
    expect(await getOrderReviewOptions("fixture-order")).toEqual({ status: "ineligible" });
    expect(mocks.from).toHaveBeenCalledTimes(1);
  });
  it("shows a saved review without allowing edits when reviews are disabled", async () => {
    mocks.results.products = {
      data: [{ id: "fixture-product", status: "published", reviews_enabled: false }],
      error: null,
    };
    expect(await getOrderReviewOptions("fixture-order")).toMatchObject({
      status: "ready",
      items: [{ canReview: false, review: { status: "approved" } }],
    });
  });
  it("returns an explicit error instead of treating a failed review lookup as a new review", async () => {
    mocks.results.product_reviews = { data: null, error: { code: "unavailable" } };
    expect(await getOrderReviewOptions("fixture-order")).toEqual({ status: "error" });
  });
  it("requires sign-in without querying private tables", async () => {
    mocks.user.mockResolvedValue({ data: { user: null }, error: null });
    expect(await getOrderReviewOptions("fixture-order")).toEqual({ status: "signin" });
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("only triggers missing-review reminders for owned delivered orders", async () => {
    mocks.results.orders.data = [{ id: "fixture-order", reference: "FIXTURE-1" }];
    mocks.results.product_reviews.data = [];
    expect(await getOrderReviewReminders(["fixture-order"])).toEqual({
      status: "ready",
      reminders: [{ id: "fixture-order", reference: "FIXTURE-1", count: 1 }],
    });
    expect(mocks.filters).toEqual(
      expect.arrayContaining([
        { table: "orders", column: "customer_id", value: "fixture-owner" },
        { table: "orders", column: "status", value: "delivered" },
        { table: "orders", column: "id", value: ["fixture-order"] },
        { table: "product_reviews", column: "user_id", value: "fixture-owner" },
      ]),
    );
  });
  it.each(["pending", "approved", "rejected"])(
    "does not remind for an existing %s review",
    async (status) => {
      mocks.results.orders.data = [{ id: "fixture-order", reference: "FIXTURE-1" }];
      mocks.results.product_reviews.data = [
        { order_item_id: "fixture-item", rating: 4, comment: "Fixture comment", status },
      ];
      expect(await getOrderReviewReminders()).toEqual({ status: "ready", reminders: [] });
    },
  );
  it("does not remind for disabled products or treat a failed lookup as an unreviewed item", async () => {
    mocks.results.orders.data = [{ id: "fixture-order", reference: "FIXTURE-1" }];
    mocks.results.product_reviews.data = [];
    mocks.results.products.data = [
      { id: "fixture-product", status: "published", reviews_enabled: false },
    ];
    expect(await getOrderReviewReminders()).toEqual({ status: "ready", reminders: [] });
    mocks.results.product_reviews.error = { code: "unavailable" };
    expect(await getOrderReviewReminders()).toEqual({ status: "error", reminders: [] });
  });
  it("does not query items when there are no delivered orders in scope", async () => {
    mocks.results.orders.data = [];
    expect(await getOrderReviewReminders()).toEqual({ status: "ready", reminders: [] });
    expect(mocks.from).toHaveBeenCalledTimes(1);
  });
});
