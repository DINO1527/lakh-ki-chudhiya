import Link from "next/link";
import {
  AdminNotice,
  AdminPageHeader,
  AdminSectionHeading,
} from "@/features/admin/components/admin-ui";
import { PaymentSettingsForm } from "@/features/admin/components/payment-settings-form";
import { requireStaff } from "@/features/admin/server/access";
import { logAdminQueryFailure } from "@/features/admin/server/action-logger";
import { getPayHereConfig } from "@/features/payments/server/payhere";
export default async function CommerceSettingsPage() {
  const { supabase } = await requireStaff(["owner"]);
  const { data, error } = await supabase
    .from("store_settings")
    .select(
      "singleton, cod_enabled, card_enabled, cod_max_total_minor, whatsapp_number, updated_at",
    )
    .eq("singleton", true)
    .maybeSingle();
  if (error) logAdminQueryFailure("loadPaymentSettings", "store_settings", error.code);
  const config = getPayHereConfig();
  return (
    <>
      <AdminPageHeader eyebrow="Store setup" title="Checkout & payments" />
      {!data || error ? (
        <AdminNotice tone="error">
          Checkout settings could not be loaded. The latest database migration may be required.{" "}
          <Link href="/admin/settings/commerce">Reload settings</Link>
        </AdminNotice>
      ) : (
        <section
          aria-labelledby="payment-settings-heading"
          className="admin-panel admin-panel--narrow"
        >
          <AdminSectionHeading
            eyebrow="Payment methods"
            id="payment-settings-heading"
            title="Card & cash on delivery"
          />
          <p>
            Card gateway:{" "}
            {config
              ? config.mode + " deployment gate configured"
              : "unavailable · setup and verification required"}
            . No payment secrets are stored in this form.
          </p>
          <PaymentSettingsForm settings={data} cardReady={Boolean(config)} />
          <div className="admin-readonly-setting">
            <strong>Payment operations</strong>
            <p>
              Review saved payment states and gateway references in Orders. Pending or disputed
              attempts need provider reconciliation before another charge or order cancellation.
              Refunds must be completed with the provider before the owner records them here.
            </p>
            <Link href="/admin/orders">Manage orders & payments</Link>
          </div>
        </section>
      )}
    </>
  );
}
