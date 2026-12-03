"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "./access";
import { logAdminActionFailure } from "./action-logger";
import { formText, validUuid } from "./form-values";
import { inventoryDelta, type InventoryAdjustmentState } from "../domain/inventory-adjustment";
export async function adjustInventory(
  _previous: InventoryAdjustmentState,
  formData: FormData,
): Promise<InventoryAdjustmentState> {
  const { supabase } = await requireStaff();
  const variantId = formText(formData, "variant_id", 36);
  const key = formText(formData, "idempotency_key", 36);
  const delta = inventoryDelta(formData.get("direction"), formData.get("quantity"));
  const reason = formText(formData, "reason", 500);
  if (!validUuid(variantId) || !validUuid(key) || delta === null || !reason)
    return { status: "error", message: "Enter whole sets and a reason." };
  try {
    const { error } = await supabase.rpc("adjust_inventory_once", {
      p_idempotency_key: key,
      p_variant_id: variantId,
      p_quantity_delta: delta,
      p_reason: reason,
    });
    if (error) {
      logAdminActionFailure("adjustInventory", "inventory_movements", error.code);
      return {
        status: "error",
        message:
          error.code === "PGRST202" || error.code === "42883"
            ? "Stock controls need the latest database migration. No adjustment was applied."
            : error.code === "42501"
              ? "Your staff access does not allow this change."
              : "Stock was not changed. Refresh quantities and check reserved stock before retrying.",
      };
    }
  } catch {
    return {
      status: "error",
      message: "Could not confirm the result. Check stock history before submitting again.",
    };
  }
  revalidatePath("/admin");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/products", "layout");
  revalidatePath("/shop");
  revalidatePath("/products/[slug]", "page");
  revalidatePath("/");
  return {
    status: "success",
    message: (delta > 0 ? "Added " : "Removed ") + Math.abs(delta) + " sets.",
  };
}
