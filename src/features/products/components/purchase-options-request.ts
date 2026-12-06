import type { PublicImage } from "../domain/catalogue";
import { parsePurchaseVariants } from "../domain/purchase-selection";

export async function fetchPurchaseOptions(productId: string, signal: AbortSignal, images = false) {
  const timeout = new AbortController();
  const timer = window.setTimeout(() => timeout.abort(), 15_000);
  try {
    const response = await fetch(
      `/api/products/${encodeURIComponent(productId)}/options${images ? "?images=1" : ""}`,
      {
        cache: "no-store",
        signal: AbortSignal.any([signal, timeout.signal]),
      },
    );
    if (!response.ok) throw new Error("Product options unavailable");
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || !("variants" in body))
      throw new Error("Invalid options");
    const variants = parsePurchaseVariants(body.variants);
    if (!variants) throw new Error("Invalid variants");
    const photos: PublicImage[] = [];
    if (images) {
      if (!("images" in body) || !Array.isArray(body.images) || body.images.length > 20)
        throw new Error("Invalid photos");
      for (const photo of body.images) {
        if (
          typeof photo !== "object" ||
          photo === null ||
          typeof photo.id !== "string" ||
          typeof photo.url !== "string" ||
          typeof photo.altText !== "string" ||
          !Number.isSafeInteger(photo.sortOrder)
        )
          throw new Error("Invalid photo");
        photos.push(photo);
      }
    }
    return { variants, images: photos };
  } finally {
    window.clearTimeout(timer);
  }
}
