"use client";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, MessageSquareText, Pencil, Star } from "lucide-react";
import { ProductReviewForm } from "./product-review-form";
import {
  reviewIsUnchanged,
  awaitingReviewCount,
  type ReviewItem,
  type SavedProductReview,
} from "../domain/product-review";

export function OrderReviews({ items }: Readonly<{ items: readonly ReviewItem[] }>) {
  const [active, setActive] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string, SavedProductReview>>({});
  const [message, setMessage] = useState("");
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const focusTarget = useRef<string | null>(null);
  const section = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (window.location.hash === "#order-reviews") {
      section.current?.scrollIntoView({ block: "start", behavior: "instant" });
      heading.current?.focus({ preventScroll: true });
    }
  }, []);
  useEffect(() => {
    if (active === null && focusTarget.current) {
      buttons.current.get(focusTarget.current)?.focus();
      focusTarget.current = null;
    }
  }, [active]);
  const reviews = items.map((item) => {
    const local = saved[item.id];
    return local && !reviewIsUnchanged(item.review, local) ? local : (item.review ?? local);
  });
  const count = reviews.filter(Boolean).length;
  const awaiting = awaitingReviewCount(
    items.map((item, index) => ({ ...item, review: reviews[index] })),
  );
  return (
    <section
      ref={section}
      className="order-reviews-panel"
      id="order-reviews"
      aria-labelledby="order-reviews-title"
    >
      <div className="order-section-title">
        <span className="order-section-icon">
          <MessageSquareText aria-hidden="true" size={21} />
        </span>
        <div>
          <h2 id="order-reviews-title" ref={heading} tabIndex={-1}>
            Your item reviews
          </h2>
          <p>
            {count} of {items.length} {items.length === 1 ? "item reviewed" : "items reviewed"} ·
            Reviews are checked before publication.
          </p>
        </div>
      </div>
      {message && (
        <div className="review-feedback review-feedback--success" role="status">
          <CheckCircle2 aria-hidden="true" size={20} />
          <p>{message}</p>
        </div>
      )}
      {awaiting > 0 && (
        <div className="review-delivery-reminder">
          <Star aria-hidden="true" size={22} />
          <div>
            <strong>Your delivery is complete</strong>
            <p>
              {awaiting} {awaiting === 1 ? "item is" : "items are"} awaiting your review. Share your
              experience when you’re ready.
            </p>
          </div>
        </div>
      )}
      {active && (
        <p className="review-section-hint">
          Save or cancel the open review before editing another item.
        </p>
      )}
      <div className="review-item-list">
        {items.map((item, index) => {
          const review = reviews[index];
          const opened = active === item.id;
          return (
            <article className="review-item-card" key={item.id}>
              <header>
                <span className="review-item-number" aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <h3>{item.title}</h3>
                  <p>
                    Size {item.variant} · {item.quantity} {item.quantity === 1 ? "set" : "sets"}
                  </p>
                </div>
                <span className="review-state" data-status={review?.status ?? "new"}>
                  {review?.status === "approved"
                    ? "Published"
                    : review?.status === "pending"
                      ? "Awaiting approval"
                      : review?.status === "rejected"
                        ? "Not published"
                        : "Not reviewed"}
                </span>
              </header>
              {review && !opened && (
                <div className="saved-review">
                  <p
                    className="saved-review__rating"
                    aria-label={review.rating + " out of 5 stars"}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        aria-hidden="true"
                        size={16}
                        fill={star <= review.rating ? "currentColor" : "none"}
                      />
                    ))}
                    <strong>{review.rating}/5</strong>
                  </p>
                  {review.comment.length > 220 ? (
                    <details>
                      <summary>Read your review</summary>
                      <p>{review.comment}</p>
                    </details>
                  ) : (
                    <p className="saved-review__comment">{review.comment}</p>
                  )}
                </div>
              )}
              {opened ? (
                <ProductReviewForm
                  key={item.id}
                  title={item.title}
                  orderItemId={item.id}
                  draft={review}
                  onCancel={() => {
                    focusTarget.current = item.id;
                    setActive(null);
                  }}
                  onSaved={(value, text) => {
                    setSaved((current) => ({ ...current, [item.id]: value }));
                    setMessage(text);
                    focusTarget.current = item.id;
                    setActive(null);
                  }}
                />
              ) : item.canReview ? (
                <div className="review-item-card__footer">
                  <p>
                    {item.quantity > 1
                      ? "One review covers all " + item.quantity + " sets in this item."
                      : review
                        ? "Edit your existing review; a second review won’t be created."
                        : "Share your thoughts on this purchased item."}
                  </p>
                  <button
                    className="review-edit-button"
                    type="button"
                    aria-expanded={false}
                    disabled={active !== null}
                    ref={(element) => {
                      if (element) buttons.current.set(item.id, element);
                      else buttons.current.delete(item.id);
                    }}
                    onClick={() => {
                      setActive(item.id);
                      setMessage("");
                    }}
                  >
                    <Pencil aria-hidden="true" size={16} />
                    {review ? "Edit review" : "Write review"}
                    <span className="visually-hidden"> for {item.title}</span>
                  </button>
                </div>
              ) : (
                <p className="review-section-hint">
                  {review
                    ? "Your saved review is shown above. This item no longer accepts changes."
                    : "This item is not currently accepting reviews."}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
