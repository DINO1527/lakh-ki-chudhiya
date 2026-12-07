export function AdminLoading({
  label = "Loading workspace",
  form = false,
}: Readonly<{ label?: string; form?: boolean }>) {
  return (
    <section aria-busy="true" aria-label={label} className="admin-loading">
      <p role="status">
        <span className="admin-button__spinner" aria-hidden="true" />
        {label}…
      </p>
      <div className="admin-loading__title" aria-hidden="true" />
      {form ? <div className="admin-loading__tabs" aria-hidden="true" /> : null}
      <div className="admin-panel" aria-hidden="true">
        {Array.from({ length: form ? 4 : 6 }, (_, index) => (
          <div className={form ? "admin-loading__field" : "admin-loading__row"} key={index} />
        ))}
      </div>
    </section>
  );
}
