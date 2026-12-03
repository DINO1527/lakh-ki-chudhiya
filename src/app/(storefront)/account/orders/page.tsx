import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AccountShell } from "@/features/customers/components/account-shell";
import { AccountLoadError } from "@/features/customers/components/account-feedback";
import { orderFilter, orderPage, orderHistoryHref } from "@/features/customers/domain/account";

import { requireCustomer } from "@/features/customers/server/access";
import { CustomerOrderCard } from "@/features/orders/components/customer-order-card";
import { logAdminQueryFailure } from "@/features/admin/server/action-logger";
import { getOrderReviewReminders } from "@/features/customers/server/order-reviews";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your orders | Lacora",
  robots: { index: false },
};

type SearchParams = Record<string, string | string[] | undefined>;

export default async function AccountOrdersPage({
  searchParams,
}: Readonly<{ searchParams: Promise<SearchParams> }>) {
  const [{ supabase, user }, params] = await Promise.all([
    requireCustomer("/account/orders"),
    searchParams,
  ]);
  const filter = orderFilter(first(params.filter));
  const page = orderPage(first(params.page));
  const pageSize = 10;
  let query = supabase
    .from("orders")
    .select(
      "id, reference, subtotal_minor, delivery_fee_minor, total_minor, status, payment_status, created_at",
      { count: "exact" },
    )
    .eq("customer_id", user.id);
  if (filter === "active")
    query = query.in("status", [
      "pending_confirmation",
      "confirmed",
      "processing",
      "packed",
      "dispatched",
      "delivery_failed",
    ]);
  if (filter === "delivered") query = query.eq("status", "delivered");
  if (filter === "closed") query = query.eq("status", "cancelled");
  const ordersResult = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  const pages = Math.max(1, Math.ceil((ordersResult.count ?? 0) / pageSize));
  if (!ordersResult.error && page > pages) redirect(orderHistoryHref(filter, pages));

  if (ordersResult.error)
    logAdminQueryFailure("loadCustomerOrders", "orders", ordersResult.error.code);

  const currentOrderIds = (ordersResult.data ?? []).map((order) => order.id);
  const itemsResult = currentOrderIds.length
    ? await supabase
        .from("order_items")
        .select("id, order_id, variant_id, product_title, variant_label, quantity")
        .in("order_id", currentOrderIds)
        .limit(500)
    : { data: [], error: null };
  if (itemsResult.error)
    logAdminQueryFailure("loadDeliveredOrderItems", "order_items", itemsResult.error.code);

  const items = itemsResult.data ?? [];
  const reminders = await getOrderReviewReminders(
    (ordersResult.data ?? [])
      .filter((order) => order.status === "delivered")
      .map((order) => order.id),
  );
  const reminderCounts = new Map(reminders.reminders.map((order) => [order.id, order.count]));
  const orderItemsByOrder = new Map<string, typeof items>();
  for (const item of items) {
    const current = orderItemsByOrder.get(item.order_id) ?? [];
    current.push(item);
    orderItemsByOrder.set(item.order_id, current);
  }

  return (
    <AccountShell
      active="orders"
      title="Order history"
      description="Follow every order, from your first choice to your doorstep."
    >
      <nav className="account-order-filters" aria-label="Filter order history">
        {(
          [
            { key: "all", label: "All" },
            { key: "active", label: "In progress" },
            { key: "delivered", label: "Delivered" },
            { key: "closed", label: "Cancelled" },
          ] as const
        ).map((item) => (
          <Link
            aria-current={filter === item.key ? "page" : undefined}
            key={item.key}
            href={orderHistoryHref(item.key)}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {!ordersResult.error && (
        <p className="account-result-count">
          {ordersResult.count ?? 0} {(ordersResult.count ?? 0) === 1 ? "order" : "orders"}
          {filter !== "all" ? " in this view" : " in your account"}
        </p>
      )}
      {ordersResult.error ? (
        <AccountLoadError message="We couldn’t load your orders. Your saved orders are safe; please try again." />
      ) : ordersResult.data && ordersResult.data.length > 0 ? (
        <div className="order-list account-order-list">
          {ordersResult.data.map((order) => (
            <CustomerOrderCard
              key={order.id}
              order={order}
              href={`/order/${order.reference}?from=account&returnTo=${encodeURIComponent(orderHistoryHref(filter, page))}`}
              items={orderItemsByOrder.get(order.id) ?? []}
              itemsUnavailable={Boolean(itemsResult.error)}
              awaitingReviews={reminderCounts.get(order.id) ?? 0}
            />
          ))}
        </div>
      ) : (
        <section className="cart-empty">
          <span aria-hidden="true" className="cart-empty__mark">
            L
          </span>
          <h2>{filter === "all" ? "Your first order awaits" : "No orders in this view"}</h2>
          <p>
            {filter === "all"
              ? "When you place an order, you can follow it and find its details here."
              : "Try All orders to see your complete history."}
          </p>
          {filter !== "all" && (
            <Link className="account-text-link" href="/account/orders">
              View all orders
            </Link>
          )}
          <Link className="button button--primary" href="/shop">
            Explore the shop
          </Link>
        </section>
      )}
      {reminders.status === "error" && (
        <AccountLoadError message="Review reminders are unavailable. Open a delivered order to check its reviews." />
      )}
      {!ordersResult.error && pages > 1 && (
        <nav aria-label="Order history pages" className="account-pagination">
          {page > 1 ? (
            <Link href={orderHistoryHref(filter, page - 1)}>
              <ChevronLeft aria-hidden="true" size={16} />
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={orderHistoryHref(filter, page + 1)}>
              Next
              <ChevronRight aria-hidden="true" size={16} />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </AccountShell>
  );
}

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}
