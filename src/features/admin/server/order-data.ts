import "server-only";
import type { adminOrderStatuses } from "../domain/order-workflow";
import { requireStaff } from "./access";
import { logAdminQueryFailure } from "./action-logger";

const PAGE_SIZE = 20;

export async function getAdminOrders({
  page,
  search,
  status,
}: Readonly<{ page: number; search: string; status?: (typeof adminOrderStatuses)[number] }>) {
  const { supabase, role } = await requireStaff();
  let query = supabase
    .from("orders")
    .select(
      "id, reference, customer_id, customer_name, customer_email, customer_phone, delivery_address, district_name_snapshot, shipment_weight_grams, base_delivery_fee_minor, cod_fee_minor, additional_delivery_review, delivery_city, delivery_postal_code, delivery_note, subtotal_minor, discount_minor, delivery_fee_minor, total_minor, status, payment_status, payment_method, offer_name_snapshot, offer_discount_basis_points, payment_refunded_at, created_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (search) query = query.ilike("reference", `%${search}%`);
  if (status) query = query.eq("status", status);
  const {
    data: orders,
    error,
    count,
  } = await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) {
    logAdminQueryFailure("loadOrders", "orders", error.code);
    return { status: "error", role, orders: [], total: 0 } as const;
  }
  if (!orders || orders.length === 0)
    return { status: "ready", role, orders: [], total: count ?? 0 } as const;

  const orderIds = orders.map((order) => order.id);
  const cardIds = orders
    .filter((order) => order.payment_method === "card")
    .map((order) => order.id);
  const attemptsResult = cardIds.length
    ? await supabase
        .from("card_payment_attempts")
        .select("id, order_id, amount_minor, mode, state, provider_payment_id, created_at")
        .in("order_id", cardIds)
        .order("created_at", { ascending: false })
        .limit(100)
    : { data: [], error: null };
  if (attemptsResult.error)
    logAdminQueryFailure("loadCardAttempts", "card_payment_attempts", attemptsResult.error.code);
  const { data: items, error: itemError } = await supabase
    .from("order_items")
    .select(
      "id, order_id, product_title, sku, variant_label, unit_price_minor, quantity, set_count_snapshot, line_total_minor",
    )
    .in("order_id", orderIds)
    .order("id", { ascending: true });
  if (itemError) {
    logAdminQueryFailure("loadOrderItems", "order_items", itemError.code);
    return { status: "error", orders: [], total: 0 } as const;
  }

  const { data: inspections, error: inspectionError } = await supabase
    .from("return_inspections")
    .select("order_item_id, sellable_quantity, damaged_quantity, missing_quantity")
    .in(
      "order_item_id",
      (items ?? []).map((item) => item.id),
    );
  if (inspectionError) {
    logAdminQueryFailure("loadReturnInspections", "return_inspections", inspectionError.code);
    return { status: "error", role, orders: [], total: 0 } as const;
  }
  const inspectionByItem = new Map(
    (inspections ?? []).map((inspection) => [inspection.order_item_id, inspection]),
  );
  const itemsByOrder = new Map<string, typeof items>();
  for (const item of items ?? []) {
    const current = itemsByOrder.get(item.order_id) ?? [];
    current.push(item);
    itemsByOrder.set(item.order_id, current);
  }
  return {
    status: "ready",
    role,
    orders: orders.map((order) => ({
      ...order,
      paymentAttempts: (attemptsResult.data ?? []).filter(
        (attempt) => attempt.order_id === order.id,
      ),
      paymentAttemptsUnavailable: Boolean(attemptsResult.error),
      items: (itemsByOrder.get(order.id) ?? []).map((item) => ({
        ...item,
        inspection: inspectionByItem.get(item.id),
      })),
    })),
    total: count ?? 0,
  } as const;
}
