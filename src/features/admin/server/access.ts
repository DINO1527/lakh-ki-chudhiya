import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";

export type StaffRole = "owner" | "staff";

// Request-scoped React memoization; never share a staff identity across requests.
const getStaffSession = cache(async () => {
  if (!isSupabaseServerConfigured()) redirect("/admin/login?error=setup");

  const supabase = await createSupabaseServerClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) redirect("/admin/login");

  const { data: membership, error: membershipError } = await supabase
    .from("staff_members")
    .select("role")
    .eq("user_id", userData.user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (membershipError || !membership) redirect("/admin/login?error=unauthorized");

  return { supabase, user: userData.user, role: membership.role };
});

export async function requireStaff(roles: readonly StaffRole[] = ["owner", "staff"]) {
  const session = await getStaffSession();
  if (!roles.includes(session.role)) redirect("/admin?error=forbidden");
  return session;
}
