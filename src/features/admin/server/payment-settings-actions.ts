"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "./access";
import { formText, lkrToMinor } from "./form-values";
import { logAdminActionFailure } from "./action-logger";
import { checkMutationAttempt } from "@/features/customers/server/auth-guard";
import { getPayHereConfig } from "@/features/payments/server/payhere";
import type { PaymentSettingsState } from "@/features/payments/domain/payment";

export async function savePaymentSettings(
  _previous: PaymentSettingsState,
  form: FormData,
): Promise<PaymentSettingsState> {
  const { supabase } = await requireStaff(["owner"]);
  const guard = await checkMutationAttempt();
  if (guard)
    return {
      status: "error",
      message: "Settings could not be saved. Refresh this page or wait a minute and retry.",
    };
  const phone = formText(form, "whatsapp_number", 32);
  const normalized = phone?.replace(/[+ ()-]/g, "") ?? "";
  const maximum = formText(form, "cod_max_total", 14);
  const minor = maximum === "" ? null : lkrToMinor(maximum);
  const expected = formText(form, "updated_at", 40);
  const cardEnabled = form.get("card_enabled") === "on";
  if (
    phone === null ||
    (normalized && !/^[1-9][0-9]{7,14}$/.test(normalized)) ||
    maximum === null ||
    (maximum !== "" && (minor === null || minor < 1 || minor > 99999999999)) ||
    !expected ||
    !Number.isFinite(Date.parse(expected))
  ) {
    return {
      status: "error",
      message:
        "Check the support number and COD maximum. Use a positive amount or leave the maximum blank.",
    };
  }
  if (cardEnabled && !getPayHereConfig())
    return {
      status: "error",
      message:
        "Card payments need secure deployment credentials and completed sandbox verification before enabling.",
    };
  try {
    const { error } = await supabase.rpc("save_payment_settings", {
      p_whatsapp_number: normalized || null,
      p_cod_enabled: form.get("cod_enabled") === "on",
      p_card_enabled: cardEnabled,
      p_cod_max_total_minor: minor,
      p_expected_updated_at: expected,
    });
    if (error) {
      logAdminActionFailure("savePaymentSettings", "store_settings", error.code);
      return {
        status: "error",
        message:
          error.code === "40001"
            ? "Another change was saved. Reload this page before saving your settings."
            : error.code === "PGRST202" || error.code === "42883"
              ? "Checkout settings need the latest database migration."
              : "Settings were not saved. Check your owner access and try again.",
      };
    }
  } catch {
    return {
      status: "error",
      message: "The save result is uncertain. Reload settings to check before retrying.",
    };
  }
  for (const path of ["/admin/settings/commerce", "/cart", "/checkout"]) revalidatePath(path);
  revalidatePath("/order/[reference]", "page");
  return { status: "success", message: "Checkout settings saved." };
}
