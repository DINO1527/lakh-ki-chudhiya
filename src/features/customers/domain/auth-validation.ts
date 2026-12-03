export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

/** Use only claims verified by Supabase, never decoded browser data. */
export function hasRecentRecovery(claims: { amr?: unknown }, now = Date.now()): boolean {
  return (
    Array.isArray(claims.amr) &&
    claims.amr.some((entry: unknown) => {
      if (!entry || typeof entry !== "object" || !("method" in entry) || !("timestamp" in entry))
        return false;
      return (
        entry.method === "recovery" &&
        typeof entry.timestamp === "number" &&
        entry.timestamp <= now / 1000 &&
        entry.timestamp > now / 1000 - 900
      );
    })
  );
}

export function validAuthEmail(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 254 &&
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim())
  );
}

export function validNewPassword(value: unknown, confirmation: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= MIN_PASSWORD_LENGTH &&
    value.length <= MAX_PASSWORD_LENGTH &&
    value === confirmation
  );
}
