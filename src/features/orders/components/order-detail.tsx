import { CardPaymentControl } from "@/features/payments/components/card-payment-control";
import { paymentMethodLabel } from "@/features/payments/domain/payment";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  MapPin,
  MessageCircle,
  Package,
  ShieldCheck,
  Truck,
} from "lucide-react";
import type { ReactNode } from "react";
import type { OrderSummary } from "../server/order-summary";
import { orderContactHref, orderDate, orderPresentation } from "../domain/order-presentation";
import { friendlyStatus } from "@/features/customers/domain/account";
import { formatLkrPrice } from "@/features/products/domain/product-variant";
import { CopyOrderReference } from "./copy-order-reference";
import { OrderProgress } from "./order-progress";
export function OrderDetail({
  order,
  back,
  fromAccount,
  reviews,
}: Readonly<{ order: OrderSummary; back: string; fromAccount: boolean; reviews: ReactNode }>) {
  const presentation = orderPresentation(order.status);
  const StatusIcon =
    order.status === "delivered" ? CheckCircle2 : order.status === "dispatched" ? Truck : Clock3;
  const contact = orderContactHref(order.whatsapp_number, order.reference);
  return (
    <main className="order-detail-view" id="main-content">
      <header className="order-detail-toolbar">
        <Link href={back}>
          <ArrowLeft aria-hidden="true" size={19} />
          {fromAccount ? "Back to orders" : "Back to shop"}
        </Link>
        <span>Order details</span>
        <Link href="/shop">
          Shop
          <ArrowUpRight aria-hidden="true" size={15} />
        </Link>
      </header>
      <div className="order-detail-heading">
        <p className="eyebrow">Your Lacora order</p>
        <h1>Every detail, in one place.</h1>
        <p>Saved items, delivery details and the latest update from the store.</p>
      </div>
      <div className="order-detail-grid">
        <section
          className="order-status-panel"
          aria-labelledby="order-status-title"
          data-status={order.status}
        >
          <div className="order-status-panel__intro">
            <span className="order-status-symbol">
              <StatusIcon aria-hidden="true" size={27} />
            </span>
            <div>
              <p className="eyebrow">Order status</p>
              <h2 id="order-status-title">{presentation.label}</h2>
              <p>{presentation.description}</p>
            </div>
          </div>
          <div className="order-status-meta">
            <CopyOrderReference reference={order.reference} />
            <span>
              <CalendarDays aria-hidden="true" size={16} />
              Placed {orderDate(order.created_at)}
            </span>
          </div>
          <OrderProgress status={order.status} />
        </section>
        <section className="order-items-panel" aria-labelledby="order-items-title">
          <div className="order-section-title">
            <span className="order-section-icon">
              <Package aria-hidden="true" size={21} />
            </span>
            <div>
              <h2 id="order-items-title">Your pieces</h2>
              <p>
                {order.items.length}{" "}
                {order.items.length === 1 ? "purchased item" : "purchased items"}
              </p>
            </div>
          </div>
          <ul className="order-detail-items">
            {order.items.map((item, index) => (
              <li key={item.id}>
                <span className="order-item-symbol" aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <h3>{item.product_title}</h3>
                  <p>Size {item.variant_label}</p>
                  <p>
                    {item.quantity} {item.quantity === 1 ? "set" : "sets"} ·{" "}
                    {item.set_count_snapshot} bangles per set
                  </p>
                  <small>{formatLkrPrice(item.unit_price_minor)} per set</small>
                </div>
                <strong>{formatLkrPrice(item.line_total_minor)}</strong>
              </li>
            ))}
          </ul>
        </section>
        <aside className="order-summary-panel" aria-labelledby="order-summary-title">
          <div className="order-section-title">
            <span className="order-section-icon">
              <CreditCard aria-hidden="true" size={21} />
            </span>
            <div>
              <h2 id="order-summary-title">Order summary</h2>
              <p>Prices saved with this order</p>
            </div>
          </div>
          <dl className="order-price-breakdown">
            <div>
              <dt>Items subtotal</dt>
              <dd>{formatLkrPrice(order.subtotal_minor)}</dd>
            </div>
            {order.discount_minor > 0 && (
              <div>
                <dt>{order.offer_name_snapshot ?? "Offer discount"}</dt>
                <dd>−{formatLkrPrice(order.discount_minor)}</dd>
              </div>
            )}
            <div>
              <dt>Delivery and COD</dt>
              <dd>
                {order.delivery_fee_minor === null
                  ? "To be confirmed"
                  : order.delivery_fee_minor === 0
                    ? "Free"
                    : formatLkrPrice(order.delivery_fee_minor)}
              </dd>
            </div>
            {order.base_delivery_fee_minor != null && (
              <>
                <div>
                  <dt>Base delivery</dt>
                  <dd>{formatLkrPrice(order.base_delivery_fee_minor)}</dd>
                </div>
                <div>
                  <dt>COD service fee</dt>
                  <dd>{formatLkrPrice(order.cod_fee_minor ?? 0)}</dd>
                </div>
                <div>
                  <dt>Additional delivery</dt>
                  <dd>
                    {formatLkrPrice(
                      Math.max(
                        0,
                        (order.delivery_fee_minor ?? 0) -
                          order.base_delivery_fee_minor -
                          (order.cod_fee_minor ?? 0),
                      ),
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Shipment weight</dt>
                  <dd>{order.shipment_weight_grams} g</dd>
                </div>
              </>
            )}
            <div className="order-summary-total">
              <dt>Order total</dt>
              <dd>
                {order.total_minor === null ? "To be confirmed" : formatLkrPrice(order.total_minor)}
              </dd>
            </div>
          </dl>
          {order.additional_delivery_review && (
            <p role="status">
              Additional delivery charges may apply. Staff are reviewing your shipment weight before
              confirmation.
            </p>
          )}
          <dl className="order-payment-details">
            <div>
              <dt>Payment status</dt>
              <dd>
                <span className="payment-state" data-status={order.payment_status}>
                  {friendlyStatus(order.payment_status)}
                </span>
              </dd>
            </div>
            <div>
              <dt>Payment method</dt>
              <dd>{paymentMethodLabel(order.payment_method)}</dd>
            </div>
          </dl>
          {order.payment_method === "card" && (
            <CardPaymentControl
              reference={order.reference}
              status={order.status}
              paymentStatus={order.payment_status}
            />
          )}
          <p className="order-summary-note">
            <ShieldCheck aria-hidden="true" size={16} />
            Order and payment statuses are tracked separately.
          </p>
          {contact ? (
            <a
              className="order-contact-button"
              href={contact}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle aria-hidden="true" size={18} />
              Contact about this order
              <ArrowUpRight aria-hidden="true" size={16} />
            </a>
          ) : (
            <p className="order-muted">Keep your reference when contacting the store.</p>
          )}
          {contact && (
            <p className="order-contact-note">
              Opens WhatsApp. You choose whether to send the message.
            </p>
          )}
        </aside>
        <section className="order-delivery-panel" aria-labelledby="order-delivery-title">
          <div className="order-section-title">
            <span className="order-section-icon">
              <MapPin aria-hidden="true" size={21} />
            </span>
            <div>
              <h2 id="order-delivery-title">Delivery details</h2>
              <p>Address saved when this order was placed</p>
            </div>
          </div>
          <address>
            <strong>{order.customer_name}</strong>
            <span>{order.delivery_address}</span>
            <span>
              {order.delivery_city} {order.district_name_snapshot}
              {order.delivery_postal_code ? " " + order.delivery_postal_code : ""}
            </span>
            <span>{order.customer_phone}</span>
            {order.customer_email && <span>{order.customer_email}</span>}
          </address>
          {order.delivery_note && (
            <details className="order-delivery-note">
              <summary>Delivery note</summary>
              <p>{order.delivery_note}</p>
            </details>
          )}
          <p className="order-muted">
            Need to correct a delivery detail? Contact the store before dispatch.
          </p>
        </section>
        <div className="order-detail-reviews">{reviews}</div>
      </div>
    </main>
  );
}
