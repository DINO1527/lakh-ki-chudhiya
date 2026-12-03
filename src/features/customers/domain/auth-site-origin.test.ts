import { describe, expect, it } from "vitest";
import { trustedSiteOrigin, trustedCallbackOrigin } from "./auth-site-origin";
const request = (origin: string, host: string) => new Headers({ origin, host });
describe("auth callback origins", () => {
  it("preserves a loopback callback host when Next reports its internal localhost URL", () => {
    expect(
      trustedCallbackOrigin(
        "http://localhost:3010/auth/callback",
        "127.0.0.1:3010",
        "http://localhost:3001",
      ),
    ).toBe("http://127.0.0.1:3010");
    expect(
      trustedCallbackOrigin("https://store.test/auth/callback", "evil.test", "https://store.test"),
    ).toBeNull();
    expect(trustedCallbackOrigin("https://evil.test/auth/callback", "evil.test")).toBeNull();
  });
  it("supports another loopback preview port without weakening hosted checks", () =>
    expect(
      trustedSiteOrigin(
        request("http://127.0.0.1:3010", "127.0.0.1:3010"),
        "http://localhost:3001",
      ),
    ).toBe("http://127.0.0.1:3010"));
  it("accepts the exact hosted origin", () =>
    expect(
      trustedSiteOrigin(request("https://store.test", "store.test"), "https://store.test"),
    ).toBe("https://store.test"));
  it("rejects hosted mismatch even when request host and origin agree", () =>
    expect(
      trustedSiteOrigin(request("https://evil.test", "evil.test"), "https://store.test"),
    ).toBeNull());
  it("rejects spoofed origins, public HTTP and invalid configuration", () => {
    expect(
      trustedSiteOrigin(request("https://evil.test", "store.test"), "https://store.test"),
    ).toBeNull();
    expect(
      trustedSiteOrigin(request("http://store.test", "store.test"), "http://store.test"),
    ).toBeNull();
    expect(
      trustedSiteOrigin(
        request("http://localhost:3010", "localhost:3010"),
        "http://localhost:3001/path",
      ),
    ).toBeNull();
    expect(
      trustedSiteOrigin(
        request("https://localhost.evil.test", "localhost.evil.test"),
        "http://localhost:3001",
      ),
    ).toBeNull();
  });
});
