type Workspace = "collections" | "offers";

function listQuery(search: string, page: number): URLSearchParams {
  const query = new URLSearchParams();
  const normalized = search
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .slice(0, 64)
    .trim();
  if (normalized) query.set("q", normalized);
  if (Number.isSafeInteger(page) && page > 1 && page <= 99_999) query.set("page", String(page));
  return query;
}

export function adminListHref(workspace: Workspace, search = "", page = 1): string {
  const query = listQuery(search, page).toString();
  return `/admin/${workspace}${query ? `?${query}` : ""}`;
}

export function adminRecordResultHref(
  workspace: Workspace,
  id: string,
  key: string,
  value: string,
  formData?: FormData,
): string {
  const search = formData?.get("return_q");
  const page = formData?.get("return_page");
  const query = listQuery(
    typeof search === "string" ? search : "",
    typeof page === "string" && /^[0-9]{1,5}$/.test(page) ? Number(page) : 1,
  );
  query.set(key, value);
  if (formData?.get("return_view") === "list" && key === "order")
    return `/admin/${workspace}?${query}`;
  const sections =
    workspace === "collections"
      ? ["collection-details", "collection-photos", "collection-publish"]
      : ["offer-rule", "offer-banner", "offer-publish"];
  const requested = formData?.get("return_section");
  const next = formData?.get("next_section");
  if (key !== "error" && next === "complete") return `/admin/${workspace}?${query}`;
  const fallback =
    key === "banner" || (workspace === "offers" && key === "created")
      ? sections[1]
      : key === "image" || key === "order"
        ? sections[1]
        : sections[0];
  query.set(
    "section",
    key !== "error" && typeof next === "string" && sections.includes(next)
      ? next
      : typeof requested === "string" && sections.includes(requested)
        ? requested
        : fallback,
  );
  return `/admin/${workspace}/${encodeURIComponent(id)}?${query}`;
}
