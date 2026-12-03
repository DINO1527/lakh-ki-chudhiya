import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { completeMediaCleanup } from "../domain/media-cleanup";
import { logAdminActionFailure } from "./action-logger";

export async function cleanUpAdminMedia(
  supabase: SupabaseClient<Database>,
  paths: readonly string[],
): Promise<boolean> {
  const complete = await completeMediaCleanup(paths, {
    remove: async (batch) => !(await supabase.storage.from("product-media").remove(batch)).error,
    acknowledge: async (batch) =>
      !(await supabase.from("admin_media_cleanup").delete().in("storage_path", batch)).error,
  });
  if (!complete)
    logAdminActionFailure("cleanupPrivateMedia", "admin_media_cleanup", "retry_needed");
  return complete;
}
