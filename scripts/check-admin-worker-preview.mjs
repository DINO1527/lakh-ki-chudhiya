// Read-only anonymous smoke checks. Start a local workerd preview first.
const baseUrl = process.env.ADMIN_PREVIEW_URL ?? "http://127.0.0.1:8788";
if (!["localhost", "127.0.0.1"].includes(new URL(baseUrl).hostname)) {
  throw new Error("This smoke script is scoped to a local preview.");
}
const health = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(20000) });
if (!health.ok || (await health.json()).status !== "ok") throw new Error("Worker health failed");
console.log("PASS Worker health");
for (const path of [
  "/admin/inventory",
  "/admin/orders",
  "/admin/products/new",
  "/admin/collections",
  "/admin/offers",
]) {
  const response = await fetch(`${baseUrl}${path}`, {
    redirect: "manual",
    signal: AbortSignal.timeout(20000),
  });
  const html = await response.text();
  const loginRedirect =
    [303, 307, 308].includes(response.status) &&
    (response.headers.get("location") ?? "").includes("/admin/login");
  const streamedRedirect = html.includes("NEXT_REDIRECT") && html.includes("/admin/login");
  if (!loginRedirect && !streamedRedirect) throw new Error(`${path}: missing staff gate`);
  if (!(response.headers.get("cache-control") ?? "").includes("no-store"))
    throw new Error(`${path}: missing private cache protection`);
  if (html.includes("Preparing your experience"))
    throw new Error(`${path}: storefront loading fallback leaked into admin`);
  if (html.includes("Stock by SKU")) throw new Error(`${path}: anonymous stock data rendered`);
  console.log(`PASS ${path}: staff gate, no-store, admin-only fallback`);
}
for (const kind of ["success", "error", "delivery", "save", "confirm", "processing"]) {
  const response = await fetch(`${baseUrl}/animations/feedback/${kind}.json`, {
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json();
  if (!response.ok || !data.layers?.length || data.assets?.length)
    throw new Error(`${kind}: invalid/local-shape animation expected`);
  console.log(`PASS ${kind}: local animation asset`);
}
