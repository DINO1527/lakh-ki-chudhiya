import "server-only";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { awaitingReviewCount, type ReviewItem } from "../domain/product-review";

export type OrderReviewsResult =
  | { status: "ready"; items: ReviewItem[] }
  | { status: "signin" | "ineligible" | "error" };
export async function getOrderReviewOptions(orderId: string): Promise<OrderReviewsResult> {
  if (!isSupabaseServerConfigured()) return { status: "error" };
  try {
    const supabase = await createSupabaseServerClient();
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (!auth.user)
      return {
        status: authError && authError.name !== "AuthSessionMissingError" ? "error" : "signin",
      };
    if (authError) return { status: "error" };
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("id, status")
      .eq("id", orderId)
      .eq("customer_id", auth.user.id)
      .maybeSingle();
    if (orderError) return { status: "error" };
    if (!order || order.status !== "delivered") return { status: "ineligible" };
    const result = await loadOrderReviewItems(supabase, auth.user.id, [orderId]);
    const items = result?.get(orderId);
    if (!items?.length) return { status: "error" };
    return { status: "ready", items };
  } catch {
    return { status: "error" };
  }
}

/** Recomputed from verified delivery and review state; never stored as a separate notification. */
export async function getOrderReviewReminders(orderIds?: readonly string[]) {
  if (!isSupabaseServerConfigured()) return { status: "error" as const, reminders: [] };
  try {
    const supabase = await createSupabaseServerClient();
    const { data: auth, error } = await supabase.auth.getUser();
    if (error || !auth.user) return { status: "error" as const, reminders: [] };
    if (orderIds && !orderIds.length) return { status: "ready" as const, reminders: [] };
    let query = supabase
      .from("orders")
      .select("id, reference")
      .eq("customer_id", auth.user.id)
      .eq("status", "delivered");
    if (orderIds) query = query.in("id", [...orderIds].slice(0, 20));
    const orders = await query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(20);
    if (orders.error) return { status: "error" as const, reminders: [] };
    if (!orders.data?.length) return { status: "ready" as const, reminders: [] };
    const items = await loadOrderReviewItems(
      supabase,
      auth.user.id,
      orders.data.map((order) => order.id),
    );
    if (!items) return { status: "error" as const, reminders: [] };
    return {
      status: "ready" as const,
      reminders: orders.data.flatMap((order) => {
        const count = awaitingReviewCount(items.get(order.id) ?? []);
        return count ? [{ id: order.id, reference: order.reference, count }] : [];
      }),
    };
  } catch {
    return { status: "error" as const, reminders: [] };
  }
}

async function loadOrderReviewItems(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string,
  orderIds: string[],
): Promise<Map<string, ReviewItem[]> | null> {
  const [items, reviews] = await Promise.all([
    supabase
      .from("order_items")
      .select("id, order_id, variant_id, product_title, variant_label, quantity")
      .in("order_id", orderIds)
      .order("id", { ascending: true }),
    supabase
      .from("product_reviews")
      .select("order_item_id, rating, comment, status")
      .in("order_id", orderIds)
      .eq("user_id", userId),
  ]);
  if (items.error || reviews.error) return null;
  if (!items.data?.length) return new Map();
  const variantIds = [...new Set(items.data.map((item) => item.variant_id))];
  const variants = await supabase
    .from("product_variants")
    .select("id, product_id")
    .in("id", variantIds);
  if (variants.error) return null;
  const productIds = [...new Set((variants.data ?? []).map((variant) => variant.product_id))];
  const products = productIds.length
    ? await supabase.from("products").select("id, status, reviews_enabled").in("id", productIds)
    : { data: [], error: null };
  if (products.error) return null;
  const variantProducts = new Map(
    (variants.data ?? []).map((variant) => [variant.id, variant.product_id]),
  );
  const productMap = new Map((products.data ?? []).map((product) => [product.id, product]));
  const reviewMap = new Map((reviews.data ?? []).map((review) => [review.order_item_id, review]));
  const byOrder = new Map<string, ReviewItem[]>();
  for (const item of items.data) {
    const productId = variantProducts.get(item.variant_id);
    const product = productId ? productMap.get(productId) : undefined;
    const review = reviewMap.get(item.id);
    const mapped: ReviewItem = {
      id: item.id,
      title: item.product_title,
      variant: item.variant_label,
      quantity: item.quantity,
      canReview: product?.status === "published" && product.reviews_enabled,
      review: review
        ? { rating: review.rating, comment: review.comment, status: review.status }
        : undefined,
    };
    const group = byOrder.get(item.order_id) ?? [];
    group.push(mapped);
    byOrder.set(item.order_id, group);
  }
  return byOrder;
}
