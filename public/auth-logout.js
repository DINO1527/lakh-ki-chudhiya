// Also clear local development caches where Clear-Site-Data may be unsupported.
try {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("lakh-ki-chudhiya-cart-v1")) localStorage.removeItem(key);
  }
  sessionStorage.removeItem("lakh-checkout-idempotency-v1");
} finally {
  window.location.replace(document.getElementById("sign-in").getAttribute("href"));
}
