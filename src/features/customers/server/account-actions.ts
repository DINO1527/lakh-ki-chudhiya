"use server";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "./access";
import { guardAuthAttempt } from "./auth-guard";
import {
  validateAccountDetails,
  type AccountDetails,
  type AccountFormState,
} from "../domain/account";
import { validNewPassword } from "../domain/auth-validation";

export async function saveAccountDetails(
  _previous: AccountFormState,
  formData: FormData,
): Promise<AccountFormState> {
  const { supabase } = await requireCustomer("/account/profile");
  const values: AccountDetails = {
    full_name: "",
    phone: "",
    delivery_address: "",
    delivery_city: "",
    delivery_postal_code: "",
  };
  for (const key of Object.keys(values) as (keyof AccountDetails)[]) {
    const value = formData.get(key);
    if (typeof value !== "string")
      return {
        status: "error",
        message: "Some details are missing. Check the form and try again.",
      };
    values[key] = value;
  }
  const errors = validateAccountDetails(values);
  if (Object.keys(errors).length)
    return { status: "error", message: "Check the highlighted details before saving.", errors };
  try {
    const { error } = await supabase.rpc("save_customer_account_details", {
      p_full_name: values.full_name.trim(),
      p_phone: values.phone.trim(),
      p_delivery_address: values.delivery_address.trim(),
      p_delivery_city: values.delivery_city.trim(),
      p_delivery_postal_code: values.delivery_postal_code.trim(),
    });
    if (error)
      return {
        status: "error",
        message: "We couldn’t save your details. Your changes are still here. Please try again.",
      };
  } catch {
    return {
      status: "error",
      message: "The connection was interrupted. Your changes are still here. Please try again.",
    };
  }
  revalidatePath("/account");
  revalidatePath("/account/profile");
  revalidatePath("/checkout");
  return { status: "saved", message: "Your profile and delivery details have been saved." };
}

export async function changeAccountPassword(
  _previous: AccountFormState,
  formData: FormData,
): Promise<AccountFormState> {
  await guardAuthAttempt("/account/security");
  const { supabase, user } = await requireCustomer("/account/security");
  if (!user.app_metadata.providers?.includes("email"))
    return {
      status: "error",
      message: "This account uses Google. Use password recovery to add an email password.",
    };
  const current = formData.get("current_password");
  const password = formData.get("new_password");
  const confirmation = formData.get("confirm_password");
  if (!user.email || typeof current !== "string" || !current || current.length > 1024)
    return {
      status: "error",
      message: "Enter your current password.",
      errors: { current_password: "Enter your current password." },
    };
  if (!validNewPassword(password, confirmation))
    return {
      status: "error",
      message: "Check your new password and confirmation.",
      errors: {
        new_password: "Use 12–128 characters.",
        confirm_password: "Both new passwords must match.",
      },
    };
  try {
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: current,
    });
    if (signInError)
      return {
        status: "error",
        message: "We couldn’t verify your current password. Try again or reset it by email.",
        errors: { current_password: "Check your current password." },
      };
    const { error } = await supabase.auth.updateUser({ password });
    if (error)
      return {
        status: "error",
        message:
          "Your password couldn’t be updated. Choose a different password or try again shortly.",
      };
  } catch {
    return { status: "error", message: "The connection was interrupted. Please try again." };
  }
  revalidatePath("/account/security");
  return { status: "saved", message: "Your password has been updated." };
}
