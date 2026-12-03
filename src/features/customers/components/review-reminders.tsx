import Link from "next/link";
import { Star, ChevronRight } from "lucide-react";
import { getOrderReviewReminders } from "../server/order-reviews";
import { AccountLoadError } from "./account-feedback";

export async function ReviewReminders() {
  const result = await getOrderReviewReminders();
  if (result.status === "error")
    return (
      <AccountLoadError message="Review reminders couldn’t be loaded. You can check delivered orders in your order history." />
    );
  if (!result.reminders.length) return null;
  return (
    <section className="account-panel review-reminders" aria-labelledby="review-reminders-title">
      <div className="order-section-title">
        <span className="order-section-icon">
          <Star aria-hidden="true" size={21} />
        </span>
        <div>
          <h2 id="review-reminders-title">Delivered. How did we do?</h2>
          <p>Recent deliveries with items awaiting your review.</p>
        </div>
      </div>
      <ul>
        {result.reminders.slice(0, 3).map((order) => (
          <li key={order.id}>
            <Link href={`/order/${order.reference}?from=account#order-reviews`}>
              <span>
                <strong>{order.reference}</strong>
                <small>
                  {order.count} {order.count === 1 ? "item awaits" : "items await"} your review
                </small>
              </span>
              <span>
                Review <ChevronRight aria-hidden="true" size={17} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link className="account-text-link" href="/account/orders?filter=delivered">
        View all delivered orders <ChevronRight aria-hidden="true" size={16} />
      </Link>
    </section>
  );
}
