"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Check, CircleAlert, LoaderCircle, Send, Star } from "lucide-react";
import { submitProductReview } from "../server/review-actions";
import {
  EMPTY_REVIEW_STATE,
  parseProductReviewDraft,
  reviewIsUnchanged,
  reviewCommentLength,
  type SavedProductReview,
  type ReviewFormState,
} from "../domain/product-review";

type Props = {
  orderItemId: string;
  title: string;
  draft?: SavedProductReview;
  onSaved: (review: SavedProductReview, message: string) => void;
  onCancel: () => void;
};
const ratingLabels = ["Poor", "Fair", "Good", "Very good", "Excellent"];
export function ProductReviewForm({
  orderItemId,
  title,
  draft,
  onSaved,
  onCancel,
}: Readonly<Props>) {
  const [rating, setRating] = useState(draft?.rating ?? 0);
  const [comment, setComment] = useState(draft?.comment ?? "");
  const [clientError, setClientError] = useState<{
    message: string;
    field: "rating" | "comment";
  } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const inFlight = useRef(false);
  useEffect(() => {
    const target =
      form.current?.querySelector<HTMLInputElement>('input[type="radio"]:checked') ??
      form.current?.querySelector<HTMLInputElement>('input[type="radio"]');
    target?.focus();
  }, []);
  const [state, action, pending] = useActionState(
    async (previous: ReviewFormState, data: FormData) => {
      try {
        const result = await submitProductReview(previous, data);
        if (result.status === "saved" && result.review) onSaved(result.review, result.message);
        return result;
      } catch {
        return {
          status: "error",
          message: "The connection was interrupted. Your draft is still here; please try again.",
        } as ReviewFormState;
      } finally {
        inFlight.current = false;
      }
    },
    EMPTY_REVIEW_STATE,
  );
  useEffect(() => {
    if (state.field)
      form.current
        ?.querySelector<HTMLElement>(state.field === "rating" ? 'input[type="radio"]' : "textarea")
        ?.focus();
  }, [state]);
  const length = reviewCommentLength(comment);
  const value = { rating, comment: comment.trim() };
  const unchanged = reviewIsUnchanged(draft, value);
  const error =
    clientError ??
    (state.status === "error" ? { message: state.message, field: state.field } : null);
  return (
    <form
      action={action}
      className="review-editor"
      ref={form}
      noValidate
      onSubmit={(event) => {
        if (inFlight.current) {
          event.preventDefault();
          return;
        }
        if (!parseProductReviewDraft(String(rating), comment)) {
          event.preventDefault();
          const field = rating < 1 ? "rating" : "comment";
          setClientError({
            message:
              field === "rating"
                ? "Choose a star rating before submitting."
                : "Write between 10 and 2,000 characters.",
            field,
          });
          form.current
            ?.querySelector<HTMLElement>(field === "rating" ? 'input[type="radio"]' : "textarea")
            ?.focus();
          return;
        }
        setClientError(null);
        inFlight.current = true;
      }}
    >
      <input type="hidden" name="order_item_id" value={orderItemId} />
      <p className="review-editor__notice">
        {draft?.status === "approved"
          ? "Saving an edit sends your published review back for approval."
          : "Your review will be checked before it appears on the product page."}
      </p>
      {error && (
        <div className="review-feedback review-feedback--error" role="alert">
          <CircleAlert aria-hidden="true" size={18} />
          <div>
            <p>{error.message}</p>
            {state.signInRequired && (
              <Link href="/account/login?next=/account/orders" target="_blank" rel="noreferrer">
                Sign in in a new tab, then retry
              </Link>
            )}
          </div>
        </div>
      )}
      <fieldset
        disabled={pending}
        aria-describedby={error?.field === "rating" ? "review-error-" + orderItemId : undefined}
        className="review-rating"
      >
        <legend>
          Your rating <span className="visually-hidden">for {title}</span>
        </legend>
        <div>
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} data-filled={value <= rating}>
              <input
                name="rating"
                type="radio"
                required
                value={value}
                checked={rating === value}
                onChange={() => {
                  setRating(value);
                  setClientError(null);
                }}
              />
              <Star aria-hidden="true" size={25} fill={value <= rating ? "currentColor" : "none"} />
              <span className="visually-hidden">
                {value} {value === 1 ? "star" : "stars"} — {ratingLabels[value - 1]}
              </span>
            </label>
          ))}
        </div>
        <p aria-live="polite">
          {rating ? rating + " of 5 · " + ratingLabels[rating - 1] : "Select a rating"}
        </p>
      </fieldset>
      <div className="review-comment-field">
        <label htmlFor={"review-comment-" + orderItemId}>Your experience</label>
        <textarea
          id={"review-comment-" + orderItemId}
          name="comment"
          rows={5}
          maxLength={4000}
          value={comment}
          disabled={pending}
          aria-invalid={error?.field === "comment" || undefined}
          aria-describedby={"review-help-" + orderItemId}
          placeholder="How did the colour, fit and craftsmanship feel?"
          onChange={(event) => {
            setComment(event.target.value);
            setClientError(null);
          }}
        />
        <div className="review-character-count">
          <span id={"review-help-" + orderItemId}>
            10–2,000 characters. Keep personal details private.
          </span>
          <span data-invalid={length > 2000}>{length}/2,000</span>
        </div>
      </div>
      {error?.field && (
        <span id={"review-error-" + orderItemId} className="visually-hidden">
          {error.message}
        </span>
      )}
      <div className="review-editor__actions">
        <button className="auth-submit" type="submit" disabled={pending || unchanged}>
          {pending ? (
            <LoaderCircle aria-hidden="true" size={17} />
          ) : unchanged ? (
            <Check aria-hidden="true" size={17} />
          ) : (
            <Send aria-hidden="true" size={17} />
          )}{" "}
          {pending
            ? "Saving review…"
            : unchanged
              ? "No changes to save"
              : draft
                ? "Save review changes"
                : "Submit review"}
        </button>
        <button className="account-cancel" type="button" disabled={pending} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
