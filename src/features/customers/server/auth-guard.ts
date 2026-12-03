import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

type Limiter = { limit: (input: { key: string }) => Promise<{ success: boolean }> };
const localAttempts = new Map<string, { count: number; expires: number }>();

/** Cloudflare provides the connecting IP; forwarded-for from the browser is never trusted. */
export async function guardAuthAttempt(destination: string, email?: unknown): Promise<void> {
  const error = await checkMutationAttempt(email);
  if (error) redirect(`${destination}?error=${error}`);
}

export async function checkMutationAttempt(
  email?: unknown,
): Promise<"credentials" | "setup" | "rate-limit" | null> {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  const host = requestHeaders.get("host");
  const local = host !== null && /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host);
  let validOrigin = false;
  try {
    const parsed = origin ? new URL(origin) : null;
    validOrigin =
      !!parsed &&
      parsed.host === host &&
      (parsed.protocol === "https:" || (local && parsed.protocol === "http:"));
  } catch {
    // Malformed Origin is rejected without including it in an error or log.
  }
  if (!validOrigin) return "credentials";
  let limiter: Limiter | undefined;
  try {
    const { env } = await getCloudflareContext({ async: true });
    limiter = env.AUTH_RATE_LIMITER;
  } catch {
    /* next start has no Worker bindings; only loopback gets a local fallback. */
  }
  if (!limiter && !local) return "setup";
  const keys = [`ip:${requestHeaders.get("cf-connecting-ip") ?? "local"}`];
  if (typeof email === "string" && email.length <= 254)
    keys.push(`email:${email.trim().toLowerCase()}`);
  for (const raw of keys) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
    const key = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    const success = limiter ? (await limiter.limit({ key })).success : localAttempt(key);
    if (!success) return "rate-limit";
  }
  return null;
}

function localAttempt(key: string): boolean {
  const now = Date.now();
  for (const [id, entry] of localAttempts) if (entry.expires <= now) localAttempts.delete(id);
  const entry = localAttempts.get(key) ?? { count: 0, expires: now + 60_000 };
  if (localAttempts.size >= 1000 && !localAttempts.has(key)) return false;
  entry.count += 1;
  localAttempts.set(key, entry);
  return entry.count <= 10;
}
