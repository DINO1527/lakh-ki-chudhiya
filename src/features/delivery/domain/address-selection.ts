import type { SavedAddress } from "./types";
import type { CheckoutDetails } from "@/features/orders/domain/checkout-validation";
export function preferredAddress(addresses: readonly SavedAddress[]): SavedAddress | undefined {
  return addresses.find((address) => address.is_default) ?? addresses[0];
}
export function applyDeliveryAddress(
  values: CheckoutDetails,
  address: SavedAddress,
): CheckoutDetails {
  return {
    ...values,
    customerName: address.recipient_name,
    customerPhone: address.phone,
    deliveryAddress: address.address,
    deliveryCity: address.city,
    deliveryDistrict: address.district_code ?? "",
    deliveryPostalCode: address.postal_code,
  };
}
