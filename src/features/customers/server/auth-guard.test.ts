import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ headers: vi.fn(), context: vi.fn(), limit: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(path);
  },
}));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: mocks.context }));
import { guardAuthAttempt } from "./auth-guard";

describe("auth request protection", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.headers.mockResolvedValue(
      new Headers({
        origin: "https://store.test",
        host: "store.test",
        "cf-connecting-ip": "192.0.2.1",
      }),
    );
    mocks.context.mockResolvedValue({ env: { AUTH_RATE_LIMITER: { limit: mocks.limit } } });
    mocks.limit.mockResolvedValue({ success: true });
  });
  it("checks both IP and email without passing raw personal data to the limiter", async () => {
    await guardAuthAttempt("/account/login", "Shopper@Example.com");
    expect(mocks.limit).toHaveBeenCalledTimes(2);
    for (const [input] of mocks.limit.mock.calls) expect(input.key).toMatch(/^[a-f0-9]{64}$/);
  });
  it("uses the same account key across login and registration", async () => {
    await guardAuthAttempt("/account/login", "Shopper@Example.com");
    await guardAuthAttempt("/account/register", " shopper@example.com ");
    expect(mocks.limit.mock.calls[1][0]).toEqual(mocks.limit.mock.calls[3][0]);
  });
  it("rejects cross-site mutations before reaching the limiter", async () => {
    mocks.headers.mockResolvedValue(
      new Headers({ origin: "https://evil.test", host: "store.test" }),
    );
    await expect(guardAuthAttempt("/admin/login")).rejects.toThrow("error=credentials");
    expect(mocks.limit).not.toHaveBeenCalled();
  });
  it("rejects requests without an Origin", async () => {
    mocks.headers.mockResolvedValue(new Headers({ host: "store.test" }));
    await expect(guardAuthAttempt("/account/login")).rejects.toThrow("error=credentials");
  });
  it("blocks repeated attempts", async () => {
    mocks.limit.mockResolvedValue({ success: false });
    await expect(guardAuthAttempt("/account/login", "shopper@example.com")).rejects.toThrow(
      "error=rate-limit",
    );
  });
  it("fails closed when hosted bindings are absent", async () => {
    mocks.context.mockRejectedValue(new Error("No Worker context"));
    await expect(guardAuthAttempt("/account/login")).rejects.toThrow("error=setup");
  });
  it("ignores spoofed forwarded-for IPs", async () => {
    await guardAuthAttempt("/account/login");
    mocks.headers.mockResolvedValue(
      new Headers({
        origin: "https://store.test",
        host: "store.test",
        "cf-connecting-ip": "192.0.2.1",
        "x-forwarded-for": "192.0.2.99",
      }),
    );
    await guardAuthAttempt("/admin/login");
    expect(mocks.limit.mock.calls[0][0]).toEqual(mocks.limit.mock.calls[1][0]);
  });
});
