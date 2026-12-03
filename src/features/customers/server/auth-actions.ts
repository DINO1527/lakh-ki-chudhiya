"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { customerAuthErrorCode } from "../domain/auth-errors";
import { safeCustomerReturnPath } from "../domain/auth-navigation";
import { isGoogleSsoEnabled } from "./auth-config";
import { requireCustomer } from "./access";

type CustomerAuthFailureEvent =
  | "customer_signup_failed"
  | "customer_google_signin_failed"
  | "customer_confirmation_resend_failed"
  | "customer_password_reset_request_failed";

export async function signInCustomer(formData: FormData): Promise<never> {
  if (!isSupabaseServerConfigured()) redirect("/account/login?error=setup");
  const email = formData.get("email");
  const password = formData.get("password");
  const next = safeCustomerReturnPath(formData.get("next"));
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) ||
    typeof password !== "string" ||
    password.length === 0 ||
    password.length > 1_024
  ) {
    redirect(`/account/login?error=credentials&next=${encodeURIComponent(next)}`);
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) {
    const code = customerAuthErrorCode(error, "login");
    redirect(`/account/login?error=${code}&next=${encodeURIComponent(next)}`);
  }
  redirect(next);
}

export async function registerCustomer(formData: FormData): Promise<never> {
  if (!isSupabaseServerConfigured()) redirect("/account/register?error=setup");
  const email = formData.get("email");
  const password = formData.get("password");
  const confirmPassword = formData.get("confirm_password");
  const fullName = formData.get("full_name");
  const next = safeCustomerReturnPath(formData.get("next"));
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) ||
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128 ||
    typeof confirmPassword !== "string" ||
    password !== confirmPassword ||
    typeof fullName !== "string" ||
    fullName.trim().length < 1 ||
    fullName.length > 120
  ) {
    redirect(`/account/register?error=invalid&next=${encodeURIComponent(next)}`);
  }

  const supabase = await createSupabaseServerClient();
  const origin = trustedAuthSiteOrigin(await headers());
  if (!origin) redirect(`/account/register?error=setup&next=${encodeURIComponent(next)}`);
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: { full_name: fullName.trim() },
      emailRedirectTo: authCallbackUrl(origin, next),
    },
  });
  if (error) {
    logCustomerAuthFailure("customer_signup_failed", error);
    const code = customerAuthErrorCode(error, "register");
    redirect(`/account/register?error=${code}&next=${encodeURIComponent(next)}`);
  }
  if (data.session) redirect(next);
  redirect(`/account/register?status=check-email&next=${encodeURIComponent(next)}`);
}

export async function signInCustomerWithGoogle(formData: FormData): Promise<never> {
  const next = safeCustomerReturnPath(formData.get("next"));
  if (!isSupabaseServerConfigured()) {
    redirect(`/account/login?error=setup&next=${encodeURIComponent(next)}`);
  }
  if (!isGoogleSsoEnabled()) {
    redirect(`/account/login?error=provider-unavailable&next=${encodeURIComponent(next)}`);
  }

  const origin = trustedAuthSiteOrigin(await headers());
  if (!origin) redirect(`/account/login?error=setup&next=${encodeURIComponent(next)}`);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: authCallbackUrl(origin, next, "google"),
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url || !isSupabaseAuthUrl(data.url)) {
    if (error) logCustomerAuthFailure("customer_google_signin_failed", error);
    const code = error ? customerAuthErrorCode(error, "google") : "oauth";
    redirect(`/account/login?error=${code}&next=${encodeURIComponent(next)}`);
  }
  redirect(data.url);
}

export async function resendCustomerConfirmation(formData: FormData): Promise<never> {
  if (!isSupabaseServerConfigured()) redirect("/account/register?error=setup");
  const email = formData.get("email");
  const next = safeCustomerReturnPath(formData.get("next"));
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())
  ) {
    redirect(`/account/register?status=check-email&next=${encodeURIComponent(next)}`);
  }

  const origin = trustedAuthSiteOrigin(await headers());
  if (!origin) redirect(`/account/register?error=setup&next=${encodeURIComponent(next)}`);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: authCallbackUrl(origin, next) },
  });
  if (error) {
    logCustomerAuthFailure("customer_confirmation_resend_failed", error);
  }
  redirect(`/account/register?status=check-email&resent=1&next=${encodeURIComponent(next)}`);
}

export async function requestCustomerPasswordReset(formData: FormData): Promise<never> {
  if (!isSupabaseServerConfigured()) redirect("/account/forgot-password?error=setup");
  const email = formData.get("email");
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())
  ) {
    redirect("/account/forgot-password?status=sent");
  }

  const origin = trustedAuthSiteOrigin(await headers());
  if (!origin) redirect("/account/forgot-password?error=setup");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: authCallbackUrl(origin, "/account/reset-password"),
  });
  if (error) {
    logCustomerAuthFailure("customer_password_reset_request_failed", error);
  }
  redirect("/account/forgot-password?status=sent");
}

export async function signOutCustomer(): Promise<never> {
  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut();
    if (error) redirect("/account?error=signout");
  }
  redirect("/account/login?status=signed-out");
}

export async function updateCustomerProfile(formData: FormData): Promise<never> {
  const { supabase } = await requireCustomer("/account/profile");
  const fullName = formData.get("full_name");
  const phone = formData.get("phone");
  const deliveryAddress = formData.get("delivery_address");
  const deliveryCity = formData.get("delivery_city");
  const deliveryPostalCode = formData.get("delivery_postal_code");
  if (
    typeof fullName !== "string" ||
    fullName.trim().length < 1 ||
    fullName.length > 120 ||
    typeof phone !== "string" ||
    phone.length > 40 ||
    typeof deliveryAddress !== "string" ||
    deliveryAddress.length > 300 ||
    typeof deliveryCity !== "string" ||
    deliveryCity.length > 100 ||
    typeof deliveryPostalCode !== "string" ||
    deliveryPostalCode.length > 24 ||
    Boolean(deliveryAddress.trim()) !== Boolean(deliveryCity.trim())
  ) {
    redirect("/account/profile?error=invalid");
  }

  const { error } = await supabase.rpc("save_customer_account_details", {
    p_full_name: fullName.trim(),
    p_phone: phone.trim(),
    p_delivery_address: deliveryAddress.trim(),
    p_delivery_city: deliveryCity.trim(),
    p_delivery_postal_code: deliveryPostalCode.trim(),
  });
  if (error) redirect("/account/profile?error=save");
  revalidatePath("/account");
  revalidatePath("/checkout");
  redirect("/account/profile?status=saved");
}

export async function updateCustomerPassword(formData: FormData): Promise<never> {
  const { supabase, user } = await requireCustomer("/account/security");
  if (!user.app_metadata.providers?.includes("email")) {
    redirect("/account/security?error=provider");
  }
  const currentPassword = formData.get("current_password");
  const newPassword = formData.get("new_password");
  const confirmPassword = formData.get("confirm_password");
  if (
    !user.email ||
    typeof currentPassword !== "string" ||
    currentPassword.length === 0 ||
    currentPassword.length > 1_024 ||
    typeof newPassword !== "string" ||
    newPassword.length < 12 ||
    newPassword.length > 128 ||
    typeof confirmPassword !== "string" ||
    newPassword !== confirmPassword
  ) {
    redirect("/account/security?error=invalid");
  }

  const { error: reauthenticationError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });
  if (reauthenticationError) redirect("/account/security?error=current");
  const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
  if (updateError) redirect("/account/security?error=update");
  redirect("/account?status=password-updated");
}

export async function setPasswordFromRecovery(formData: FormData): Promise<never> {
  if (!isSupabaseServerConfigured()) redirect("/account/reset-password?error=setup");
  const supabase = await createSupabaseServerClient();
  const { data, error: userError } = await supabase.auth.getUser();
  const newPassword = formData.get("new_password");
  const confirmPassword = formData.get("confirm_password");
  if (
    userError ||
    !data.user ||
    typeof newPassword !== "string" ||
    newPassword.length < 12 ||
    newPassword.length > 128 ||
    typeof confirmPassword !== "string" ||
    newPassword !== confirmPassword
  ) {
    redirect("/account/reset-password?error=invalid");
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) redirect("/account/reset-password?error=update");
  redirect("/account?status=password-updated");
}

function authCallbackUrl(origin: string, next: string, flow: "email" | "google" = "email"): string {
  const callback = new URL("/auth/callback", origin);
  callback.searchParams.set("next", next);
  if (flow === "google") callback.searchParams.set("flow", flow);
  return callback.toString();
}

function logCustomerAuthFailure(
  event: CustomerAuthFailureEvent,
  error: { code?: string | null; status?: number },
): void {
  const code = error.code && /^[a-z0-9_-]{1,64}$/i.test(error.code) ? error.code : "unknown";
  const status = Number.isInteger(error.status) ? error.status : null;
  // Keep only sanitized provider diagnostics; credentials and email addresses are never logged.
  // eslint-disable-next-line no-console
  console.warn(JSON.stringify({ event, code, status }));
}

function isSupabaseAuthUrl(value: string): boolean {
  const configuredProjectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!configuredProjectUrl) return false;
  try {
    const authUrl = new URL(value);
    const projectUrl = new URL(configuredProjectUrl);
    return (
      authUrl.origin === projectUrl.origin &&
      authUrl.pathname.startsWith("/auth/v1/") &&
      (authUrl.protocol === "https:" ||
        projectUrl.hostname === "127.0.0.1" ||
        projectUrl.hostname === "localhost")
    );
  } catch {
    return false;
  }
}

function trustedAuthSiteOrigin(requestHeaders: Headers): string | null {
  const requestHost = requestHeaders.get("host")?.trim().toLowerCase() ?? "";
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const rawOrigin = configuredSiteUrl || requestHeaders.get("origin");
  if (!rawOrigin) return null;
  try {
    const parsed = new URL(rawOrigin);
    const localHost = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname.toLowerCase());
    if (
      (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && localHost)) ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== "/" ||
      parsed.search ||
      parsed.hash
    ) {
      return null;
    }
    if (requestHost && parsed.host.toLowerCase() !== requestHost) return null;
    if (!configuredSiteUrl && !requestHost) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}
