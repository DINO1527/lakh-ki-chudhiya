import { requireStaff } from "../server/access";
import { retryAdminMediaCleanup } from "../server/media-cleanup-actions";
import { AdminSubmitButton } from "./admin-submit-button";

export async function AdminMediaCleanupNotice({
  workspace,
}: Readonly<{ workspace: "offers" | "collections" }>) {
  const { supabase } = await requireStaff();
  const { count, error } = await supabase
    .from("admin_media_cleanup")
    .select("storage_path", { count: "exact", head: true });
  if (error || !count) return null;
  return (
    <aside className="admin-alert" role="status">
      <p>
        {count} older private image file{count === 1 ? " still needs" : "s still need"} cleanup. The
        record changes are already saved. Retry removes only leftover files.
      </p>
      <form action={retryAdminMediaCleanup}>
        <input name="workspace" type="hidden" value={workspace} />
        <AdminSubmitButton icon="retry" pendingLabel="Removing leftover files…">
          Retry image cleanup
        </AdminSubmitButton>
      </form>
    </aside>
  );
}
