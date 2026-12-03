import { describe, expect, it } from "vitest";
import {
  accountOrderReturn,
  orderFilter,
  orderHistoryHref,
  orderPage,
  validateAccountDetails,
  type AccountDetails,
} from "./account";
import { safeCustomerReturnPath } from "./auth-navigation";
const details: AccountDetails = {
  full_name: "Fixture shopper",
  phone: "",
  delivery_address: "",
  delivery_city: "",
  delivery_postal_code: "",
};
describe("account editing and navigation", () => {
  it("allows optional contact/address details to remain blank", () =>
    expect(validateAccountDetails(details)).toEqual({}));
  it("requires both street and city and rejects an orphan postal code", () => {
    expect(validateAccountDetails({ ...details, delivery_address: "10 Test Road" })).toHaveProperty(
      "delivery_city",
    );
    expect(validateAccountDetails({ ...details, delivery_city: "Test City" })).toHaveProperty(
      "delivery_address",
    );
    expect(validateAccountDetails({ ...details, delivery_postal_code: "10000" })).toHaveProperty(
      "delivery_address",
    );
  });
  it("rejects invalid and oversized contact input", () => {
    expect(
      validateAccountDetails({
        ...details,
        full_name: "  ",
        phone: "abc",
        delivery_city: "x".repeat(101),
      }),
    ).toMatchObject({
      full_name: expect.any(String),
      phone: expect.any(String),
      delivery_city: expect.any(String),
    });
    expect(validateAccountDetails({ ...details, phone: "+94 (77) 123-4567" })).toEqual({});
  });
  it.each(["-1", "0", "1.5", "999999", "<script>", null])("bounds page input %s", (value) =>
    expect(orderPage(value)).toBe(1),
  );
  it("preserves only supported order filter/page state", () => {
    expect(orderHistoryHref("delivered", 2)).toBe("/account/orders?filter=delivered&page=2");
    expect(orderFilter("bogus")).toBe("all");
    expect(accountOrderReturn("/account/orders?filter=active&page=3&next=https://evil.test")).toBe(
      "/account/orders?filter=active&page=3",
    );
  });
  it.each([
    "https://evil.test",
    "//evil.test",
    "/account/orders/../../admin",
    "/account/orders-other",
    "/admin",
  ])("rejects unsafe back destinations %s", (value) =>
    expect(accountOrderReturn(value)).toBe("/account/orders"),
  );
  it("returns an expired sign-in to the requested account section", () => {
    expect(safeCustomerReturnPath("/account/profile")).toBe("/account/profile");
    expect(safeCustomerReturnPath("/account/security")).toBe("/account/security");
  });
});
