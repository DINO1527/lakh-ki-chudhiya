function parsedOrigin(value: string | null | undefined): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return url.protocol === "https:" || (local && url.protocol === "http:") ? url : null;
  } catch {
    return null;
  }
}

export function trustedSiteOrigin(request: Headers, configured?: string): string | null {
  const host = request.get("host")?.trim().toLowerCase();
  const origin = parsedOrigin(request.get("origin"));
  const site = parsedOrigin(configured?.trim());
  if (configured?.trim() && !site) return null;
  if (!host) return null;
  if (origin && origin.host.toLowerCase() !== host) return null;
  if (site && site.host.toLowerCase() === host) return site.origin;
  // Local previews may use another loopback hostname/port. This never applies to hosted sites.
  const local = (url: URL) => ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (site && origin && local(site) && local(origin)) return origin.origin;
  if (!site && origin) return origin.origin;
  return null;
}

export function trustedCallbackOrigin(
  requestUrl: string,
  host: string | null,
  configured?: string,
): string | null {
  const site = parsedOrigin(configured?.trim());
  if (configured?.trim() && !site) return null;
  try {
    const internal = new URL(requestUrl);
    const requestHost = host?.trim().toLowerCase() || internal.host;
    if (site?.host.toLowerCase() === requestHost) return site.origin;
    const actual = parsedOrigin(`${internal.protocol}//${requestHost}`);
    const local = (url: URL) => ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (actual && local(actual) && (!site || local(site))) return actual.origin;
  } catch {
    return null;
  }
  return null;
}
