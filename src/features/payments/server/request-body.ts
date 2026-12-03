import "server-only";

export class RequestBodyTooLarge extends Error {}

/** Enforce a real streaming byte limit even when Content-Length is absent or forged. */
export async function readLimitedBody(request: Request, maximum: number): Promise<string> {
  if (Number(request.headers.get("content-length") ?? 0) > maximum) throw new RequestBodyTooLarge();
  const reader = request.body?.getReader();
  if (!reader) return "";
  let bytes = 0;
  const parts: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maximum) {
        await reader.cancel();
        throw new RequestBodyTooLarge();
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(bytes);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(result);
}
