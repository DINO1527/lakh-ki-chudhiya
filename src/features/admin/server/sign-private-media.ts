import "server-only";
import type { requireStaff } from "./access";
import { logAdminQueryFailure } from "./action-logger";

/** Rows are supplied in the database's stable image order. */
export function selectMediaCovers<T extends { product_id: string }>(rows: readonly T[]): T[] {
  const covers = new Map<string, T>();
  for (const row of rows) if (!covers.has(row.product_id)) covers.set(row.product_id, row);
  return [...covers.values()];
}

/** Call only after requireStaff; private URLs are never shared-cached. */
export async function signPrivateMedia<T extends { storage_path: string }>(
  supabase: Awaited<ReturnType<typeof requireStaff>>["supabase"],
  rows: readonly T[],
): Promise<(T & { signedUrl: string | null })[]> {
  if (!rows.length) return [];
  const paths = [...new Set(rows.map((row) => row.storage_path))];
  try {
    const { data, error } = await supabase.storage
      .from("product-media")
      .createSignedUrls(paths, 300);
    if (error) logAdminQueryFailure("signPrivateMedia", "product-media", error.name);
    const urls = new Map(
      (error ? [] : (data ?? [])).map((item) => [item.path, item.error ? null : item.signedUrl]),
    );
    return rows.map((row) => ({ ...row, signedUrl: urls.get(row.storage_path) ?? null }));
  } catch {
    logAdminQueryFailure("signPrivateMedia", "product-media", "transport");
    return rows.map((row) => ({ ...row, signedUrl: null }));
  }
}
