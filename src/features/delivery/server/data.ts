import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export async function loadDistricts() {
  const s = await createSupabaseServerClient();
  const { data, error } = await s.from("delivery_districts").select("*").order("name");
  if (error) throw new Error("Delivery districts could not be loaded.");
  return data ?? [];
}
export async function loadAddresses(
  s: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string,
) {
  const { data, error } = await s
    .from("customer_addresses")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(10);
  if (error) throw new Error("Saved addresses could not be loaded.");
  return data ?? [];
}
