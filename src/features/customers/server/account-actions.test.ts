import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  require: vi.fn(),
  rpc: vi.fn(),
  signIn: vi.fn(),
  update: vi.fn(),
  guard: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("./access", () => ({ requireCustomer: mocks.require }));
vi.mock("./auth-guard", () => ({ guardAuthAttempt: mocks.guard }));
import { saveAccountDetails, changeAccountPassword } from "./account-actions";
const initial = { status: "idle" as const, message: "" };
function profile() {
  const form = new FormData();
  for (const [name, value] of Object.entries({
    full_name: " Fixture shopper ",
    phone: "",
    delivery_address: "",
    delivery_city: "",
    delivery_postal_code: "",
  }))
    form.set(name, value);
  return form;
}
function password() {
  const form = new FormData();
  form.set("current_password", "fixture current");
  form.set("new_password", "fixture new password");
  form.set("confirm_password", "fixture new password");
  return form;
}
describe("account mutation failures and ownership", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.require.mockResolvedValue({
      supabase: {
        rpc: mocks.rpc,
        auth: { signInWithPassword: mocks.signIn, updateUser: mocks.update },
      },
      user: {
        id: "fixture-owner",
        email: "fixture@example.invalid",
        app_metadata: { providers: ["email"] },
      },
    });
    mocks.rpc.mockResolvedValue({ error: null });
    mocks.signIn.mockResolvedValue({ error: null });
    mocks.update.mockResolvedValue({ error: null });
  });
  it("validates on the server before writing", async () => {
    const form = profile();
    form.set("delivery_city", "Test City");
    expect(await saveAccountDetails(initial, form)).toMatchObject({
      status: "error",
      errors: { delivery_address: expect.any(String) },
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("ignores forged user IDs and roles and writes only allowed fields", async () => {
    const form = profile();
    form.set("user_id", "another-user");
    form.set("role", "owner");
    expect(await saveAccountDetails(initial, form)).toHaveProperty("status", "saved");
    expect(mocks.require).toHaveBeenCalledWith("/account/profile");
    expect(mocks.rpc).toHaveBeenCalledWith("save_customer_account_details", {
      p_full_name: "Fixture shopper",
      p_phone: "",
      p_delivery_address: "",
      p_delivery_city: "",
      p_delivery_postal_code: "",
    });
  });
  it("returns a safe retry message for database errors", async () => {
    mocks.rpc.mockResolvedValue({ error: { message: "private SQL detail" } });
    const state = await saveAccountDetails(initial, profile());
    expect(state.status).toBe("error");
    expect(state.message).not.toContain("SQL");
    expect(state.message).toContain("still here");
  });
  it("handles connection failures without returning submitted personal data", async () => {
    mocks.rpc.mockRejectedValue(new Error("private network details"));
    const state = await saveAccountDetails(initial, profile());
    expect(state.status).toBe("error");
    expect(JSON.stringify(state)).not.toContain("Fixture shopper");
  });
  it("never changes a password after a failed reauthentication", async () => {
    mocks.signIn.mockResolvedValue({ error: { code: "invalid_credentials" } });
    expect(await changeAccountPassword(initial, password())).toMatchObject({
      status: "error",
      errors: { current_password: expect.any(String) },
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("rejects password mismatch before calling the provider", async () => {
    const form = password();
    form.set("confirm_password", "different fixture");
    expect(await changeAccountPassword(initial, form)).toHaveProperty("status", "error");
    expect(mocks.signIn).not.toHaveBeenCalled();
  });
  it("uses the verified user's email for reauthentication", async () => {
    const form = password();
    form.set("email", "another@example.invalid");
    expect(await changeAccountPassword(initial, form)).toHaveProperty("status", "saved");
    expect(mocks.signIn).toHaveBeenCalledWith({
      email: "fixture@example.invalid",
      password: "fixture current",
    });
  });
});
