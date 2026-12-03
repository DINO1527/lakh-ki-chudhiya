import Link from "next/link";
import { AdminSectionTabs } from "./admin-section-tabs";
import type { ReactNode } from "react";
export type AdminProductSection = Readonly<{ id: string; label: string }>;
export function AdminProductSectionTabs({
  productId,
  ...props
}: Readonly<{
  sections: readonly AdminProductSection[];
  children: ReactNode;
  initialActiveId?: string;
  productId?: string;
}>) {
  return (
    <AdminSectionTabs
      {...props}
      key={props.initialActiveId}
      label="Product"
      managedSections={["product-details", "product-collections"]}
      completeHref="/admin/products"
      trailingAction={
        <Link
          className="admin-section-nav__inventory"
          href={
            productId
              ? `/admin/inventory?return_product_id=${encodeURIComponent(productId)}`
              : "/admin/inventory"
          }
        >
          Stock &amp; inventory
        </Link>
      }
    />
  );
}
