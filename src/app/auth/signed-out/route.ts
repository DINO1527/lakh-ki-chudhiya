import { type NextRequest, NextResponse } from "next/server";

export function GET(request: NextRequest): NextResponse {
  const destination =
    request.nextUrl.searchParams.get("audience") === "admin"
      ? "/admin/login"
      : "/account/login?status=signed-out";
  return new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Signed out | Lacora</title><script src="/auth-logout.js" defer></script></head><body><main><h1>You have been signed out.</h1><a id="sign-in" href="${destination}">Continue to sign in</a></main></body></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store, max-age=0",
        "Clear-Site-Data": '"cache", "storage"',
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'none'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'",
      },
    },
  );
}
