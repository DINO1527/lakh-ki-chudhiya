"use server";

import { guardAuthAttempt } from "./auth-guard";
import { validAuthEmail, validNewPassword, hasRecentRecovery } from "../domain/auth-validation";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { trustedSiteOrigin } from "../domain/auth-site-origin";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { customerAuthErrorCode } from "../domain/auth-errors";
import { safeCustomerReturnPath } from "../domain/auth-navigation";
import { isGoogleSsoEnabled } from "./auth-config";

type CustomerAuthFailureEvent =
  | "customer_signup_failed"
  | "customer_google_signin_failed"
  | "customer_confirmation_resend_failed"
  | "customer_password_reset_request_failed";

export async function signInCustomer(formData: FormData): Promise<never> {
  await guardAuthAttempt("/account/login", formData.get("email"));
  if (!isSupabaseServerConfigured()) redirect("/account/login?error=setup");
  const email = formData.get("email");
  const password = formData.get("password");
  const next = safeCustomerReturnPath(formData.get("next"));
  if (
    !validAuthEmail(email) ||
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
  const { data: verified, error: userError } = await supabase.auth.getUser();
  if (userError || !verified.user?.email_confirmed_at) {
    await supabase.auth.signOut();
    redirect(`/account/login?error=credentials&next=${encodeURIComponent(next)}`);
  }
  redirect(next);
}

export async function registerCustomer(formData: FormData): Promise<never> {
  await guardAuthAttempt("/account/register", formData.get("email"));
  if (!isSupabaseServerConfigured()) redirect("/account/register?error=setup");
  const email = formData.get("email");
  const password = formData.get("password");
  const confirmPassword = formData.get("confirm_password");
  const fullName = formData.get("full_name");
  const next = safeCustomerReturnPath(formData.get("next"));
  if (
    !validAuthEmail(email) ||
    !validNewPassword(password, confirmPassword) ||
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
    if (["user_already_exists", "email_exists"].includes(error.code ?? "")) {
      redirect(`/account/register?status=check-email&next=${encodeURIComponent(next)}`);
    }
    const code = customerAuthErrorCode(error, "register");
    redirect(`/account/register?error=${code}&next=${encodeURIComponent(next)}`);
  }
  if (data.session) {
    // Fail closed when the hosted project accidentally disables email verification.
    await supabase.auth.signOut();
    redirect("/account/register?error=setup");
  }
  redirect(`/account/register?status=check-email&next=${encodeURIComponent(next)}`);
}

export async function signInCustomerWithGoogle(formData: FormData): Promise<never> {
  const admin = formData.get("audience") === "admin";
  const loginPath = admin ? "/admin/login" : "/account/login";
  await guardAuthAttempt(loginPath);
  const next = admin ? "/admin" : safeCustomerReturnPath(formData.get("next"));
  if (!isSupabaseServerConfigured()) {
    redirect(`${loginPath}?error=setup&next=${encodeURIComponent(next)}`);
  }
  if (!isGoogleSsoEnabled()) {
    redirect(`${loginPath}?error=provider-unavailable&next=${encodeURIComponent(next)}`);
  }

  const origin = trustedAuthSiteOrigin(await headers());
  if (!origin) redirect(`${loginPath}?error=setup&next=${encodeURIComponent(next)}`);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: authCallbackUrl(origin, next, "google", admin),
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url || !isSupabaseAuthUrl(data.url)) {
    if (error) logCustomerAuthFailure("customer_google_signin_failed", error);
    const code = error ? customerAuthErrorCode(error, "google") : "oauth";
    redirect(`${loginPath}?error=${code}&next=${encodeURIComponent(next)}`);
  }
  redirect(data.url);
}

export async function resendCustomerConfirmation(formData: FormData): Promise<never> {
  await guardAuthAttempt("/account/register", formData.get("email"));
  if (!isSupabaseServerConfigured()) redirect("/account/register?error=setup");
  const email = formData.get("email");
  const next = safeCustomerReturnPath(formData.get("next"));
  if (!validAuthEmail(email)) {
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
  await guardAuthAttempt("/account/forgot-password", formData.get("email"));
  if (!isSupabaseServerConfigured()) redirect("/account/forgot-password?error=setup");
  const email = formData.get("email");
  if (!validAuthEmail(email)) {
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
  revalidatePath("/", "layout");
  redirect("/auth/signed-out");
}

export async function setPasswordFromRecovery(formData: FormData): Promise<never> {
  await guardAuthAttempt("/account/reset-password", formData.get("email"));
  if (!isSupabaseServerConfigured()) redirect("/account/reset-password?error=setup");
  const supabase = await createSupabaseServerClient();
  const { data, error: userError } = await supabase.auth.getUser();
  const { data: verifiedClaims, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !verifiedClaims || !hasRecentRecovery(verifiedClaims.claims))
    redirect("/account/reset-password?error=invalid");
  const newPassword = formData.get("new_password");
  const confirmPassword = formData.get("confirm_password");
  if (userError || !data.user || !validNewPassword(newPassword, confirmPassword)) {
    redirect("/account/reset-password?error=invalid");
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) redirect("/account/reset-password?error=update");
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/auth/signed-out");
}

function authCallbackUrl(
  origin: string,
  next: string,
  flow: "email" | "google" = "email",
  admin = false,
): string {
  const callback = new URL("/auth/callback", origin);
  callback.searchParams.set("next", next);
  if (flow === "google") callback.searchParams.set("flow", flow);
  if (admin) callback.searchParams.set("audience", "admin");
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
  return trustedSiteOrigin(requestHeaders, process.env.NEXT_PUBLIC_SITE_URL);
}
