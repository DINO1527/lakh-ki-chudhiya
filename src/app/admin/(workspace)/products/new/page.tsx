import { AdminPersistedForm } from "@/features/admin/components/admin-persisted-form";
import {
  AdminFormNavigation,
  AdminCreationSteps,
} from "@/features/admin/components/admin-section-tabs";
import { requireStaff } from "@/features/admin/server/access";
import Link from "next/link";
import {
  ArrowLeft,
  CircleDollarSign,
  FileText,
  Gem,
  Link2,
  Layers,
  Package,
  Sparkles,
  Truck,
} from "lucide-react";
import { AdminNotice, AdminPageHeader } from "@/features/admin/components/admin-ui";
import { AdminFieldLabel } from "@/features/admin/components/admin-field-label";
import { createProduct } from "@/features/admin/server/product-actions";

export default async function NewAdminProductPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  await requireStaff();
  const params = await searchParams;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  return (
    <>
      <AdminPageHeader
        eyebrow="Catalogue"
        title="Create a product"
        action={
          <Link className="admin-button admin-button--quiet" href="/admin/products">
            <ArrowLeft aria-hidden="true" size={16} />
            Back to products
          </Link>
        }
      />
      {error ? (
        <AdminNotice tone="error">
          {error === "invalid"
            ? "Review the product name and set size, then try again."
            : error === "duplicate"
              ? "That product name or URL is already in use. Choose a different name or slug."
              : error === "access"
                ? "The database rejected this draft. Ask the owner to review catalogue access and retry."
                : "The product could not be saved. Check the fields and retry. If it continues, ask the owner to review the error log."}
        </AdminNotice>
      ) : null}
      <section className="admin-panel admin-panel--narrow">
        <AdminPersistedForm action={createProduct} className="admin-form">
          <AdminCreationSteps labels={["Details", "Collections", "Sizes & prices", "Photos"]} />

          <div className="admin-form">
            <label className="admin-field">
              <AdminFieldLabel icon={Package}>Product name</AdminFieldLabel>
              <input
                autoComplete="off"
                maxLength={160}
                minLength={1}
                name="title"
                pattern=".*\S.*"
                placeholder="Royal Wedding Set — Ruby Red"
                required
                title="Enter a product name that includes at least one letter or number."
              />
              <small>Use one product for each design or colour.</small>
            </label>
            <label className="admin-field">
              <AdminFieldLabel icon={Layers}>Bangles in each set</AdminFieldLabel>
              <input max="32" min="2" name="set_count" required step="1" type="number" />
              <small>
                This is the number of bangles in one sellable set. Stock counts complete sets.
              </small>
            </label>
          </div>
          <div className="admin-form">
            <label className="admin-field">
              <span>
                <AdminFieldLabel icon={Link2}>URL slug</AdminFieldLabel>{" "}
                <small>Leave blank to make it from the product name.</small>
              </span>
              <input autoComplete="off" maxLength={100} name="slug" />
            </label>
            <label className="admin-field">
              <AdminFieldLabel icon={FileText}>Description</AdminFieldLabel>
              <textarea maxLength={8_000} name="description" rows={5} />
            </label>
            <label className="admin-field">
              <AdminFieldLabel icon={Gem}>Material</AdminFieldLabel>
              <input maxLength={160} name="material" />
            </label>
            <label className="admin-field">
              <AdminFieldLabel icon={Sparkles}>Care instructions</AdminFieldLabel>
              <textarea maxLength={2_000} name="care_instructions" rows={4} />
            </label>
            <p className="admin-field__hint">
              New products are added after the existing catalogue. You can reorder them from the
              product details page.
            </p>
          </div>
          <div className="admin-form">
            <label className="admin-field">
              <AdminFieldLabel icon={Truck}>Delivery fee per order (LKR)</AdminFieldLabel>
              <input
                inputMode="decimal"
                max="21474836.47"
                min="0"
                name="delivery_fee_lkr"
                placeholder="Enter 0 for free delivery"
                step="0.01"
                type="number"
              />
              <small>The highest delivery fee in a cart is charged once.</small>
            </label>
            <label className="admin-checkbox">
              <input name="cod_enabled" type="checkbox" />
              <span>
                <AdminFieldLabel icon={CircleDollarSign}>
                  Allow cash on delivery for this product
                </AdminFieldLabel>
                <small>COD also needs to be enabled in Checkout settings.</small>
              </span>
            </label>
          </div>

          <AdminFormNavigation nextSection="product-collections" previousHref="/admin/products" />
        </AdminPersistedForm>
      </section>
    </>
  );
}
