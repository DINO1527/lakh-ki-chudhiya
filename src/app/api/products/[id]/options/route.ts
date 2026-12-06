import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { signPublicImages } from "@/features/products/server/public-catalogue";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return Response.json({ error: "Product not found." }, { status: 404, headers });
  }
  if (!isSupabaseServerConfigured()) {
    return Response.json(
      { error: "Availability is temporarily unavailable." },
      { status: 503, headers },
    );
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_public_purchase_options", { p_product_id: id });
    if (error)
      return Response.json(
        { error: "Availability could not be checked." },
        { status: 503, headers },
      );
    if (!data?.length)
      return Response.json(
        { error: "This product is no longer available." },
        { status: 404, headers },
      );
    const variants = data.map((row) => ({
      id: row.id,
      sizeCode: row.size_code,
      innerDiameterMm: row.inner_diameter_mm,
      priceMinor: row.price_minor,
      purchaseLimit: row.purchase_limit,
      isAvailable: row.purchase_limit > 0,
    }));
    if (new URL(request.url).searchParams.get("images") !== "1") {
      return Response.json({ variants }, { headers });
    }
    // Explicit published-parent gate also protects media when the caller is signed-in staff.
    const { data: product, error: productError } = await supabase
      .from("products")
      .select("id")
      .eq("id", id)
      .eq("status", "published")
      .maybeSingle();
    if (productError || !product)
      return Response.json({ error: "Product not found." }, { status: 404, headers });
    const { data: media, error: mediaError } = await supabase
      .from("product_media")
      .select("id, storage_path, alt_text, sort_order")
      .eq("product_id", id)
      .eq("status", "published")
      .eq("media_type", "image")
      .order("sort_order")
      .order("id")
      .limit(20);
    const images = mediaError ? null : await signPublicImages(supabase, media ?? []);
    // A gallery failure must not masquerade as a successful one-photo gallery.
    if (!images)
      return Response.json({ error: "Photos could not be loaded." }, { status: 503, headers });
    return Response.json({ variants, images }, { headers });
  } catch {
    return Response.json(
      { error: "Product options could not be loaded." },
      { status: 503, headers },
    );
  }
}
