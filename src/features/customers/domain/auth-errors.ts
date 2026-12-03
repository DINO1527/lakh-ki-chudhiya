type AuthFailure = {
  code?: string | null;
  status?: number;
};

const RATE_LIMIT_CODES = new Set([
  "over_email_send_rate_limit",
  "over_request_rate_limit",
  "over_sms_send_rate_limit",
  "too_many_requests",
]);

const PROVIDER_SETUP_CODES = new Set([
  "email_provider_disabled",
  "provider_disabled",
  "signup_disabled",
  "unsupported_provider",
]);

export function customerAuthErrorCode(
  failure: AuthFailure,
  flow: "login" | "register" | "google",
): string {
  const code = failure.code?.toLowerCase() ?? "";

  if (failure.status === 429 || RATE_LIMIT_CODES.has(code)) return "rate-limit";
  if (flow === "google" && PROVIDER_SETUP_CODES.has(code)) return "provider-unavailable";
  if (flow === "register" && code === "weak_password") return "password";
  if (flow === "register" && ["email_address_invalid", "validation_failed"].includes(code)) {
    return "invalid";
  }
  if (flow === "register" && code === "redirect_to_not_allowed") return "setup";
  if (flow === "register" && PROVIDER_SETUP_CODES.has(code)) return "email-unavailable";
  return flow === "login" ? "credentials" : flow === "google" ? "oauth" : "registration";
}
