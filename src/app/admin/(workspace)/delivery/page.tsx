import { AdminPageHeader } from "@/features/admin/components/admin-ui";
import { requireStaff } from "@/features/admin/server/access";
import { loadDistricts } from "@/features/delivery/server/data";
import { DistrictWorkspace } from "@/features/delivery/components/district-editor";
export const dynamic = "force-dynamic";
export default async function DeliveryDashboard() {
  const { role, supabase } = await requireStaff();
  const [districts, products] = await Promise.all([
    loadDistricts(),
    supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("status", "published")
      .is("average_set_weight_grams", null),
  ]);
  return (
    <>
      <AdminPageHeader
        eyebrow="Operations"
        title="Delivery"
        description="District rates, cash on delivery and weight allowances."
      />
      <DistrictWorkspace
        districts={districts}
        canEdit={role === "owner"}
        missingWeights={products.error ? null : (products.count ?? 0)}
      />
    </>
  );
}
