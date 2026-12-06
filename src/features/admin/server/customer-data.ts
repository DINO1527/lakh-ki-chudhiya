import "server-only";
import { requireStaff } from "./access";
import { logAdminQueryFailure } from "./action-logger";
import { parseCustomerPage } from "../domain/customer-page";

export async function getAdminCustomers(page = 1) {
  const { supabase } = await requireStaff();
  const requestedPage = Number.isSafeInteger(page) && page >= 1 && page <= 100000 ? page : 1;
  const { data, error } = await supabase.rpc("get_admin_customer_page", { p_page: requestedPage });
  const result = error ? null : parseCustomerPage(data);
  if (!result) {
    logAdminQueryFailure("loadCustomers", "orders", error?.code ?? "invalid_response");
    return { status: "error", customers: [], page: requestedPage, total: 0 } as const;
  }
  return { status: "ready", ...result } as const;
}
