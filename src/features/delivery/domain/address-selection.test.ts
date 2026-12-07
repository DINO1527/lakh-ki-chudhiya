import { describe, expect, it } from "vitest";
import { preferredAddress, applyDeliveryAddress } from "./address-selection";
import type { SavedAddress } from "./types";
const address = (id: string, is_default = false): SavedAddress => ({
  id,
  is_default,
  user_id: "customer",
  label: id,
  recipient_name: "Test Recipient",
  phone: "0771234567",
  address: "1 Fixture Lane",
  city: "Fixture Town",
  district_code: "colombo",
  postal_code: "10100",
  updated_at: "2026-12-07T00:00:00Z",
});
describe("checkout saved addresses", () => {
  it("prefers the marked default over the first address", () =>
    expect(preferredAddress([address("recent"), address("home", true)])?.id).toBe("home"));
  it("uses the first address when no default exists and handles an empty book", () => {
    expect(preferredAddress([address("recent")])?.id).toBe("recent");
    expect(preferredAddress([])).toBeUndefined();
  });
  it("copies delivery and recipient fields while preserving email and order note", () => {
    const result = applyDeliveryAddress(
      {
        customerName: "Old",
        customerPhone: "0000000000",
        customerEmail: "test@example.test",
        deliveryNote: "Gift",
        deliveryAddress: "Old",
        deliveryCity: "Old",
        deliveryDistrict: "gampaha",
        deliveryPostalCode: "",
      },
      address("home"),
    );
    expect(result).toEqual({
      customerName: "Test Recipient",
      customerPhone: "0771234567",
      customerEmail: "test@example.test",
      deliveryNote: "Gift",
      deliveryAddress: "1 Fixture Lane",
      deliveryCity: "Fixture Town",
      deliveryDistrict: "colombo",
      deliveryPostalCode: "10100",
    });
  });
  it("requires a district for incomplete legacy addresses", () => {
    const incomplete = { ...address("old"), district_code: null };
    const result = applyDeliveryAddress(
      {
        customerName: "",
        customerPhone: "",
        customerEmail: "",
        deliveryNote: "",
        deliveryAddress: "",
        deliveryCity: "",
        deliveryPostalCode: "",
      },
      incomplete,
    );
    expect(result.deliveryDistrict).toBe("");
  });
});
