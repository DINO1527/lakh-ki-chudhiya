export type ProductReviewDraft = Readonly<{
  rating: number;
  comment: string;
}>;

export type SavedProductReview = ProductReviewDraft & {
  status: "pending" | "approved" | "rejected";
};
export type ReviewItem = {
  id: string;
  title: string;
  variant: string;
  quantity: number;
  canReview: boolean;
  review?: SavedProductReview;
};
export type ReviewFormState = {
  status: "idle" | "error" | "saved";
  message: string;
  field?: "rating" | "comment";
  signInRequired?: boolean;
  review?: SavedProductReview;
};
export const EMPTY_REVIEW_STATE: ReviewFormState = { status: "idle", message: "" };

export function awaitingReviewCount(
  items: readonly Pick<ReviewItem, "canReview" | "review">[],
): number {
  return items.filter((item) => item.canReview && !item.review).length;
}

export function reviewCommentLength(value: string): number {
  return Array.from(value.trim()).length;
}

export function reviewIsUnchanged(
  saved: ProductReviewDraft | null | undefined,
  draft: ProductReviewDraft,
): boolean {
  return Boolean(saved && saved.rating === draft.rating && saved.comment.trim() === draft.comment);
}

export function parseProductReviewDraft(
  ratingValue: FormDataEntryValue | null,
  commentValue: FormDataEntryValue | null,
): ProductReviewDraft | null {
  const rating =
    typeof ratingValue === "string" && /^[1-5]$/.test(ratingValue) ? Number(ratingValue) : null;
  const comment = typeof commentValue === "string" ? commentValue.trim() : "";
  const length = reviewCommentLength(comment);
  if (rating === null || length < 10 || length > 2_000) return null;
  return { rating, comment };
}
