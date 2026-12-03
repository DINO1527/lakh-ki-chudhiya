"use server";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import {
  parseProductReviewDraft,
  reviewIsUnchanged,
  type ReviewFormState,
} from "../domain/product-review";
import { checkMutationAttempt } from "./auth-guard";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function submitProductReview(
  _previous: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  const orderItemId = formData.get("order_item_id");
  const draft = parseProductReviewDraft(formData.get("rating"), formData.get("comment"));
  if (typeof orderItemId !== "string" || !UUID_PATTERN.test(orderItemId))
    return {
      status: "error",
      message: "This item couldn’t be identified. Refresh the order and try again.",
    };
  if (!draft)
    return {
      status: "error",
      message: "Choose a rating and write a review between 10 and 2,000 characters.",
      field: /^[1-5]$/.test(String(formData.get("rating") ?? "")) ? "comment" : "rating",
    };
  if (!isSupabaseServerConfigured())
    return {
      status: "error",
      message: "Reviews are temporarily unavailable. Your draft is still here.",
    };
  try {
    const limit = await checkMutationAttempt();
    if (limit)
      return {
        status: "error",
        message:
          limit === "rate-limit"
            ? "Too many requests. Wait a minute, then try again. Your draft is still here."
            : "We couldn’t verify this request. Your draft is still here; please try again.",
      };
    const supabase = await createSupabaseServerClient();
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (!auth.user)
      return {
        status: "error",
        message: "Sign in again, then return here and retry. Your draft is still here.",
        signInRequired: true,
      };
    if (authError)
      return { status: "error", message: "We couldn’t verify your session. Please try again." };
    const existing = await supabase
      .from("product_reviews")
      .select("rating, comment, status")
      .eq("order_item_id", orderItemId)
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (existing.error)
      return {
        status: "error",
        message: "We couldn’t check your saved review. Your draft is still here; please try again.",
      };
    if (reviewIsUnchanged(existing.data, draft) && existing.data)
      return {
        status: "saved",
        message: "This review is already saved. No duplicate was created.",
        review: { ...draft, status: existing.data.status },
      };
    const { error } = await supabase.rpc("submit_product_review", {
      p_order_item_id: orderItemId,
      p_rating: draft.rating,
      p_comment: draft.comment,
    });
    if (error)
      return {
        status: "error",
        message:
          error.code === "42501"
            ? "This item is no longer available for review. Only your own delivered items that accept reviews can be updated."
            : "We couldn’t save the review. Your draft is still here; please try again.",
      };
  } catch {
    return {
      status: "error",
      message:
        "The connection was interrupted. Your draft is still here. Try again to check or save it.",
    };
  }
  revalidatePath("/account/orders");
  revalidatePath("/account");
  revalidatePath("/order/[reference]", "page");
  revalidatePath("/products/[slug]", "page");
  revalidatePath("/shop");
  return {
    status: "saved",
    message: "Thank you. Your review is awaiting approval.",
    review: { ...draft, status: "pending" },
  };
}
