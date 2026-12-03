import Link from "next/link";
import { ArrowUpRight, ChevronRight, Package, Star } from "lucide-react";
import { formatLkrPrice } from "@/features/products/domain/product-variant";
import { friendlyStatus } from "@/features/customers/domain/account";
import { orderDate, orderPresentation } from "../domain/order-presentation";
type Props = {
  order: {
    reference: string;
    status: string;
    payment_status: string;
    created_at: string;
    subtotal_minor: number;
    total_minor: number | null;
  };
  href: string;
  items: readonly { id: string; product_title: string; variant_label: string; quantity: number }[];
  itemsUnavailable?: boolean;
  awaitingReviews?: number;
};
export function CustomerOrderCard({
  order,
  href,
  items,
  itemsUnavailable,
  awaitingReviews = 0,
}: Readonly<Props>) {
  return (
    <article className="customer-order-card">
      <header>
        <div>
          <span className="order-card-date">{orderDate(order.created_at)}</span>
          <h2>
            <Link href={href}>{order.reference}</Link>
          </h2>
        </div>
        <span className="order-state-pill" data-status={order.status}>
          {orderPresentation(order.status).label}
        </span>
      </header>
      <div className="order-card-items">
        {itemsUnavailable ? (
          <p className="order-muted">
            Item previews are unavailable. Open the order for its saved details.
          </p>
        ) : items.length ? (
          items.slice(0, 2).map((item) => (
            <div key={item.id}>
              <span className="order-item-symbol">
                <Package aria-hidden="true" size={21} />
              </span>
              <div>
                <strong>{item.product_title}</strong>
                <p>
                  Size {item.variant_label} <span aria-hidden="true">·</span> {item.quantity}{" "}
                  {item.quantity === 1 ? "set" : "sets"}
                </p>
              </div>
            </div>
          ))
        ) : (
          <p className="order-muted">Open the order to view its items.</p>
        )}
        {items.length > 2 && (
          <span className="order-card-more">
            +{items.length - 2} more {items.length === 3 ? "item" : "items"}
          </span>
        )}
      </div>
      <dl className="order-card-facts">
        <div>
          <dt>{order.total_minor === null ? "Items subtotal" : "Order total"}</dt>
          <dd>
            {formatLkrPrice(order.total_minor ?? order.subtotal_minor)}
            {order.total_minor === null && <small>Delivery to be confirmed</small>}
          </dd>
        </div>
        <div>
          <dt>Payment</dt>
          <dd>
            <span className="payment-state" data-status={order.payment_status}>
              {friendlyStatus(order.payment_status)}
            </span>
          </dd>
        </div>
      </dl>
      {order.status === "delivered" && awaitingReviews > 0 && (
        <Link className="order-card-reminder" href={href + "#order-reviews"}>
          <Star aria-hidden="true" size={18} />
          <span>
            Delivered · {awaitingReviews} {awaitingReviews === 1 ? "item awaits" : "items await"}{" "}
            your review
          </span>
          <ChevronRight aria-hidden="true" size={17} />
        </Link>
      )}
      <footer>
        <Link className="order-card-open" href={href}>
          View order
          <ChevronRight aria-hidden="true" size={17} />
        </Link>
        {order.status === "delivered" && (
          <Link className="order-card-review" href={href + "#order-reviews"}>
            <Star aria-hidden="true" size={15} />
            Reviews
            <ArrowUpRight aria-hidden="true" size={14} />
          </Link>
        )}
      </footer>
    </article>
  );
}
