import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  scope: undefined as Promise<unknown> | undefined,
  configured: vi.fn(),
  user: vi.fn(),
  member: vi.fn(),
  eq: vi.fn(),
}));
vi.mock("server-only", () => ({}));
// Simulate a fresh React request cache per test; runtime isolation is React's responsibility.
vi.mock("react", () => ({
  cache: (fn: () => Promise<unknown>) => () => {
    mocks.scope ??= fn();
    return mocks.scope;
  },
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  isSupabaseServerConfigured: mocks.configured,
  createSupabaseServerClient: async () => ({
    auth: { getUser: mocks.user },
    from: () => {
      const q = {
        select: () => q,
        eq: (...args: unknown[]) => {
          mocks.eq(...args);
          return q;
        },
        maybeSingle: mocks.member,
      };
      return q;
    },
  }),
}));
import { requireStaff } from "./access";
describe("request-scoped staff authorization policy", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.scope = undefined;
    mocks.configured.mockReturnValue(true);
    mocks.user.mockResolvedValue({ data: { user: { id: "staff-a" } }, error: null });
    mocks.member.mockResolvedValue({ data: { role: "staff" }, error: null });
  });
  it("reuses identity within a request and enforces the role on every call", async () => {
    await requireStaff();
    await requireStaff(["staff"]);
    await expect(requireStaff(["owner"])).rejects.toThrow("forbidden");
    expect(mocks.user).toHaveBeenCalledOnce();
    expect(mocks.member).toHaveBeenCalledOnce();
    expect(mocks.eq).toHaveBeenCalledWith("is_active", true);
  });
  it("reads a new identity in a fresh request scope", async () => {
    expect((await requireStaff()).user.id).toBe("staff-a");
    mocks.scope = undefined;
    mocks.user.mockResolvedValue({ data: { user: { id: "owner-b" } }, error: null });
    mocks.member.mockResolvedValue({ data: { role: "owner" }, error: null });
    expect((await requireStaff(["owner"])).user.id).toBe("owner-b");
    expect(mocks.user).toHaveBeenCalledTimes(2);
  });
  it("denies missing sessions and inactive membership", async () => {
    mocks.user.mockResolvedValue({ data: { user: null }, error: null });
    await expect(requireStaff()).rejects.toThrow("/admin/login");
    mocks.scope = undefined;
    mocks.user.mockResolvedValue({ data: { user: { id: "inactive" } }, error: null });
    mocks.member.mockResolvedValue({ data: null, error: null });
    await expect(requireStaff()).rejects.toThrow("unauthorized");
  });
});
