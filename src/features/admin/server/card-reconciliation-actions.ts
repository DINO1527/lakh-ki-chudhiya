"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "./access";
import { formText, validUuid } from "./form-values";
import { adminOrderResultHref } from "../domain/order-workflow";
import { checkMutationAttempt } from "@/features/customers/server/auth-guard";
import { logAdminActionFailure } from "./action-logger";

export async function closeUnchargedCardAttempt(form: FormData): Promise<never> {
  const { supabase } = await requireStaff(["owner"]);
  const attempt = formText(form, "attempt_id", 36);
  const reason = formText(form, "reason", 400);
  if (
    !validUuid(attempt) ||
    !reason ||
    form.get("provider_checked") !== "on" ||
    (await checkMutationAttempt())
  )
    redirect(adminOrderResultHref(form, "error", "reconcile"));
  let failed = false;
  try {
    const { error } = await supabase.rpc("close_uncharged_card_attempt", {
      p_attempt_id: attempt,
      p_reason: reason,
    });
    if (error) {
      logAdminActionFailure("closeUnchargedCardAttempt", "card_payment_attempts", error.code);
      failed = true;
    }
  } catch {
    failed = true;
  }
  if (failed) redirect(adminOrderResultHref(form, "error", "reconcile"));
  revalidatePath("/admin/orders");
  revalidatePath("/account/orders");
  revalidatePath("/order/[reference]", "page");
  redirect(adminOrderResultHref(form, "saved", "1"));
}
