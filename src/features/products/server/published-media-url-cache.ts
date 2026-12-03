const REUSE_MS = 5 * 60 * 1_000;
const MAX_ENTRIES = 256;

/** Only pass paths obtained from a fresh published-catalogue query. Never use for draft media. */
export function createPublishedMediaUrlCache() {
  const entries = new Map<string, { url: string; expiresAt: number }>();
  return async (
    project: string,
    paths: readonly string[],
    sign: (paths: string[]) => Promise<readonly (string | null)[] | null>,
    now = Date.now(),
  ): Promise<string[] | null> => {
    for (const [key, value] of entries) {
      if (value.expiresAt <= now) entries.delete(key);
    }
    const keyFor = (path: string) => JSON.stringify([project, path]);
    const missing = [...new Set(paths.filter((path) => !entries.has(keyFor(path))))];
    const resolved = new Map(paths.map((path) => [path, entries.get(keyFor(path))?.url ?? null]));
    if (missing.length) {
      const signed = await sign(missing);
      if (!signed || signed.length !== missing.length || signed.some((url) => !url)) return null;
      missing.forEach((path, index) => {
        const url = signed[index];
        if (url) {
          resolved.set(path, url);
          entries.set(keyFor(path), { url, expiresAt: now + REUSE_MS });
        }
      });
      while (entries.size > MAX_ENTRIES) {
        const first = entries.keys().next().value;
        if (first === undefined) break;
        entries.delete(first);
      }
    }
    const urls = paths.map((path) => resolved.get(path) ?? null);
    return urls.every((url): url is string => url !== null) ? urls : null;
  };
}
