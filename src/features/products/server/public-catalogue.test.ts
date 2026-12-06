import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicProduct } from "../domain/catalogue";
const mocks = vi.hoisted(() => ({
  results: {} as Record<string, { data: unknown[]; error: unknown }>,
  calls: [] as { table: string; method: string; args: unknown[] }[],
  rpc: vi.fn(),
  sign: vi.fn(),
  configured: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  isSupabaseServerConfigured: mocks.configured,
  createSupabaseServerClient: async () => ({
    rpc: mocks.rpc,
    storage: { from: () => ({ createSignedUrls: mocks.sign }) },
    from: (table: string) => {
      const q = {
        select: (...args: unknown[]) => {
          mocks.calls.push({ table, method: "select", args });
          return q;
        },
        in: (...args: unknown[]) => {
          mocks.calls.push({ table, method: "in", args });
          return q;
        },
        eq: (...args: unknown[]) => {
          mocks.calls.push({ table, method: "eq", args });
          return q;
        },
        order: () => q,
        limit: (...args: unknown[]) => {
          mocks.calls.push({ table, method: "limit", args });
          return q;
        },
        maybeSingle: async () => ({
          data: mocks.results[table]?.data[0] ?? null,
          error: mocks.results[table]?.error ?? null,
        }),
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve({
            ...mocks.results[table],
            count: mocks.results[table]?.data.length ?? 0,
          }).then(resolve),
      };
      return q;
    },
  }),
}));
import {
  getPublicCartPreviews,
  getPublicProductBySlug,
  getRelatedPublicProducts,
} from "./public-catalogue";
const id = "11111111-1111-4111-8111-111111111111";
const relatedId = "22222222-2222-4222-8222-222222222222";
let sequence = 0;
const product: PublicProduct = {
  id,
  slug: "synthetic",
  title: "Synthetic",
  description: "",
  material: "",
  careInstructions: "",
  setCount: 2,
  deliveryFeeMinor: 0,
  reviewsEnabled: true,
  averageRating: 0,
  reviewCount: 0,
  lowStockVariants: [],
  sortOrder: 0,
  images: [],
  offers: [],
  collections: [],
  variants: [],
};
describe("bounded catalogue loaders", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.calls.length = 0;
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://qa-" + sequence++ + ".example");
    mocks.configured.mockReturnValue(true);
    mocks.results = {
      products: {
        data: [
          {
            id,
            slug: "synthetic",
            title: "Synthetic",
            description: "",
            material: "",
            care_instructions: "",
            set_count: 2,
            delivery_fee_minor: 0,
            sort_order: 0,
            reviews_enabled: true,
          },
        ],
        error: null,
      },
      product_variants: {
        data: [
          {
            id: "size",
            product_id: id,
            size_code: "2-4",
            price_minor: 125000,
            is_available: true,
            inner_diameter_mm: null,
          },
        ],
        error: null,
      },
      product_media: {
        data: [
          { id: "photo1", product_id: id, storage_path: "one", alt_text: "One", sort_order: 0 },
          { id: "photo2", product_id: id, storage_path: "two", alt_text: "Two", sort_order: 1 },
        ],
        error: null,
      },
      product_collections: { data: [], error: null },
    };
    mocks.rpc.mockImplementation(async (name: string) => ({
      data:
        name === "get_public_product_covers"
          ? mocks.results.product_media.data.slice(0, 1)
          : name === "get_public_review_summaries"
            ? [{ product_id: id, average_rating: 4.2, review_count: 6001 }]
            : name === "get_related_product_ids"
              ? [{ product_id: relatedId }]
              : [],
      error: null,
    }));
    mocks.sign.mockImplementation(async (paths: string[]) => ({
      data: paths.map((path) => ({ path, signedUrl: "https://qa.example/" + path })),
      error: null,
    }));
  });
  it("cart previews read only products, active variants and a signed cover", async () => {
    const result = await getPublicCartPreviews([id, id, "invalid"]);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.data[0].images).toHaveLength(1);
    expect(Object.keys(result.data[0]).sort()).toEqual([
      "id",
      "images",
      "setCount",
      "slug",
      "variants",
    ]);
    expect(new Set(mocks.calls.map((c) => c.table))).toEqual(
      new Set(["products", "product_variants"]),
    );
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("get_public_product_covers", {
      p_product_ids: [id],
    });
    expect(mocks.sign).toHaveBeenCalledExactlyOnceWith(["one"], 3600);
    expect(mocks.calls).toContainEqual({
      table: "products",
      method: "select",
      args: ["id, slug, set_count"],
    });
    expect(mocks.calls).not.toContainEqual({
      table: "product_variants",
      method: "eq",
      args: ["is_active", true],
    });
  });
  it("does not query for invalid or empty preview identifiers", async () => {
    expect(await getPublicCartPreviews(["invalid"])).toEqual({ status: "ready", data: [] });
    expect(mocks.calls).toHaveLength(0);
  });
  it("uses complete SQL rating summaries rather than a capped raw review transfer", async () => {
    const result = await getPublicProductBySlug("synthetic");
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.data?.reviewCount).toBe(6001);
    expect(result.data?.averageRating).toBe(4.2);
    expect(mocks.calls.some((c) => c.table === "product_reviews")).toBe(false);
    expect(mocks.calls.filter((c) => c.table === "products" && c.method === "select")).toHaveLength(
      1,
    );
  });
  it("reports aggregate failure instead of publishing fabricated zero counts", async () => {
    mocks.rpc.mockImplementation(async (name: string) => ({
      data: [],
      error: name === "get_public_review_summaries" ? { code: "unavailable" } : null,
    }));
    expect(await getPublicProductBySlug("synthetic")).toEqual({ status: "error" });
  });
  it("related cards use bounded existence selection without Shop filter loaders", async () => {
    await getRelatedPublicProducts({
      ...product,
      collections: [
        {
          id: "33333333-3333-4333-8333-333333333333",
          slug: "collection",
          name: "Collection",
          description: "",
          sortOrder: 0,
          images: [],
        },
      ],
    });
    expect(mocks.rpc).toHaveBeenCalledWith("get_related_product_ids", {
      p_product_id: id,
      p_collection_id: "33333333-3333-4333-8333-333333333333",
    });
    expect(mocks.calls).toContainEqual({ table: "products", method: "limit", args: [4] });
    expect(
      mocks.calls.some(
        (c) => c.method === "select" && String(c.args[0]).includes("products!inner"),
      ),
    ).toBe(false);
  });
});
