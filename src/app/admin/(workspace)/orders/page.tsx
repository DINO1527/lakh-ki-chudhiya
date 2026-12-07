import { paymentMethodLabel } from "@/features/payments/domain/payment";
import { closeUnchargedCardAttempt } from "@/features/admin/server/card-reconciliation-actions";
import { AdminOrderReturnFields } from "@/features/admin/components/admin-order-return-fields";
import type { Metadata } from "next";
import { AdminReturnInspection } from "@/features/admin/components/admin-return-inspection";
import { AdminOrderWorkflow } from "@/features/admin/components/admin-order-workflow";
import { adminOrderStatuses } from "@/features/admin/domain/order-workflow";
import { AdminDialog } from "@/features/admin/components/admin-dialog";
import { AdminNotice, AdminPageHeader } from "@/features/admin/components/admin-ui";
import { AdminSubmitButton } from "@/features/admin/components/admin-submit-button";
import { ConfirmButton } from "@/features/admin/components/confirm-button";
import { AdminPagination } from "@/features/admin/components/admin-pagination";
import { AdminSearchForm } from "@/features/admin/components/admin-search-form";
import { formatLkrPrice } from "@/features/products/domain/product-variant";
import {
  markOrderDeliveryFailed,
  recordOrderPayment,
  recordOrderRefund,
  setOrderDeliveryFee,
} from "@/features/admin/server/order-actions";
import { getAdminOrders } from "@/features/admin/server/order-data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Orders" };
const PAGE_SIZE = 20;

export default async function AdminOrdersPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  const params = await searchParams;
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const pageNumber = rawPage && /^[0-9]{1,5}$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  const rawSearch = Array.isArray(params.q) ? params.q[0] : params.q;
  const search = (rawSearch ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 32);
  const status = adminOrderStatuses.find((status) => status === params.status);
  const result = await getAdminOrders({ page: pageNumber, search, status });
  return (
    <div className="admin-page-stack">
      <AdminPageHeader eyebrow="Commerce" title="Orders" />
      {params.saved ? <AdminNotice tone="success">Order updated.</AdminNotice> : null}
      {params.error ? (
        <AdminNotice tone="error">
          {params.error === "reconcile"
            ? "Payment attempt could not be closed. Verify no charge with PayHere, wait at least 30 minutes, then reload the order before retrying."
            : params.error === "database_update"
              ? "This action needs the latest database migration. Nothing was saved."
              : params.error === "stale"
                ? "This order changed. Review its current status and retry."
                : "Could not save. Check stock, payment, delivery fee or return quantities."}
        </AdminNotice>
      ) : null}
      <section aria-label="Search orders" className="admin-panel">
        <AdminSearchForm
          action="/admin/orders"
          label="Search by order reference"
          placeholder="For example, LKC-000001"
          query={search}
          hasFilters={Boolean(status)}
        >
          <label className="admin-field admin-field--compact">
            <span>Status</span>
            <select name="status" defaultValue={status ?? ""}>
              <option value="">All orders</option>
              {adminOrderStatuses.map((value) => (
                <option key={value} value={value}>
                  {formatStatus(value)}
                </option>
              ))}
            </select>
          </label>
        </AdminSearchForm>
      </section>
      {result.status === "error" ? (
        <AdminNotice tone="error">Orders could not be loaded.</AdminNotice>
      ) : result.orders.length === 0 ? (
        <section className="admin-empty-state">
          <h2>{search ? "No matching orders" : "No order requests yet"}</h2>
          <p>
            {search
              ? "Check the reference and try again."
              : "Saved UAT and customer orders will appear here. Cart additions do not create orders or reserve stock."}
          </p>
        </section>
      ) : (
        <>
          <div className="admin-order-list">
            {result.orders.map((order) => (
              <article className="admin-order-card" key={order.id}>
                <header className="admin-order-card__header">
                  <div>
                    <p className="admin-eyebrow">{order.reference}</p>
                    <h2>{order.customer_name}</h2>
                    <p>
                      {formatDate(order.created_at)} · {formatStatus(order.status)} ·{" "}
                      {formatStatus(order.payment_status)}
                    </p>
                  </div>
                  <div className="admin-order-card__amount">
                    <strong>
                      {order.total_minor === null
                        ? `${formatLkrPrice(order.subtotal_minor)} + delivery`
                        : formatLkrPrice(order.total_minor)}
                    </strong>
                    <span>{order.customer_id ? "Account order" : "Guest order"}</span>
                  </div>
                </header>

                <details className="admin-order-details">
                  <summary>Items & delivery</summary>
                  <div className="admin-order-card__details">
                    <section>
                      <h3>Items</h3>
                      <ul>
                        {order.items.map((item) => (
                          <li key={item.id}>
                            {item.product_title} · {item.variant_label} · {item.quantity} ×{" "}
                            {formatLkrPrice(item.unit_price_minor)}
                            {` · ${item.set_count_snapshot} bangles per set`}
                          </li>
                        ))}
                      </ul>
                    </section>
                    <section>
                      <h3>Delivery contact</h3>
                      <p>
                        {order.customer_phone}
                        {order.customer_email ? ` · ${order.customer_email}` : ""}
                      </p>
                      <p>
                        {order.delivery_address}, {order.delivery_city}{" "}
                        {order.district_name_snapshot}
                        {order.delivery_postal_code ? ` ${order.delivery_postal_code}` : ""}
                      </p>
                      {order.delivery_note && <p>Note: {order.delivery_note}</p>}
                    </section>
                  </div>

                  <dl className="order-admin-summary">
                    <div>
                      <span>Items</span>
                      <strong>{formatLkrPrice(order.subtotal_minor)}</strong>
                    </div>
                    {order.discount_minor > 0 ? (
                      <div>
                        <span>{order.offer_name_snapshot ?? "Offer"}</span>
                        <strong>−{formatLkrPrice(order.discount_minor)}</strong>
                      </div>
                    ) : null}
                    <div>
                      <span>Delivery</span>
                      <strong>
                        {order.delivery_fee_minor === null
                          ? "Not set"
                          : order.delivery_fee_minor === 0
                            ? "Free"
                            : formatLkrPrice(order.delivery_fee_minor)}
                      </strong>
                    </div>
                    <div>
                      <span>Total</span>
                      <strong>
                        {order.total_minor === null
                          ? "Needs delivery fee"
                          : formatLkrPrice(order.total_minor)}
                      </strong>
                    </div>
                    <div>
                      <span>Payment choice</span>
                      <strong>
                        {paymentMethodLabel(order.payment_method)} ·{" "}
                        {formatStatus(order.payment_status)}
                      </strong>
                    </div>
                  </dl>
                  {order.payment_method === "card" && (
                    <div>
                      <h3>Card payment attempts</h3>
                      {order.paymentAttemptsUnavailable ? (
                        <p role="alert">
                          Payment attempts could not be loaded. Reload before taking payment action.
                        </p>
                      ) : order.paymentAttempts.length === 0 ? (
                        <p>No card payment has been started.</p>
                      ) : (
                        <ul>
                          {order.paymentAttempts.map((attempt) => (
                            <li key={attempt.id}>
                              {attempt.mode} · {formatStatus(attempt.state)} ·{" "}
                              {formatLkrPrice(attempt.amount_minor)} · Provider reference:{" "}
                              {attempt.provider_payment_id ?? "awaiting notification"}
                              {attempt.state === "review" && (
                                <strong>
                                  {" "}
                                  · Reconcile with PayHere before fulfilment or refund.
                                </strong>
                              )}
                              {result.role === "owner" && attempt.state === "pending" && (
                                <AdminDialog
                                  title="Close an uncharged attempt"
                                  triggerLabel="Resolve abandoned payment"
                                  description="Only after PayHere confirms no payment was collected. Pending attempts must be at least 30 minutes old. This cannot mark a card paid."
                                >
                                  <form action={closeUnchargedCardAttempt} className="admin-form">
                                    <AdminOrderReturnFields />
                                    <input type="hidden" name="attempt_id" value={attempt.id} />
                                    <label className="admin-field">
                                      <span>Provider check reference and reason</span>
                                      <input name="reason" required maxLength={400} />
                                    </label>
                                    <label className="admin-checkbox">
                                      <input type="checkbox" name="provider_checked" required />
                                      <span>
                                        I verified with PayHere that this attempt was not charged.
                                      </span>
                                    </label>
                                    <ConfirmButton
                                      className="admin-button admin-button--danger"
                                      formAction={closeUnchargedCardAttempt}
                                      message="Close this attempt as uncharged after checking the provider?"
                                    >
                                      Close uncharged attempt
                                    </ConfirmButton>
                                  </form>
                                </AdminDialog>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </details>

                {
                  <div className="admin-order-card__controls">
                    <AdminOrderWorkflow
                      key={order.status}
                      id={order.id}
                      reference={order.reference}
                      status={order.status}
                      canCancel={
                        order.payment_status !== "paid" && order.payment_status !== "pending"
                      }
                    />
                    {order.status === "dispatched" ? (
                      <AdminDialog
                        description="Record a failed delivery attempt with the carrier or customer reason."
                        eyebrow="Order action"
                        title={`Delivery issue · ${order.reference}`}
                        triggerLabel="Delivery issue"
                      >
                        <form action={markOrderDeliveryFailed} className="admin-order-action">
                          <input name="order_id" type="hidden" value={order.id} />
                          <AdminOrderReturnFields />
                          <label>
                            Delivery failure reason
                            <input maxLength={500} name="reason" required />
                          </label>
                          <AdminSubmitButton>Mark delivery failed</AdminSubmitButton>
                        </form>
                      </AdminDialog>
                    ) : null}
                    {["pending_confirmation", "confirmed", "processing", "packed"].includes(
                      order.status,
                    ) && (
                      <AdminDialog
                        description={
                          order.base_delivery_fee_minor !== null
                            ? "Confirm any extra charge for this shipment."
                            : "Set the agreed delivery charge."
                        }
                        eyebrow="Order action"
                        title={`Set delivery · ${order.reference}`}
                        triggerLabel="Delivery fee"
                      >
                        <form
                          action={setOrderDeliveryFee}
                          className="admin-order-action admin-order-action--fee"
                        >
                          <input name="order_id" type="hidden" value={order.id} />
                          <AdminOrderReturnFields />
                          <label>
                            {order.base_delivery_fee_minor !== null
                              ? "Additional delivery fee (LKR)"
                              : "Delivery fee (LKR)"}
                            <input
                              defaultValue={
                                order.base_delivery_fee_minor !== null
                                  ? (
                                      Math.max(
                                        0,
                                        (order.delivery_fee_minor ?? 0) -
                                          order.base_delivery_fee_minor -
                                          order.cod_fee_minor,
                                      ) / 100
                                    ).toFixed(2)
                                  : order.delivery_fee_minor === null
                                    ? ""
                                    : (order.delivery_fee_minor / 100).toFixed(2)
                              }
                              inputMode="decimal"
                              maxLength={14}
                              min="0"
                              name="delivery_fee"
                              placeholder="0.00"
                              required
                              step="0.01"
                              type="number"
                            />
                          </label>
                          <label>
                            Reason
                            <input
                              maxLength={500}
                              name="reason"
                              placeholder="Delivery quote confirmed"
                              required
                            />
                          </label>
                          <input
                            type="hidden"
                            name="district_order"
                            value={order.base_delivery_fee_minor !== null ? "1" : "0"}
                          />
                          {order.base_delivery_fee_minor !== null && (
                            <p>
                              Base delivery {formatLkrPrice(order.base_delivery_fee_minor)} · COD{" "}
                              {formatLkrPrice(order.cod_fee_minor)} · Weight{" "}
                              {order.shipment_weight_grams} g. Enter only the additional delivery
                              fee above. Save zero to confirm no extra charge.
                            </p>
                          )}
                          <AdminSubmitButton>
                            Save delivery fee / finish weight review
                          </AdminSubmitButton>
                        </form>
                      </AdminDialog>
                    )}
                    {order.payment_method !== "card" &&
                    order.payment_status !== "paid" &&
                    order.payment_status !== "refunded" &&
                    order.status !== "pending_confirmation" &&
                    order.status !== "cancelled" &&
                    order.total_minor !== null ? (
                      <AdminDialog
                        description="This records a payment already received outside this application."
                        eyebrow="Order action"
                        title={`Record payment · ${order.reference}`}
                        triggerLabel="Record payment"
                      >
                        <form action={recordOrderPayment} className="admin-order-action">
                          <input name="order_id" type="hidden" value={order.id} />
                          <AdminOrderReturnFields />
                          <label>
                            Amount received (LKR)
                            <input
                              defaultValue={(order.total_minor / 100).toFixed(2)}
                              inputMode="decimal"
                              min="0.01"
                              name="amount_lkr"
                              required
                              step="0.01"
                              type="number"
                            />
                          </label>
                          <label>
                            Receipt or collection note
                            <input maxLength={200} name="reference" required />
                          </label>
                          <ConfirmButton
                            className="admin-button admin-button--primary"
                            formAction={recordOrderPayment}
                            message="Record this amount as received for the order?"
                          >
                            Review payment record
                          </ConfirmButton>
                        </form>
                      </AdminDialog>
                    ) : null}
                    {result.role === "owner" &&
                    order.payment_status === "paid" &&
                    order.total_minor !== null ? (
                      <AdminDialog
                        description="This records a full refund already issued outside this application."
                        eyebrow="Order action"
                        title={`Record refund · ${order.reference}`}
                        triggerLabel="Refund"
                      >
                        <form action={recordOrderRefund} className="admin-order-action">
                          <input name="order_id" type="hidden" value={order.id} />
                          <AdminOrderReturnFields />
                          <label>
                            Full refund (LKR)
                            <input
                              defaultValue={(order.total_minor / 100).toFixed(2)}
                              inputMode="decimal"
                              min="0.01"
                              name="amount_lkr"
                              required
                              step="0.01"
                              type="number"
                            />
                          </label>
                          <label>
                            Refund reference and reason
                            <input maxLength={500} name="note" required />
                          </label>
                          <ConfirmButton
                            className="admin-button admin-button--danger"
                            formAction={recordOrderRefund}
                            message="Record a full refund for this order?"
                          >
                            Review refund record
                          </ConfirmButton>
                        </form>
                      </AdminDialog>
                    ) : null}
                  </div>
                }
                {order.status === "delivery_failed" || order.status === "delivered" ? (
                  <section aria-label="Inspect returned sets" className="return-inspection">
                    <h3>Inspect returned stock</h3>
                    <p>
                      Only sellable sets are added back to stock. Damaged or missing sets remain
                      unavailable.
                    </p>
                    {order.items.map((item) =>
                      item.inspection ? (
                        <p key={item.id} className="admin-stock-preview">
                          {item.product_title} · {item.variant_label}:{" "}
                          {item.inspection.sellable_quantity} restocked ·{" "}
                          {item.inspection.damaged_quantity} damaged ·{" "}
                          {item.inspection.missing_quantity} missing
                        </p>
                      ) : (
                        <AdminDialog
                          description="Only the quantity marked sellable will return to available stock. Damaged or missing sets stay unavailable."
                          eyebrow="Return inspection"
                          key={item.id}
                          title={`${item.product_title} · ${item.variant_label}`}
                          triggerLabel={`Inspect ${item.variant_label}`}
                        >
                          <AdminReturnInspection
                            orderId={order.id}
                            itemId={item.id}
                            quantity={item.quantity}
                            idempotencyKey={crypto.randomUUID()}
                          />
                        </AdminDialog>
                      ),
                    )}
                  </section>
                ) : null}
              </article>
            ))}
          </div>
          <AdminPagination
            action="/admin/orders"
            itemLabel="orders"
            page={pageNumber}
            pageSize={PAGE_SIZE}
            query={params}
            total={result.total}
          />
        </>
      )}
    </div>
  );
}

function formatStatus(status: string): string {
  return status.replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase());
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-LK", { dateStyle: "medium", timeZone: "Asia/Colombo" }).format(
    new Date(value),
  );
}
