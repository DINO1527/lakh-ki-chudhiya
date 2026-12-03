export default function AccountLoading() {
  return (
    <main className="customer-account account-loading" aria-busy="true" id="main-content">
      <p role="status">Opening your account…</p>
      <div aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </main>
  );
}
