export const CUSTOMERS_PER_PAGE = 30;
export type AdminCustomer = {
  userId: string;
  name: string;
  email: string;
  phone: string;
  orderCount: number;
  lastOrderReference: string;
  lastOrderStatus: string;
  lastOrderAt: string;
};
export function parseCustomerPage(
  value: unknown,
): { customers: AdminCustomer[]; total: number; page: number } | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("customers" in value) ||
    !("total" in value) ||
    !("page" in value) ||
    typeof value.total !== "number" ||
    !Number.isSafeInteger(value.total) ||
    value.total < 0 ||
    typeof value.page !== "number" ||
    !Number.isSafeInteger(value.page) ||
    value.page < 1 ||
    !Array.isArray(value.customers) ||
    value.customers.length > CUSTOMERS_PER_PAGE
  )
    return null;
  const customers: AdminCustomer[] = [];
  for (const row of value.customers) {
    if (
      typeof row !== "object" ||
      row === null ||
      ![
        row.userId,
        row.name,
        row.email,
        row.phone,
        row.lastOrderReference,
        row.lastOrderStatus,
        row.lastOrderAt,
      ].every((field) => typeof field === "string") ||
      !Number.isSafeInteger(row.orderCount) ||
      row.orderCount < 1
    )
      return null;
    customers.push(row);
  }
  if (customers.length > value.total) return null;
  return { customers, total: value.total, page: value.page };
}
