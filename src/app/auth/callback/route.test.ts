import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const mocks = vi.hoisted(() => ({
  exchange: vi.fn(),
  getUser: vi.fn(),
  signOut: vi.fn(),
  membership: vi.fn(),
  client: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  isSupabaseServerConfigured: () => true,
  createSupabaseServerClient: mocks.client,
}));
import { GET } from "./route";

describe("OAuth callback authorisation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://store.test");
    mocks.exchange.mockResolvedValue({ error: null });
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "fixture-user", email_confirmed_at: "2026-12-03" } },
      error: null,
    });
    mocks.membership.mockResolvedValue({ data: null, error: null });
    const query = { select: () => query, eq: () => query, maybeSingle: mocks.membership };
    mocks.client.mockResolvedValue({
      auth: {
        exchangeCodeForSession: mocks.exchange,
        getUser: mocks.getUser,
        signOut: mocks.signOut,
      },
      from: () => query,
    });
  });
  it("requires staff membership even with a valid Google session", async () => {
    const response = await GET(
      new NextRequest(
        "https://store.test/auth/callback?code=fixture&flow=google&audience=admin&next=/admin",
      ),
    );
    expect(response.headers.get("location")).toContain("/admin/login?error=credentials");
    expect(mocks.signOut).toHaveBeenCalled();
  });
  it("permits verified active staff", async () => {
    mocks.membership.mockResolvedValue({ data: { user_id: "fixture-user" }, error: null });
    const response = await GET(
      new NextRequest("https://store.test/auth/callback?code=fixture&audience=admin"),
    );
    expect(response.headers.get("location")).toBe("https://store.test/admin");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it("does not trust an unverified email", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "fixture-user" } }, error: null });
    const response = await GET(new NextRequest("https://store.test/auth/callback?code=fixture"));
    expect(response.headers.get("location")).toContain("/account/login?error=callback");
    expect(mocks.signOut).toHaveBeenCalled();
  });
  it("blocks external redirect destinations", async () => {
    const response = await GET(
      new NextRequest("https://store.test/auth/callback?code=fixture&next=https://evil.test"),
    );
    expect(response.headers.get("location")).toBe("https://store.test/account");
  });
  it("does not accept expired or replayed codes", async () => {
    mocks.exchange.mockResolvedValue({ error: { code: "flow_state_expired" } });
    const response = await GET(
      new NextRequest("https://store.test/auth/callback?code=fixture&next=/account/reset-password"),
    );
    expect(response.headers.get("location")).toBe(
      "https://store.test/account/reset-password?error=callback",
    );
    expect(mocks.getUser).not.toHaveBeenCalled();
  });
});
