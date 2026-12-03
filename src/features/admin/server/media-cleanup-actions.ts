"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "./access";
import { cleanUpAdminMedia } from "./media-cleanup";

export async function retryAdminMediaCleanup(formData: FormData): Promise<never> {
  const returnPath =
    formData.get("workspace") === "offers" ? "/admin/offers" : "/admin/collections";
  const { supabase } = await requireStaff();
  const { data, error } = await supabase
    .from("admin_media_cleanup")
    .select("storage_path")
    .order("created_at")
    .limit(1_000);
  const complete =
    !error &&
    (await cleanUpAdminMedia(
      supabase,
      (data ?? []).map((item) => item.storage_path),
    ));
  revalidatePath(returnPath);
  redirect(`${returnPath}?cleanup=${complete ? "complete" : "pending"}`);
}
