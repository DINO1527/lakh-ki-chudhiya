import { requireStaff } from "@/features/admin/server/access";
import { loadDistricts } from "@/features/delivery/server/data";
import { DistrictEditor } from "@/features/delivery/components/district-editor";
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
      <p className="eyebrow">Delivery</p>
      <h1>District delivery dashboard</h1>
      <div className="admin-panel">
        <p>
          {districts.filter((d) => d.is_active).length} of {districts.length} districts enabled ·{" "}
          {districts.filter((d) => d.is_active && d.cod_enabled).length} districts allow COD
        </p>
        <p>
          {products.error ? "Product weight check unavailable" : (products.count ?? 0)} published
          products need a complete-set weight.
        </p>
        <p>
          Each order pays one district delivery fee. Weight above the district allowance requires
          staff review; any additional charge is entered in Orders before payment.
        </p>
      </div>
      {role === "owner" ? (
        districts.map((d) => <DistrictEditor key={d.code + d.updated_at} district={d} />)
      ) : (
        <p>Only the owner can change district rates.</p>
      )}
    </>
  );
}
