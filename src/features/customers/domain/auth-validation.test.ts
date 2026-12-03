import { describe, expect, it } from "vitest";
import { validAuthEmail, validNewPassword, hasRecentRecovery } from "./auth-validation";
import { safeCustomerReturnPath } from "./auth-navigation";
import { customerAuthErrorCode } from "./auth-errors";

describe("authentication boundaries", () => {
  it.each([null, "", "a@", "a b@example.com", "a@example", "x".repeat(255) + "@example.com"])(
    "rejects invalid email %s",
    (value) => expect(validAuthEmail(value)).toBe(false),
  );
  it("accepts normalised email input", () =>
    expect(validAuthEmail(" Shopper@Example.com ")).toBe(true));
  it("enforces minimum, maximum and matching passwords", () => {
    expect(validNewPassword("a".repeat(11), "a".repeat(11))).toBe(false);
    expect(validNewPassword("a".repeat(12), "a".repeat(12))).toBe(true);
    expect(validNewPassword("a".repeat(129), "a".repeat(129))).toBe(false);
    expect(validNewPassword("long enough password", "different password")).toBe(false);
  });
  it.each([
    "https://evil.test",
    "//evil.test",
    "/admin",
    "/account/../admin",
    "/account?next=https://evil.test",
  ])("blocks untrusted return path %s", (path) =>
    expect(safeCustomerReturnPath(path)).toBe("/account"),
  );
  it.each(["invalid_credentials", "email_not_confirmed", "user_not_found"])(
    "hides login account state %s",
    (code) => expect(customerAuthErrorCode({ code }, "login")).toBe("credentials"),
  );
  it("requires a recent recovery authentication method", () => {
    const now = 2_000_000;
    expect(hasRecentRecovery({ amr: [{ method: "recovery", timestamp: 1990 }] }, now)).toBe(true);
    expect(hasRecentRecovery({ amr: [{ method: "password", timestamp: 1990 }] }, now)).toBe(false);
    expect(hasRecentRecovery({ amr: [{ method: "recovery", timestamp: 1000 }] }, now)).toBe(false);
    expect(hasRecentRecovery({ amr: [{ method: "recovery", timestamp: 2001 }] }, now)).toBe(false);
    expect(hasRecentRecovery({ amr: [null, "recovery"] }, now)).toBe(false);
  });
});
