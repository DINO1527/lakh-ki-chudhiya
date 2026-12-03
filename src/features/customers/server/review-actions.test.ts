import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  client: vi.fn(),
  user: vi.fn(),
  existing: vi.fn(),
  rpc: vi.fn(),
  limit: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  isSupabaseServerConfigured: () => true,
  createSupabaseServerClient: mocks.client,
}));
vi.mock("./auth-guard", () => ({ checkMutationAttempt: mocks.limit }));
import { submitProductReview } from "./review-actions";
const initial = { status: "idle" as const, message: "" };
const itemId = "11111111-1111-4111-8111-111111111111";
function form() {
  const data = new FormData();
  data.set("order_item_id", itemId);
  data.set("rating", "4");
  data.set("comment", "A lovely handcrafted set.");
  return data;
}
describe("review submissions and retries", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const query = { select: () => query, eq: () => query, maybeSingle: mocks.existing };
    mocks.client.mockResolvedValue({
      auth: { getUser: mocks.user },
      from: () => query,
      rpc: mocks.rpc,
    });
    mocks.user.mockResolvedValue({ data: { user: { id: "fixture-owner" } }, error: null });
    mocks.existing.mockResolvedValue({ data: null, error: null });
    mocks.limit.mockResolvedValue(null);
    mocks.rpc.mockResolvedValue({ error: null });
  });
  it("rejects invalid item IDs and rating before reaching persistence", async () => {
    const data = form();
    data.set("order_item_id", "bad-id");
    expect(await submitProductReview(initial, data)).toHaveProperty("status", "error");
    expect(mocks.rpc).not.toHaveBeenCalled();
    data.set("order_item_id", itemId);
    data.set("rating", "6");
    expect(await submitProductReview(initial, data)).toHaveProperty("field", "rating");
    expect(mocks.client).not.toHaveBeenCalled();
  });
  it("returns short-comment feedback without dropping the editor", async () => {
    const data = form();
    data.set("comment", "short");
    expect(await submitProductReview(initial, data)).toMatchObject({
      status: "error",
      field: "comment",
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("keeps an unchanged published review published without another mutation", async () => {
    mocks.existing.mockResolvedValue({
      data: { rating: 4, comment: "A lovely handcrafted set.", status: "approved" },
      error: null,
    });
    const result = await submitProductReview(initial, form());
    expect(result).toMatchObject({ status: "saved", review: { status: "approved" } });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("sends changed reviews back to moderation using the existing one-item RPC", async () => {
    mocks.existing.mockResolvedValue({
      data: { rating: 3, comment: "Previous fixture comment", status: "approved" },
      error: null,
    });
    expect(await submitProductReview(initial, form())).toMatchObject({
      status: "saved",
      review: { status: "pending" },
    });
    expect(mocks.rpc).toHaveBeenCalledWith("submit_product_review", {
      p_order_item_id: itemId,
      p_rating: 4,
      p_comment: "A lovely handcrafted set.",
    });
  });
  it("treats a retry after a saved response as a no-op", async () => {
    mocks.rpc.mockImplementation(async () => {
      mocks.existing.mockResolvedValue({
        data: { rating: 4, comment: "A lovely handcrafted set.", status: "pending" },
        error: null,
      });
      return { error: null };
    });
    await submitProductReview(initial, form());
    await submitProductReview(initial, form());
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("returns a sign-in recovery state for an expired session", async () => {
    mocks.user.mockResolvedValue({ data: { user: null }, error: null });
    expect(await submitProductReview(initial, form())).toMatchObject({
      status: "error",
      signInRequired: true,
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("does not mutate if saved-review lookup fails", async () => {
    mocks.existing.mockResolvedValue({ data: null, error: { code: "unavailable" } });
    expect(await submitProductReview(initial, form())).toHaveProperty("status", "error");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("handles denied ownership and transport failures without leaking provider details", async () => {
    mocks.rpc.mockResolvedValue({ error: { code: "42501", message: "private SQL detail" } });
    const denied = await submitProductReview(initial, form());
    expect(denied.status).toBe("error");
    expect(denied.message).not.toContain("SQL");
    mocks.rpc.mockRejectedValue(new Error("private connection detail"));
    expect(await submitProductReview(initial, form())).toMatchObject({
      status: "error",
      message: expect.stringContaining("draft is still here"),
    });
  });
  it("returns inline throttling feedback without calling the provider", async () => {
    mocks.limit.mockResolvedValue("rate-limit");
    expect(await submitProductReview(initial, form())).toMatchObject({
      status: "error",
      message: expect.stringContaining("Wait a minute"),
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
