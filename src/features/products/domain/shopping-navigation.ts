/** Only catalogue and bag URLs can become product-page return destinations. */
export function shoppingReturnHref(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || candidate.length > 1000 || /[\\\u0000-\u001f]/u.test(candidate)) return "/shop";
  try {
    const url = new URL(candidate, "https://shopping.invalid");
    if (url.origin !== "https://shopping.invalid" || !["/shop", "/cart"].includes(url.pathname))
      return "/shop";
    return `${url.pathname}${url.search}`;
  } catch {
    return "/shop";
  }
}

export function productDetailsHref(slug: string, returnTo = "/shop"): string {
  return `/products/${slug}?from=${encodeURIComponent(shoppingReturnHref(returnTo))}`;
}
