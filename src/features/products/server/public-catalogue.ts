import "server-only";
import { createPublishedMediaUrlCache } from "./published-media-url-cache";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import {
  PRODUCTS_PER_PAGE,
  type CatalogueFilterOptions,
  type CatalogueFilters,
  type PublicCollection,
  type PublicHomeCatalogue,
  type PublicImage,
  type PublicProduct,
  type PublicStorefrontOffer,
} from "../domain/catalogue";
import type { ProductVariant } from "../domain/product-variant";

type ProductRow = Pick<
  Database["public"]["Tables"]["products"]["Row"],
  | "id"
  | "slug"
  | "title"
  | "description"
  | "material"
  | "care_instructions"
  | "set_count"
  | "delivery_fee_minor"
  | "sort_order"
  | "reviews_enabled"
> & { published_at?: string | null };

type CollectionRow = Pick<
  Database["public"]["Tables"]["collections"]["Row"],
  "id" | "slug" | "name" | "description" | "sort_order"
>;

type ProductCollectionRow = Pick<
  Database["public"]["Tables"]["product_collections"]["Row"],
  "product_id" | "collection_id"
>;

type ProductVariantRow = Pick<
  Database["public"]["Tables"]["product_variants"]["Row"],
  "id" | "product_id" | "size_code" | "inner_diameter_mm" | "price_minor" | "is_available"
>;

type PublicMediaRow = {
  id: string;
  product_id?: string;
  collection_id?: string;
  offer_id?: string;
  storage_path: string;
  alt_text: string;
  sort_order: number;
};

type LowStockRow = {
  product_id: string;
  variant_id: string;
  size_code: string | null;
  available_quantity: number;
};

export type PublicQueryResult<T> =
  | { status: "ready"; data: T }
  | { status: "unconfigured" }
  | { status: "error" };

type PublicProductLoadResult =
  | { status: "ready"; data: readonly PublicProduct[] }
  | { status: "error" };

export type PublicShopPage = {
  products: readonly PublicProduct[];
  collections: readonly PublicCollection[];
  filterOptions: CatalogueFilterOptions;
  selectedCollection: PublicCollection | null;
  filters: CatalogueFilters;
  totalCount: number;
  totalPages: number;
  offers: readonly PublicStorefrontOffer[];
};

type ActiveOfferRow =
  Database["public"]["Functions"]["get_active_storefront_offers"]["Returns"][number];
type ActiveOffersResult =
  | { status: "ready"; data: readonly PublicStorefrontOffer[] }
  | { status: "error" };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COLLECTION_QUERY_LIMIT = 1_000;
const MAX_PRODUCTS_PER_COLLECTION = 5_000;
const MAX_VARIANT_FILTER_ROWS = 1_000;
const MAX_AVAILABLE_VARIANT_ROWS = 5_000;
const FILTER_OPTION_QUERY_LIMIT = 1_000;
const PUBLIC_MEDIA_QUERY_LIMIT = 5_000;
const PRODUCT_IMAGES_PER_PRODUCT = 20;
const COLLECTION_IMAGES_PER_COLLECTION = 20;
const PRODUCT_SELECT =
  "id, slug, title, description, material, care_instructions, set_count, delivery_fee_minor, sort_order, reviews_enabled";
const LATEST_PRODUCTS_LIMIT = 12;

const COLLECTION_SELECT = "id, slug, name, description, sort_order";
const VARIANT_SELECT = "id, product_id, size_code, inner_diameter_mm, price_minor, is_available";

export async function getPublicCollections(): Promise<
  PublicQueryResult<readonly PublicCollection[]>
> {
  if (!isSupabaseServerConfigured()) return { status: "unconfigured" };

  const supabase = await createSupabaseServerClient();
  const { data, count, error } = await supabase
    .from("collections")
    .select(COLLECTION_SELECT, { count: "exact" })
    .eq("status", "published")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true })
    .limit(COLLECTION_QUERY_LIMIT);

  if (error || (count ?? 0) > COLLECTION_QUERY_LIMIT) return { status: "error" };

  const rows = data ?? [];
  const mediaResult = await loadCollectionImages(
    supabase,
    rows.map((row) => row.id),
    1,
  );
  if (mediaResult.status === "error") return { status: "error" };
  const imagesByCollectionId = mediaResult.data;

  const collections = rows.map((row) => ({
    ...toPublicCollection(row),
    images: imagesByCollectionId.get(row.id) ?? [],
  }));

  return { status: "ready", data: collections };
}

export async function getPublicHomeCatalogue(): Promise<PublicQueryResult<PublicHomeCatalogue>> {
  if (!isSupabaseServerConfigured()) return { status: "unconfigured" };

  const supabase = await createSupabaseServerClient();
  const [collections, offers] = await Promise.all([
    getPublicCollections(),
    loadActiveStorefrontOffers(supabase, 12),
  ]);
  if (collections.status !== "ready" || offers.status !== "ready") return { status: "error" };
  return { status: "ready", data: { collections: collections.data, offers: offers.data } };
}

export async function getLatestPublicProducts(
  limit = 8,
): Promise<PublicQueryResult<readonly PublicProduct[]>> {
  if (!isSupabaseServerConfigured()) return { status: "unconfigured" };
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > LATEST_PRODUCTS_LIMIT) {
    return { status: "error" };
  }

  const supabase = await createSupabaseServerClient();
  const [{ data, error }, offersResult] = await Promise.all([
    supabase
      .from("products")
      .select(`${PRODUCT_SELECT}, published_at`)
      .eq("status", "published")
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: true })
      .limit(limit),
    loadActiveStorefrontOffers(supabase, 12),
  ]);

  if (error || offersResult.status !== "ready") return { status: "error" };
  const offers = offersResult.data;
  const result = await loadPublicProducts(supabase, (data ?? []) as ProductRow[], offers, 1);
  if (result.status === "error") return result;

  return {
    status: "ready",
    data: result.data,
  };
}

export async function getPublicCollectionImages(
  collectionId: string,
): Promise<PublicQueryResult<readonly PublicImage[]>> {
  if (!isSupabaseServerConfigured()) return { status: "unconfigured" };
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(collectionId)
  ) {
    return { status: "ready", data: [] };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error, count } = await supabase
    .from("collection_media")
    .select("id, collection_id, storage_path, alt_text, sort_order", { count: "exact" })
    .eq("collection_id", collectionId)
    .eq("status", "published")
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true })
    .limit(COLLECTION_IMAGES_PER_COLLECTION);

  if (error || (count ?? 0) > COLLECTION_IMAGES_PER_COLLECTION) return { status: "error" };
  const images = await signPublicImages(supabase, (data ?? []) as PublicMediaRow[]);
  return images ? { status: "ready", data: images } : { status: "error" };
}

export async function getPublicShopPage(
  filters: CatalogueFilters,
): Promise<PublicQueryResult<PublicShopPage>> {
  if (!isSupabaseServerConfigured()) return { status: "unconfigured" };

  const supabase = await createSupabaseServerClient();
  const [collectionsResult, filterOptionsResult, offersResult] = await Promise.all([
    supabase
      .from("collections")
      .select(COLLECTION_SELECT, { count: "exact" })
      .eq("status", "published")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true })
      .limit(COLLECTION_QUERY_LIMIT),
    supabase
      .from("product_variants")
      .select("size_code, products!inner(status, slug)", { count: "exact" })
      .eq("is_available", true)
      .eq("products.status", "published")
      .order("size_code", { ascending: true, nullsFirst: true })
      .limit(FILTER_OPTION_QUERY_LIMIT),
    loadActiveStorefrontOffers(supabase, 12),
  ]);

  if (
    collectionsResult.error ||
    (collectionsResult.count ?? 0) > COLLECTION_QUERY_LIMIT ||
    filterOptionsResult.error ||
    (filterOptionsResult.count ?? 0) > FILTER_OPTION_QUERY_LIMIT ||
    offersResult.status !== "ready"
  ) {
    return { status: "error" };
  }

  const collectionRows = collectionsResult.data ?? [];
  const collectionMediaResult = await loadCollectionImages(
    supabase,
    collectionRows.map((row) => row.id),
    1,
  );
  if (collectionMediaResult.status === "error") return { status: "error" };
  const collections = collectionRows.map((row) => ({
    ...toPublicCollection(row),
    images: collectionMediaResult.data.get(row.id) ?? [],
  }));
  const filterOptions: CatalogueFilterOptions = {
    sizeCodes: uniqueSorted((filterOptionsResult.data ?? []).flatMap((row) => row.size_code ?? [])),
  };
  const offers = offersResult.data;
  const selectedCollection = filters.collectionSlug
    ? (collections.find((collection) => collection.slug === filters.collectionSlug) ?? null)
    : null;

  if (filters.collectionSlug && !selectedCollection) {
    return {
      status: "ready",
      data: {
        products: [],
        collections,
        filterOptions,
        selectedCollection: null,
        filters,
        totalCount: 0,
        totalPages: 1,
        offers,
      },
    };
  }

  let linkedProductIds: string[] | null = null;
  if (selectedCollection) {
    const { data, count, error } = await supabase
      .from("product_collections")
      .select("product_id", { count: "exact" })
      .eq("collection_id", selectedCollection.id)
      .order("product_id", { ascending: true })
      .limit(MAX_PRODUCTS_PER_COLLECTION);

    if (error || (count ?? 0) > MAX_PRODUCTS_PER_COLLECTION) return { status: "error" };
    linkedProductIds = [...new Set((data ?? []).map((row) => row.product_id))];
    if (linkedProductIds.length === 0) {
      return {
        status: "ready",
        data: {
          products: [],
          collections,
          filterOptions,
          selectedCollection,
          filters,
          totalCount: 0,
          totalPages: 1,
          offers,
        },
      };
    }
  }

  if (filters.sizeCode) {
    const { data, count, error } = await supabase
      .from("product_variants")
      .select("product_id, products!inner(status, slug)", { count: "exact" })
      .eq("is_available", true)
      .eq("products.status", "published")
      .eq("size_code", filters.sizeCode)
      .limit(MAX_VARIANT_FILTER_ROWS);
    if (error || (count ?? 0) > MAX_VARIANT_FILTER_ROWS) return { status: "error" };

    const matchingIds = new Set((data ?? []).map((row) => row.product_id));
    linkedProductIds = linkedProductIds
      ? linkedProductIds.filter((productId) => matchingIds.has(productId))
      : [...matchingIds];

    if (linkedProductIds.length === 0) {
      return {
        status: "ready",
        data: {
          products: [],
          collections,
          filterOptions,
          selectedCollection,
          filters,
          totalCount: 0,
          totalPages: 1,
          offers,
        },
      };
    }
  } else {
    const { data, count, error } = await supabase
      .from("product_variants")
      .select("product_id, products!inner(status, slug)", { count: "exact" })
      .eq("is_available", true)
      .eq("products.status", "published")
      .order("product_id", { ascending: true })
      .limit(MAX_AVAILABLE_VARIANT_ROWS);

    if (error || (count ?? 0) > MAX_AVAILABLE_VARIANT_ROWS) return { status: "error" };
    const availableProductIds = new Set((data ?? []).map((row) => row.product_id));
    linkedProductIds = linkedProductIds
      ? linkedProductIds.filter((productId) => availableProductIds.has(productId))
      : [...availableProductIds];

    if (linkedProductIds.length === 0) {
      return {
        status: "ready",
        data: {
          products: [],
          collections,
          filterOptions,
          selectedCollection,
          filters,
          totalCount: 0,
          totalPages: 1,
          offers,
        },
      };
    }
  }

  const from = (filters.page - 1) * PRODUCTS_PER_PAGE;
  const to = from + PRODUCTS_PER_PAGE - 1;
  let productQuery = supabase
    .from("products")
    .select(PRODUCT_SELECT, { count: "exact" })
    .eq("status", "published");

  if (linkedProductIds) productQuery = productQuery.in("id", linkedProductIds);
  if (filters.search) productQuery = productQuery.ilike("title", `%${filters.search}%`);

  productQuery =
    filters.sort === "name"
      ? productQuery.order("title", { ascending: true })
      : filters.sort === "newest"
        ? productQuery.order("published_at", { ascending: false, nullsFirst: false })
        : productQuery.order("sort_order", { ascending: true }).order("title", { ascending: true });

  const {
    data: productData,
    count,
    error,
  } = await productQuery.order("id", { ascending: true }).range(from, to);
  if (error) return { status: "error" };

  const rows = (productData ?? []) as ProductRow[];
  const productsResult = await loadPublicProducts(supabase, rows, offers, 1);
  if (productsResult.status === "error") return productsResult;

  const totalCount = count ?? 0;
  return {
    status: "ready",
    data: {
      products: productsResult.data,
      collections,
      filterOptions,
      selectedCollection,
      filters,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / PRODUCTS_PER_PAGE)),
      offers,
    },
  };
}

export async function getPublicProductBySlug(
  slug: string,
): Promise<PublicQueryResult<PublicProduct | null>> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { status: "ready", data: null };
  }
  if (!isSupabaseServerConfigured()) return { status: "unconfigured" };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) return { status: "error" };
  if (!data) return { status: "ready", data: null };

  const offersResult = await loadActiveStorefrontOffers(supabase, 12);
  if (offersResult.status !== "ready") return { status: "error" };

  const offers = offersResult.data;
  const productsResult = await loadPublicProducts(supabase, [data as ProductRow], offers);
  if (productsResult.status === "error") return productsResult;

  return { status: "ready", data: productsResult.data[0] ?? null };
}

export async function getRelatedPublicProducts(
  product: PublicProduct,
): Promise<readonly PublicProduct[]> {
  if (!isSupabaseServerConfigured() || !UUID_PATTERN.test(product.id)) return [];
  const supabase = await createSupabaseServerClient();
  const collectionId = product.collections[0]?.id ?? null;
  let result = await supabase.rpc("get_related_product_ids", {
    p_product_id: product.id,
    p_collection_id: collectionId,
  });
  if (result.error) return [];
  if (!result.data?.length && collectionId) {
    result = await supabase.rpc("get_related_product_ids", {
      p_product_id: product.id,
      p_collection_id: null,
    });
  }
  if (result.error || !result.data?.length) return [];
  const ids = result.data.map((row) => row.product_id);
  const [{ data, error }, offers] = await Promise.all([
    supabase
      .from("products")
      .select(PRODUCT_SELECT)
      .in("id", ids)
      .eq("status", "published")
      .order("sort_order")
      .order("title")
      .order("id")
      .limit(4),
    loadActiveStorefrontOffers(supabase, 12),
  ]);
  if (error || offers.status !== "ready") return [];
  const loaded = await loadPublicProducts(supabase, (data ?? []) as ProductRow[], offers.data, 1);
  return loaded.status === "ready" ? loaded.data : [];
}

type PublicProductAssets = {
  variantsByProductId: Map<string, ProductVariant[]>;
  imagesByProductId: Map<string, PublicImage[]>;
};

// Shared bounded asset read; does not load reviews, offers, collections or filter metadata.
async function loadPublicProductAssets(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  productIds: readonly string[],
  imagesPerProduct: number,
): Promise<PublicQueryResult<PublicProductAssets>> {
  if (!productIds.length)
    return {
      status: "ready",
      data: { variantsByProductId: new Map(), imagesByProductId: new Map() },
    };
  const mediaLimit = Math.min(
    PUBLIC_MEDIA_QUERY_LIMIT,
    productIds.length * PRODUCT_IMAGES_PER_PRODUCT,
  );
  const [variantsResult, mediaResult] = await Promise.all([
    supabase
      .from("product_variants")
      .select(VARIANT_SELECT, { count: "exact" })
      .in("product_id", productIds)
      // Public RLS filters active variants; anon cannot SELECT/filter the private is_active column.
      .order("size_code", { ascending: true, nullsFirst: true })
      .limit(1000),
    imagesPerProduct === 1
      ? supabase
          .rpc("get_public_product_covers", { p_product_ids: [...productIds] })
          .then(({ data, error }) => ({ data, error, count: data?.length ?? 0 }))
      : supabase
          .from("product_media")
          .select("id, product_id, storage_path, alt_text, sort_order", { count: "exact" })
          .in("product_id", productIds)
          .eq("media_type", "image")
          .eq("status", "published")
          .order("product_id")
          .order("sort_order")
          .order("id")
          .limit(mediaLimit),
  ]);
  if (
    variantsResult.error ||
    mediaResult.error ||
    (variantsResult.count ?? 0) > 1000 ||
    (mediaResult.count ?? 0) > mediaLimit
  )
    return { status: "error" };
  const mediaRows = takeMediaPerOwner(
    (mediaResult.data ?? []) as PublicMediaRow[],
    (row) => row.product_id,
    imagesPerProduct,
  );
  const signedImages = await signPublicImages(supabase, mediaRows);
  if (!signedImages) return { status: "error" };
  const imagesByProductId = new Map<string, PublicImage[]>();
  const mediaById = new Map(mediaRows.map((row) => [row.id, row]));
  for (const image of signedImages) {
    const productId = mediaById.get(image.id)?.product_id;
    if (!productId) continue;
    const images = imagesByProductId.get(productId) ?? [];
    images.push(image);
    imagesByProductId.set(productId, images);
  }
  const variantsByProductId = new Map<string, ProductVariant[]>();
  for (const row of (variantsResult.data ?? []) as ProductVariantRow[]) {
    const variants = variantsByProductId.get(row.product_id) ?? [];
    variants.push({
      id: row.id,
      sizeCode: row.size_code,
      innerDiameterMm: row.inner_diameter_mm,
      priceMinor: row.price_minor,
      isAvailable: row.is_available,
    });
    variantsByProductId.set(row.product_id, variants);
  }
  return { status: "ready", data: { variantsByProductId, imagesByProductId } };
}

export async function getPublicCartPreviews(productIds: readonly string[]): Promise<
  PublicQueryResult<
    readonly {
      id: string;
      slug: string;
      setCount: number;
      images: readonly PublicImage[];
      variants: readonly ProductVariant[];
    }[]
  >
> {
  if (!isSupabaseServerConfigured()) return { status: "unconfigured" };
  const ids = [...new Set(productIds.filter((id) => UUID_PATTERN.test(id)))].slice(0, 20);
  if (!ids.length) return { status: "ready", data: [] };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("products")
    .select("id, slug, set_count")
    .in("id", ids)
    .eq("status", "published")
    .limit(ids.length);
  if (error) return { status: "error" };
  const rows = data ?? [];
  const assets = await loadPublicProductAssets(
    supabase,
    rows.map((row) => row.id),
    1,
  );
  if (assets.status !== "ready") return { status: "error" };
  return {
    status: "ready",
    data: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      setCount: row.set_count,
      images: assets.data.imagesByProductId.get(row.id) ?? [],
      variants: assets.data.variantsByProductId.get(row.id) ?? [],
    })),
  };
}

async function loadPublicProducts(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  rows: readonly ProductRow[],
  offers: readonly PublicStorefrontOffer[] = [],
  imagesPerProduct = PRODUCT_IMAGES_PER_PRODUCT,
): Promise<PublicProductLoadResult> {
  if (!rows.length) return { status: "ready", data: [] };
  const productIds = rows.map((row) => row.id);
  const reviewIds = rows.filter((row) => row.reviews_enabled).map((row) => row.id);
  const [assets, linksResult, summaries, lowStockResult] = await Promise.all([
    loadPublicProductAssets(supabase, productIds, imagesPerProduct),
    supabase
      .from("product_collections")
      .select("product_id, collection_id", { count: "exact" })
      .in("product_id", productIds)
      .limit(1000),
    reviewIds.length
      ? supabase.rpc("get_public_review_summaries", { p_product_ids: reviewIds })
      : Promise.resolve({ data: [], error: null }),
    supabase.rpc("get_public_low_stock_variants", { p_product_ids: productIds }),
  ]);
  // A failed aggregate is not a truthful zero-rating result.
  if (
    assets.status !== "ready" ||
    linksResult.error ||
    (linksResult.count ?? 0) > 1000 ||
    summaries.error
  )
    return { status: "error" };
  const links = (linksResult.data ?? []) as ProductCollectionRow[];
  const collectionIds = [...new Set(links.map((link) => link.collection_id))];
  const collections = collectionIds.length
    ? await supabase
        .from("collections")
        .select(COLLECTION_SELECT, { count: "exact" })
        .in("id", collectionIds)
        .eq("status", "published")
        .order("sort_order")
        .limit(COLLECTION_QUERY_LIMIT)
    : null;
  if (collections?.error || (collections?.count ?? 0) > COLLECTION_QUERY_LIMIT)
    return { status: "error" };
  const collectionById = new Map(
    (collections?.data ?? []).map((row) => [row.id, toPublicCollection(row as CollectionRow)]),
  );
  const collectionsByProductId = new Map<string, PublicCollection[]>();
  for (const link of links) {
    const collection = collectionById.get(link.collection_id);
    if (!collection) continue;
    const current = collectionsByProductId.get(link.product_id) ?? [];
    current.push(collection);
    collectionsByProductId.set(link.product_id, current);
  }
  const reviewSummary = new Map((summaries.data ?? []).map((row) => [row.product_id, row]));
  const lowStockByProductId = new Map<string, LowStockRow[]>();
  if (!lowStockResult.error)
    for (const row of (lowStockResult.data ?? []) as LowStockRow[]) {
      const current = lowStockByProductId.get(row.product_id) ?? [];
      current.push(row);
      lowStockByProductId.set(row.product_id, current);
    }
  return {
    status: "ready",
    data: rows.map((row) => {
      const productCollections = collectionsByProductId.get(row.id) ?? [];
      const summary = reviewSummary.get(row.id);
      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        description: row.description,
        material: row.material,
        careInstructions: row.care_instructions,
        setCount: row.set_count,
        deliveryFeeMinor: row.delivery_fee_minor,
        reviewsEnabled: row.reviews_enabled,
        averageRating: Number(summary?.average_rating ?? 0),
        reviewCount: Number(summary?.review_count ?? 0),
        lowStockVariants: (lowStockByProductId.get(row.id) ?? []).map((variant) => ({
          variantId: variant.variant_id,
          sizeCode: variant.size_code,
          availableSets: variant.available_quantity,
        })),
        sortOrder: row.sort_order,
        images: assets.data.imagesByProductId.get(row.id) ?? [],
        variants: assets.data.variantsByProductId.get(row.id) ?? [],
        collections: productCollections,
        offers: offers.filter(
          (offer) =>
            (offer.targetType === "product" && offer.targetSlug === row.slug) ||
            (offer.targetType === "collection" &&
              productCollections.some((collection) => collection.slug === offer.targetSlug)),
        ),
      };
    }),
  };
}

async function loadActiveStorefrontOffers(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  limit: number,
): Promise<ActiveOffersResult> {
  const { data, error } = await supabase.rpc("get_active_storefront_offers", { p_limit: limit });
  if (error) return { status: "error" };

  const offers = (data ?? []).map(toPublicStorefrontOffer);
  if (offers.length === 0) return { status: "ready", data: offers };

  const {
    data: mediaData,
    error: mediaError,
    count,
  } = await supabase
    .from("offer_media")
    .select("id, offer_id, storage_path, alt_text, sort_order", { count: "exact" })
    .in(
      "offer_id",
      offers.map((offer) => offer.id),
    )
    .eq("status", "published")
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true })
    .limit(offers.length);
  if (mediaError || (count ?? 0) > offers.length) return { status: "error" };

  const mediaRows = (mediaData ?? []) as PublicMediaRow[];
  const signedImages = await signPublicImages(supabase, mediaRows);
  if (!signedImages) return { status: "error" };
  const imageByOfferId = new Map(
    mediaRows.map((row, index) => [row.offer_id, signedImages[index] ?? null]),
  );

  return {
    status: "ready",
    data: offers.map((offer) => ({ ...offer, bannerImage: imageByOfferId.get(offer.id) ?? null })),
  };
}

function toPublicStorefrontOffer(row: ActiveOfferRow): PublicStorefrontOffer {
  return {
    id: row.id,
    name: row.name,
    targetType: row.target_type === "collection" ? "collection" : "product",
    targetName: row.target_name,
    targetSlug: row.target_slug,
    minimumSets: row.minimum_sets,
    discountBasisPoints: row.discount_basis_points,
    endsAt: row.ends_at,
    bannerImage: null,
  };
}

function toPublicCollection(row: CollectionRow): PublicCollection {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    sortOrder: row.sort_order,
    images: [],
  };
}

async function loadCollectionImages(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  collectionIds: readonly string[],
  imagesPerCollection = COLLECTION_IMAGES_PER_COLLECTION,
): Promise<{ status: "ready"; data: Map<string, PublicImage[]> } | { status: "error" }> {
  if (collectionIds.length === 0) return { status: "ready", data: new Map() };
  const mediaLimit = Math.min(
    PUBLIC_MEDIA_QUERY_LIMIT,
    collectionIds.length * COLLECTION_IMAGES_PER_COLLECTION,
  );
  const { data, error, count } = await supabase
    .from("collection_media")
    .select("id, collection_id, storage_path, alt_text, sort_order", { count: "exact" })
    .in("collection_id", [...collectionIds])
    .eq("status", "published")
    .order("collection_id", { ascending: true })
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true })
    .limit(mediaLimit);
  if (error || (count ?? 0) > mediaLimit) return { status: "error" };

  const rows = takeMediaPerOwner(
    (data ?? []) as PublicMediaRow[],
    (row) => row.collection_id,
    imagesPerCollection,
  );
  const images = await signPublicImages(supabase, rows);
  if (!images) return { status: "error" };
  const imagesById = new Map(images.map((image) => [image.id, image]));
  const grouped = new Map<string, PublicImage[]>();
  for (const row of rows) {
    if (!row.collection_id) continue;
    const image = imagesById.get(row.id);
    if (!image) continue;
    const current = grouped.get(row.collection_id) ?? [];
    current.push(image);
    grouped.set(row.collection_id, current);
  }
  return { status: "ready", data: grouped };
}

function takeMediaPerOwner(
  rows: readonly PublicMediaRow[],
  getOwnerId: (row: PublicMediaRow) => string | undefined,
  limitPerOwner: number,
): PublicMediaRow[] {
  const counts = new Map<string, number>();

  return rows.filter((row) => {
    const ownerId = getOwnerId(row);
    if (!ownerId) return false;
    const count = counts.get(ownerId) ?? 0;
    if (count >= limitPerOwner) return false;
    counts.set(ownerId, count + 1);
    return true;
  });
}

const reusePublishedMediaUrls = createPublishedMediaUrlCache();

export async function signPublicImages(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  rows: readonly PublicMediaRow[],
): Promise<PublicImage[] | null> {
  if (rows.length === 0) return [];
  // Current published rows are always re-read above; only the one-hour image URL is reused.
  const urls = await reusePublishedMediaUrls(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    rows.map((row) => row.storage_path),
    async (paths) => {
      const { data, error } = await supabase.storage
        .from("product-media")
        .createSignedUrls(paths, 3_600);
      return error || !data ? null : data.map((item) => (item.error ? null : item.signedUrl));
    },
  );
  if (!urls) return null;

  const images: PublicImage[] = [];
  for (const [index, row] of rows.entries()) {
    const signedUrl = urls[index];
    if (!signedUrl) return null;
    images.push({ id: row.id, url: signedUrl, altText: row.alt_text, sortOrder: row.sort_order });
  }
  return images;
}

function uniqueSorted(values: readonly string[]): string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}
