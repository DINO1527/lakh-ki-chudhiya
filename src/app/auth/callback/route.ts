import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { safeCustomerReturnPath } from "@/features/customers/domain/auth-navigation";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeCustomerReturnPath(request.nextUrl.searchParams.get("next"));
  const authError = request.nextUrl.searchParams.get("error");
  const isGoogleFlow = request.nextUrl.searchParams.get("flow") === "google";
  if (!isSupabaseServerConfigured()) {
    return privateRedirect(loginUrl(request, next, "setup"));
  }
  if (authError) return privateRedirect(authFailureUrl(request, next, isGoogleFlow));
  if (!code) {
    return privateRedirect(authFailureUrl(request, next, isGoogleFlow));
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return privateRedirect(authFailureUrl(request, next, isGoogleFlow));
  return privateRedirect(new URL(next, request.url));
}

function loginUrl(request: NextRequest, next: string, error: string): URL {
  const login = new URL("/account/login", request.url);
  login.searchParams.set("error", error);
  if (next !== "/account") login.searchParams.set("next", next);
  return login;
}

function authFailureUrl(request: NextRequest, next: string, isGoogleFlow: boolean): URL {
  if (next === "/account/reset-password") {
    return new URL("/account/reset-password?error=callback", request.url);
  }
  return loginUrl(request, next, isGoogleFlow ? "oauth" : "callback");
}

function privateRedirect(url: URL): NextResponse {
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
