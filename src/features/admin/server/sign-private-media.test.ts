import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ sign: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    storage: { from: () => ({ createSignedUrls: mocks.sign }) },
  }),
}));
vi.mock("./action-logger", () => ({ logAdminQueryFailure: vi.fn() }));
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { selectMediaCovers, signPrivateMedia } from "./sign-private-media";
describe("private media batch signing", () => {
  beforeEach(() => vi.resetAllMocks());
  it("deduplicates paths and preserves rows even with reordered partial results", async () => {
    mocks.sign.mockResolvedValue({
      data: [
        { path: "b", error: "unavailable" },
        { path: "a", signedUrl: "signed-a" },
      ],
      error: null,
    });
    const result = await signPrivateMedia(await createSupabaseServerClient(), [
      { storage_path: "a", id: 1 },
      { storage_path: "b", id: 2 },
      { storage_path: "a", id: 3 },
    ]);
    expect(mocks.sign).toHaveBeenCalledExactlyOnceWith(["a", "b"], 300);
    expect(result.map((row) => row.signedUrl)).toEqual(["signed-a", null, "signed-a"]);
  });
  it("signs only the first stable cover for each product", async () => {
    const rows = [
      { product_id: "a", storage_path: "a1" },
      { product_id: "b", storage_path: "b1" },
      { product_id: "a", storage_path: "a2" },
    ];
    mocks.sign.mockResolvedValue({ data: [], error: null });
    await signPrivateMedia(await createSupabaseServerClient(), selectMediaCovers(rows));
    expect(mocks.sign).toHaveBeenCalledExactlyOnceWith(["a1", "b1"], 300);
  });
  it("does no work for empty media and fails closed on transport errors", async () => {
    const client = await createSupabaseServerClient();
    expect(await signPrivateMedia(client, [])).toEqual([]);
    expect(mocks.sign).not.toHaveBeenCalled();
    mocks.sign.mockRejectedValue(new Error("private detail"));
    expect(await signPrivateMedia(client, [{ storage_path: "a" }])).toEqual([
      { storage_path: "a", signedUrl: null },
    ]);
  });
});
