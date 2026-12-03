import Link from "next/link";

import {
  AdminNotice,
  AdminPageHeader,
  AdminSectionHeading,
  StatusBadge,
  formatAdminDate,
} from "@/features/admin/components/admin-ui";
import { AdminDialog } from "@/features/admin/components/admin-dialog";
import { AdminPagination } from "@/features/admin/components/admin-pagination";
import { AdminSearchForm } from "@/features/admin/components/admin-search-form";
import { AdminStockAdjustment } from "@/features/admin/components/admin-stock-adjustment";

import { requireStaff } from "@/features/admin/server/access";
import { logAdminQueryFailure } from "@/features/admin/server/action-logger";

const PAGE_SIZE = 25;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function AdminInventoryPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  const [params, { supabase }] = await Promise.all([searchParams, requireStaff()]);
  const rawSearch = Array.isArray(params.q) ? params.q[0] : params.q;
  const search = (rawSearch ?? "")
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .slice(0, 64)
    .trim();
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const pageNumber = rawPage && /^[0-9]{1,5}$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  const unavailableOnly = params.availability === "unavailable";
  const rawReturnProductId = Array.isArray(params.return_product_id)
    ? params.return_product_id[0]
    : params.return_product_id;
  const returnProductId =
    rawReturnProductId && UUID_PATTERN.test(rawReturnProductId) ? rawReturnProductId : null;
  let variantsQuery = supabase
    .from("product_variants")
    .select(
      "id, product_id, sku, size_code, stock_on_hand, reserved_quantity, is_active, is_available",
      { count: "exact" },
    )
    .order("sku", { ascending: true })
    .range((pageNumber - 1) * PAGE_SIZE, pageNumber * PAGE_SIZE - 1);
  if (search) variantsQuery = variantsQuery.ilike("sku", `%${search}%`);
  if (unavailableOnly) variantsQuery = variantsQuery.eq("is_available", false);
  const [variantsResult, movementResult] = await Promise.all([
    variantsQuery,
    supabase
      .from("inventory_movements")
      .select(
        "id, variant_id, movement_type, on_hand_delta, reserved_delta, reason, actor_user_id, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const variantRows = variantsResult.data ?? [];
  const relevantIds = [
    ...new Set([
      ...variantRows.map((variant) => variant.id),
      ...(movementResult.data ?? []).map((movement) => movement.variant_id),
    ]),
  ];
  const actorIds = [
    ...new Set(
      (movementResult.data ?? []).flatMap((movement) =>
        movement.actor_user_id ? [movement.actor_user_id] : [],
      ),
    ),
  ];
  const [productResult, variantLookupResult, actorEmailsResult] = await Promise.all([
    supabase
      .from("products")
      .select("id, title, slug")
      .in("id", [
        ...new Set([
          ...variantRows.map((variant) => variant.product_id),
          ...(returnProductId ? [returnProductId] : []),
        ]),
      ]),
    relevantIds.length
      ? supabase
          .from("product_variants")
          .select("id, product_id, sku, size_code")
          .in("id", relevantIds)
      : Promise.resolve({ data: [], error: null }),
    actorIds.length
      ? supabase.rpc("get_admin_actor_emails", { p_user_ids: actorIds })
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (variantsResult.error)
    logAdminQueryFailure("loadInventoryVariants", "product_variants", variantsResult.error.code);
  if (movementResult.error)
    logAdminQueryFailure(
      "loadInventoryMovements",
      "inventory_movements",
      movementResult.error.code,
    );
  if (productResult.error)
    logAdminQueryFailure("loadInventoryProducts", "products", productResult.error.code);
  if (variantLookupResult.error)
    logAdminQueryFailure(
      "loadInventoryVariantLabels",
      "product_variants",
      variantLookupResult.error.code,
    );
  if (actorEmailsResult.error)
    logAdminQueryFailure("loadInventoryActorEmails", "staff_members", actorEmailsResult.error.code);
  const productById = new Map((productResult.data ?? []).map((product) => [product.id, product]));
  const variantById = new Map(
    (variantLookupResult.data ?? []).map((variant) => [variant.id, variant]),
  );
  const actorEmailById = new Map(
    (actorEmailsResult.data ?? []).map((actor) => [actor.user_id, actor.email]),
  );
  const returnProduct = returnProductId ? productById.get(returnProductId) : undefined;

  return (
    <>
      <AdminPageHeader
        eyebrow="Stock control"
        title="Inventory"
        action={
          <Link
            className="admin-button admin-button--quiet"
            href={
              returnProduct
                ? `/admin/products/${returnProduct.id}?section=product-variants`
                : "/admin/products"
            }
          >
            {returnProduct ? "Back to product setup" : "Back to products"}
          </Link>
        }
      />
      {params.saved ? <AdminNotice tone="success">Stock adjustment recorded.</AdminNotice> : null}
      {params.error ? (
        <AdminNotice tone="error">
          {params.error === "invalid"
            ? "Enter a nonzero whole-number quantity change and a reason."
            : params.error === "database_update"
              ? "The UAT database is missing the current inventory update. Apply the current inventory migrations, then retry."
              : params.error === "permission"
                ? "Your staff access does not allow this stock adjustment."
                : "Stock was not changed. It cannot be reduced below reserved stock; check the quantity and try again."}
        </AdminNotice>
      ) : null}
      {variantsResult.error ||
      movementResult.error ||
      productResult.error ||
      variantLookupResult.error ? (
        <AdminNotice tone="error">Some inventory data could not be loaded.</AdminNotice>
      ) : null}
      <AdminNotice>
        Confirm → reserve · Dispatch → deduct · Cancel → release · Sellable return → restock.
      </AdminNotice>

      <section aria-labelledby="inventory-list-heading" className="admin-panel">
        <AdminSectionHeading
          eyebrow="Per-variant quantities"
          id="inventory-list-heading"
          title="Stock by SKU"
        />
        <AdminSearchForm
          action="/admin/inventory"
          hasFilters={unavailableOnly}
          label="Search by SKU"
          placeholder="Enter a SKU"
          query={search}
        >
          <label className="admin-checkbox">
            <input
              defaultChecked={unavailableOnly}
              name="availability"
              type="checkbox"
              value="unavailable"
            />
            <span>Unavailable only</span>
          </label>
        </AdminSearchForm>
        {variantRows.length ? (
          <div className="admin-table-wrap admin-table-wrap--cards">
            <table className="admin-table admin-inventory-table">
              <caption className="admin-sr-only">
                On-hand stock, reserved quantities and adjustments by product variant
              </caption>
              <thead>
                <tr>
                  <th scope="col">SKU and product</th>
                  <th scope="col">On hand</th>
                  <th scope="col">Reserved</th>
                  <th scope="col">Available</th>
                  <th scope="col">Add or remove stock</th>
                </tr>
              </thead>
              <tbody>
                {variantRows.map((variant) => {
                  const product = productById.get(variant.product_id);
                  return (
                    <tr key={variant.id}>
                      <th scope="row">
                        <strong>{variant.sku}</strong>
                        <span className="admin-table__subtext">
                          {product ? (
                            <Link
                              className="admin-text-link"
                              href={`/admin/products/${product.id}?section=product-variants`}
                            >
                              {product.title}
                            </Link>
                          ) : (
                            "Unknown product"
                          )}{" "}
                          · {variant.size_code ?? "One size"}
                        </span>
                        <span className="admin-table__subtext">
                          {variant.is_active ? "Active" : "Inactive"}
                        </span>
                      </th>
                      <td data-label="On hand">{variant.stock_on_hand}</td>
                      <td data-label="Reserved">{variant.reserved_quantity}</td>
                      <td data-label="Available">
                        <StatusBadge>
                          {variant.stock_on_hand - variant.reserved_quantity}
                        </StatusBadge>
                      </td>
                      <td data-label="Actions">
                        <AdminDialog
                          description="Add or remove complete sets. Every change is recorded."
                          title={`Adjust ${variant.sku}`}
                          triggerAriaLabel={`Adjust stock for ${variant.sku}`}
                          triggerLabel="Adjust"
                          triggerClassName="admin-button admin-button--secondary admin-button--compact"
                        >
                          <AdminStockAdjustment
                            idempotencyKey={crypto.randomUUID()}
                            variantId={variant.id}
                            sku={variant.sku}
                            onHand={variant.stock_on_hand}
                            reserved={variant.reserved_quantity}
                          />
                        </AdminDialog>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : !variantsResult.error ? (
          <p className="admin-muted">
            No variants match this view. Add product variants in the catalogue.
          </p>
        ) : null}
        <AdminPagination
          action="/admin/inventory"
          itemLabel="SKUs"
          page={pageNumber}
          pageSize={PAGE_SIZE}
          query={params}
          total={variantsResult.count ?? 0}
        />
      </section>

      <section aria-labelledby="inventory-history-heading" className="admin-panel">
        <AdminSectionHeading
          eyebrow="Audit trail"
          id="inventory-history-heading"
          title="Recent stock movements"
        />
        {movementResult.data?.length ? (
          <div className="admin-table-wrap admin-table-wrap--cards">
            <table className="admin-table">
              <caption className="admin-sr-only">Most recent inventory adjustments</caption>
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">SKU</th>
                  <th scope="col">Change</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Actor</th>
                </tr>
              </thead>
              <tbody>
                {movementResult.data.map((movement) => {
                  const variant = variantById.get(movement.variant_id);
                  return (
                    <tr key={movement.id}>
                      <td data-label="Time">{formatAdminDate(movement.created_at)}</td>
                      <td data-label="SKU">{variant?.sku ?? "SKU no longer available"}</td>
                      <td data-label="Change">
                        {movement.on_hand_delta > 0 ? "+" : ""}
                        {movement.on_hand_delta} on hand
                        <span className="admin-table__subtext">
                          {movement.reserved_delta > 0 ? "+" : ""}
                          {movement.reserved_delta} reserved · {movement.movement_type}
                        </span>
                      </td>
                      <td data-label="Reason">{movement.reason}</td>
                      <td data-label="Actor">
                        {movement.actor_user_id
                          ? (actorEmailById.get(movement.actor_user_id) ?? "Staff account")
                          : "Account removed"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : !movementResult.error ? (
          <p className="admin-muted">No inventory movements recorded yet.</p>
        ) : null}
      </section>
    </>
  );
}
