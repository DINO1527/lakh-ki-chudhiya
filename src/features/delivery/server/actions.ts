"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/features/admin/server/access";
import { requireCustomer } from "@/features/customers/server/access";
import { lkrToMinor } from "@/features/admin/server/form-values";
export type DeliveryState = { message: string; ok: boolean; addressId?: string };
const value = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export async function saveDistrict(_p: DeliveryState, f: FormData): Promise<DeliveryState> {
  const { supabase } = await requireStaff(["owner"]);
  const fee = lkrToMinor(value(f, "delivery_fee")),
    cod = lkrToMinor(value(f, "cod_fee")),
    weight = Number(value(f, "included_weight"));
  if (
    fee === null ||
    cod === null ||
    !Number.isSafeInteger(weight) ||
    weight < 1 ||
    weight > 10000000
  )
    return { ok: false, message: "Enter valid nonnegative fees and an included weight in grams." };
  const { error } = await supabase.rpc("save_delivery_district", {
    p_code: value(f, "code"),
    p_delivery_fee_minor: fee,
    p_cod_fee_minor: cod,
    p_included_weight_grams: weight,
    p_cod_enabled: f.get("cod_enabled") === "on",
    p_is_active: f.get("is_active") === "on",
    p_expected_updated_at: value(f, "updated_at"),
  });
  if (error)
    return {
      ok: false,
      message:
        error.code === "40001"
          ? "Rates changed. Reload before saving."
          : "District could not be saved. Check values and retry.",
    };
  revalidatePath("/admin/delivery");
  revalidatePath("/checkout");
  return { ok: true, message: "District rate saved." };
}
export async function saveAddress(_p: DeliveryState, f: FormData): Promise<DeliveryState> {
  const { supabase } = await requireCustomer("/account/profile");
  const { data, error } = await supabase.rpc("save_customer_address", {
    p_id: value(f, "id") || null,
    p_label: value(f, "label"),
    p_recipient_name: value(f, "recipient_name"),
    p_phone: value(f, "phone"),
    p_address: value(f, "address"),
    p_city: value(f, "city"),
    p_district_code: value(f, "district_code"),
    p_postal_code: value(f, "postal_code"),
    p_is_default: f.get("is_default") === "on",
  });
  if (error)
    return {
      ok: false,
      message: "Address could not be saved. Check all required fields and your 10-address limit.",
    };
  revalidatePath("/account");
  revalidatePath("/account/profile");
  revalidatePath("/checkout");
  return { ok: true, message: "Address saved.", addressId: data ?? undefined };
}
export async function deleteAddress(_p: DeliveryState, f: FormData): Promise<DeliveryState> {
  const { supabase, user } = await requireCustomer("/account/profile");
  const { error } = await supabase
    .from("customer_addresses")
    .delete()
    .eq("id", value(f, "id"))
    .eq("user_id", user.id);
  if (error) return { ok: false, message: "Could not remove address." };
  revalidatePath("/account/profile");
  revalidatePath("/checkout");
  return { ok: true, message: "Address removed." };
}
