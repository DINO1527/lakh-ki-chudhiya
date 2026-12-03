import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  signIn: vi.fn(),
  getUser: vi.fn(),
  getClaims: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  guard: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ origin: "https://store.test", host: "store.test" }),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(path);
  },
}));
vi.mock("./auth-guard", () => ({ guardAuthAttempt: mocks.guard }));
vi.mock("./auth-config", () => ({ isGoogleSsoEnabled: () => false }));
vi.mock("./access", () => ({ requireCustomer: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  isSupabaseServerConfigured: () => true,
  createSupabaseServerClient: async () => ({
    auth: {
      signUp: mocks.signUp,
      signInWithPassword: mocks.signIn,
      getUser: mocks.getUser,
      getClaims: mocks.getClaims,
      updateUser: mocks.updateUser,
      signOut: mocks.signOut,
    },
  }),
}));
import { registerCustomer, setPasswordFromRecovery, signInCustomer } from "./auth-actions";

function registration(password = "fixture password words"): FormData {
  const form = new FormData();
  form.set("email", "Shopper@Example.com");
  form.set("full_name", "Fixture shopper");
  form.set("password", password);
  form.set("confirm_password", password);
  return form;
}
describe("auth server mutations", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://store.test");
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    mocks.signIn.mockResolvedValue({ error: null });
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "fixture", email_confirmed_at: "2026-12-03" } },
      error: null,
    });
  });
  it("rejects short passwords before Supabase even when HTML validation is bypassed", async () => {
    await expect(registerCustomer(registration("short"))).rejects.toThrow("error=invalid");
    expect(mocks.signUp).not.toHaveBeenCalled();
  });
  it("rejects mismatched passwords on the server", async () => {
    const form = registration();
    form.set("confirm_password", "different password");
    await expect(registerCustomer(form)).rejects.toThrow("error=invalid");
    expect(mocks.signUp).not.toHaveBeenCalled();
  });
  it("normalises email and restricts signup metadata to name", async () => {
    const form = registration();
    form.set("role", "owner");
    await expect(registerCustomer(form)).rejects.toThrow("status=check-email");
    expect(mocks.signUp.mock.calls[0][0]).toMatchObject({
      email: "shopper@example.com",
      options: { data: { full_name: "Fixture shopper" } },
    });
    expect(mocks.signUp.mock.calls[0][0].options.data).not.toHaveProperty("role");
  });
  it("gives duplicate and new addresses the same confirmation response", async () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.signUp.mockResolvedValue({
      data: {},
      error: { code: "user_already_exists", status: 422 },
    });
    await expect(registerCustomer(registration())).rejects.toThrow("status=check-email");
    expect(log.mock.calls.flat().join()).not.toContain("shopper@example.com");
    log.mockRestore();
  });
  it("signs out an unexpected auto-confirmed signup session", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: {} }, error: null });
    await expect(registerCustomer(registration())).rejects.toThrow("error=setup");
    expect(mocks.signOut).toHaveBeenCalled();
  });
  it("rejects an unverified login with a generic error", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "fixture" } }, error: null });
    await expect(signInCustomer(registration())).rejects.toThrow("error=credentials");
    expect(mocks.signOut).toHaveBeenCalled();
  });
  it("does not allow an ordinary login session to reset a password", async () => {
    mocks.getClaims.mockResolvedValue({
      data: { claims: { amr: [{ method: "password", timestamp: Date.now() / 1000 }] } },
      error: null,
    });
    await expect(setPasswordFromRecovery(registration())).rejects.toThrow("error=invalid");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it("revokes the session after a successful recovery update", async () => {
    const form = registration();
    form.set("new_password", "fixture password words");
    mocks.getClaims.mockResolvedValue({
      data: { claims: { amr: [{ method: "recovery", timestamp: Date.now() / 1000 - 10 }] } },
      error: null,
    });
    mocks.updateUser.mockResolvedValue({ error: null });
    await expect(setPasswordFromRecovery(form)).rejects.toThrow("/auth/signed-out");
    expect(mocks.updateUser).toHaveBeenCalledWith({ password: "fixture password words" });
    expect(mocks.signOut).toHaveBeenCalled();
  });
});
