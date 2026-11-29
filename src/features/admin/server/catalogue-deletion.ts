import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { cleanUpAdminMedia } from "./media-cleanup";

type DeletionResult =
  | { status: "removed" | "cleanup_pending" }
  | { status: "failed"; code: string };

/** One record transaction removes all media metadata; Storage cleanup completes in the same action. */
export async function deleteAdminCatalogueRecord(
  supabase: SupabaseClient<Database>,
  kind: "collection" | "offer",
  id: string,
): Promise<DeletionResult> {
  const result =
    kind === "collection"
      ? await supabase.rpc("delete_collection", { p_collection_id: id })
      : await supabase.rpc("delete_offer", { p_offer_id: id });
  if (result.error && result.error.code !== "P0002")
    return { status: "failed", code: result.error.code };
  let paths = result.data ?? [];
  if (result.error?.code === "P0002") {
    // A retried request may find the record already removed. Finish its queued files instead.
    const pending = await supabase
      .from("admin_media_cleanup")
      .select("storage_path")
      .like("storage_path", `${kind === "collection" ? "collections" : "offers"}/${id}/%`);
    if (pending.error) return { status: "cleanup_pending" };
    paths = (pending.data ?? []).map((item) => item.storage_path);
  }
  return { status: (await cleanUpAdminMedia(supabase, paths)) ? "removed" : "cleanup_pending" };
}
