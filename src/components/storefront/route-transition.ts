type LinkOptions = { target?: string; download?: boolean; optOut?: boolean };
/** Preserve native anchors, filters, downloads, new tabs and external navigation. */
export function canAnimateRoute(href: string, currentHref: string, options: LinkOptions = {}) {
  if (options.target || options.download || options.optOut) return false;
  try {
    const current = new URL(currentHref),
      destination = new URL(href, current);
    return (
      ["http:", "https:"].includes(destination.protocol) &&
      destination.origin === current.origin &&
      destination.pathname !== current.pathname
    );
  } catch {
    return false;
  }
}
