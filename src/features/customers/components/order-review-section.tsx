import Link from "next/link";
import { MessageSquareText } from "lucide-react";
import { getOrderReviewOptions } from "../server/order-reviews";
import { OrderReviews } from "./order-reviews";
import { AccountLoadError } from "./account-feedback";
export async function OrderReviewSection({ orderId }: Readonly<{ orderId: string }>) {
  const result = await getOrderReviewOptions(orderId);
  if (result.status === "ready") return <OrderReviews key={orderId} items={result.items} />;
  return (
    <section className="order-reviews-panel" id="order-reviews">
      <div className="order-section-title">
        <span className="order-section-icon">
          <MessageSquareText aria-hidden="true" size={21} />
        </span>
        <div>
          <h2>Your item reviews</h2>
          <p>Reviews are tied to your delivered purchases.</p>
        </div>
      </div>
      {result.status === "error" ? (
        <AccountLoadError message="Your review options couldn’t be loaded. Try again before editing a saved review." />
      ) : result.status === "signin" ? (
        <p className="order-muted">
          Sign in with the account used for this order to review eligible items.{" "}
          <Link className="account-text-link" href="/account/login?next=/account/orders">
            Sign in
          </Link>
        </p>
      ) : (
        <p className="order-muted">
          Only the customer who owns this delivered order can review its eligible items.
        </p>
      )}
    </section>
  );
}
