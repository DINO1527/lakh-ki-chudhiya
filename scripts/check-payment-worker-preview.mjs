// Local anonymous / payment-disabled checks only. Never submits an accepted order or charge.
const base = process.env.PAYMENT_PREVIEW_URL ?? "http://localhost:8790";
if (!["127.0.0.1", "localhost"].includes(new URL(base).hostname))
  throw new Error("Payment smoke checks are restricted to a local Worker preview.");
const origin = new URL(base).origin;
async function check(path, init, verify, label) {
  const response = await fetch(`${base}${path}`, {
    ...init,
    redirect: "manual",
    signal: AbortSignal.timeout(20000),
  });
  const body = await response.text();
  if (!verify(response, body)) throw new Error(`${label}: failed (HTTP ${response.status})`);
  console.log(`PASS ${label}`);
}
const privateResponse = (response) =>
  (response.headers.get("cache-control") ?? "").includes("no-store");
await check(
  "/api/health",
  {},
  (response, body) => response.ok && JSON.parse(body).status === "ok",
  "Worker health",
);
await check(
  "/admin/settings/commerce",
  {},
  (response, body) =>
    privateResponse(response) &&
    ((response.headers.get("location") ?? "").includes("/admin/login") ||
      (body.includes("NEXT_REDIRECT") && body.includes("/admin/login"))),
  "Owner settings are staff gated and private",
);
await check(
  "/checkout",
  {},
  (response, body) =>
    response.ok &&
    privateResponse(response) &&
    body.includes("Secure checkout") &&
    !body.includes("WhatsApp-assisted order"),
  "Checkout uses the new private page",
);
const details = {
  items: [{ variantId: "11111111-1111-4111-8111-111111111111", quantity: 1 }],
  idempotencyKey: "22222222-2222-4222-8222-222222222222",
  customerName: "Synthetic Smoke Test",
  customerEmail: "synthetic@example.test",
  customerPhone: "+94000000000",
  deliveryAddress: "1 Synthetic Lane",
  deliveryCity: "Colombo",
  deliveryPostalCode: "",
  deliveryNote: "",
  confirmedSubtotalMinor: 10000,
  confirmedQuoteHash: "a".repeat(32),
};
for (const [method, expected] of [
  ["manual", 400],
  ["card", 503],
]) {
  await check(
    "/api/checkout",
    {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ ...details, paymentMethod: method }),
    },
    (response) => response.status === expected && privateResponse(response),
    `${method} checkout is rejected before an order mutation`,
  );
}
await check(
  "/api/payments/payhere/start",
  { method: "POST", headers: { origin }, body: "reference=LKC-SYNTHETIC" },
  (response, body) =>
    response.status === 503 &&
    privateResponse(response) &&
    body.includes("Payment needs attention"),
  "Unconfigured card launch has private recovery feedback",
);
await check(
  "/api/payments/payhere/start",
  {
    method: "POST",
    headers: { origin: "https://invalid.example.test" },
    body: "reference=LKC-SYNTHETIC",
  },
  (response) => response.status === 403 && privateResponse(response),
  "Cross-origin launch is rejected",
);
await check(
  "/api/payments/payhere/notify",
  {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "synthetic=unsigned",
  },
  (response) => response.status === 503 && privateResponse(response),
  "Unsigned callback cannot run without gateway setup",
);
