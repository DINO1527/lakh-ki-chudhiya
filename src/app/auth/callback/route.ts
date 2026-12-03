import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { safeCustomerReturnPath } from "@/features/customers/domain/auth-navigation";
import { trustedCallbackOrigin } from "@/features/customers/domain/auth-site-origin";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const origin = trustedCallbackOrigin(
    request.url,
    request.headers.get("host"),
    process.env.NEXT_PUBLIC_SITE_URL,
  );
  if (!origin)
    return new NextResponse(
      "Sign-in links are not configured for this address. Return to the store and try again.",
      {
        status: 400,
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
          "Referrer-Policy": "no-referrer",
        },
      },
    );
  const code = request.nextUrl.searchParams.get("code");
  const admin = request.nextUrl.searchParams.get("audience") === "admin";
  const next = admin ? "/admin" : safeCustomerReturnPath(request.nextUrl.searchParams.get("next"));
  const authError = request.nextUrl.searchParams.get("error");
  const isGoogleFlow = request.nextUrl.searchParams.get("flow") === "google";
  if (!isSupabaseServerConfigured()) {
    return privateRedirect(loginUrl(origin, next, "setup"));
  }
  if (authError) return privateRedirect(authFailureUrl(origin, next, isGoogleFlow));
  if (!code) {
    return privateRedirect(authFailureUrl(origin, next, isGoogleFlow));
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return privateRedirect(authFailureUrl(origin, next, isGoogleFlow));
  const { data: verified, error: userError } = await supabase.auth.getUser();
  if (userError || !verified.user || !verified.user.email_confirmed_at) {
    await supabase.auth.signOut();
    return privateRedirect(authFailureUrl(origin, next, isGoogleFlow));
  }
  if (admin) {
    const { data: membership, error: membershipError } = await supabase
      .from("staff_members")
      .select("user_id")
      .eq("user_id", verified.user.id)
      .eq("is_active", true)
      .maybeSingle();
    if (membershipError || !membership) {
      await supabase.auth.signOut();
      return privateRedirect(loginUrl(origin, next, "credentials"));
    }
  }
  return privateRedirect(new URL(next, origin));
}

function loginUrl(origin: string, next: string, error: string): URL {
  const login = new URL(next === "/admin" ? "/admin/login" : "/account/login", origin);
  login.searchParams.set("error", error);
  if (next !== "/account") login.searchParams.set("next", next);
  return login;
}

function authFailureUrl(origin: string, next: string, isGoogleFlow: boolean): URL {
  if (next === "/account/reset-password") {
    return new URL("/account/reset-password?error=callback", origin);
  }
  return loginUrl(origin, next, isGoogleFlow ? "oauth" : "callback");
}

function privateRedirect(url: URL): NextResponse {
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
