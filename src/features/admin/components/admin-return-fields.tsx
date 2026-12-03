export function AdminReturnFields({
  query,
  page,
  view,
  section,
}: Readonly<{ query: string; page: number; view: "list" | "edit"; section: string }>) {
  return (
    <>
      <input name="return_q" type="hidden" value={query} />
      <input name="return_page" type="hidden" value={page} />
      <input name="return_view" type="hidden" value={view} />
      <input name="return_section" type="hidden" value={section} />
    </>
  );
}
