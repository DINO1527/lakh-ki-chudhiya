import type { Metadata } from "next";
import Image from "next/image";
import { StorefrontIcon } from "@/components/storefront/storefront-icon";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { CommerceToolbar } from "@/components/storefront/commerce-toolbar";
import { ShopControls } from "@/features/products/components/shop-controls";
import styles from "@/features/products/components/shop-experience.module.css";
import { EmptyState } from "@/components/shared/empty-state";
import { CatalogueNotice } from "@/features/products/components/catalogue-notice";
import { CataloguePagination } from "@/features/products/components/catalogue-pagination";
import { ProductGrid } from "@/features/products/components/product-card";
import { OfferCarousel } from "@/features/promotions/components/offer-carousel";
import {
  PRODUCTS_PER_PAGE,
  buildCataloguePageHref,
  normalizeCatalogueFilters,
  type CatalogueSearchParams,
} from "@/features/products/domain/catalogue";
import { getPublicShopPage } from "@/features/products/server/public-catalogue";

export const metadata: Metadata = {
  title: "Shop | Lacora",
  description: "Browse published handcrafted lac bangle designs and their available sizes.",
};

export const dynamic = "force-dynamic";

type ShopPageProps = {
  searchParams: Promise<CatalogueSearchParams>;
};

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const filters = normalizeCatalogueFilters(await searchParams);
  const result = await getPublicShopPage(filters);
  if (result.status === "ready" && filters.page > result.data.totalPages) {
    const lastPageFilters = { ...filters, page: result.data.totalPages };
    redirect(buildCataloguePageHref(lastPageFilters, result.data.totalPages));
  }
  const selectedCollection = result.status === "ready" ? result.data.selectedCollection : null;

  return (
    <main className={`page-shell shop-page ${styles.shopPage}`} id="main-content">
      <CommerceToolbar />
      <header className={styles.shopHeader}>
        <div>
          <p className="eyebrow">Colour. Craft. Character.</p>
          <h1 id="shop-title">{selectedCollection?.name ?? "The bangle edit."}</h1>
        </div>
        <Link href="/size-guide">
          Find your fit <ArrowUpRight aria-hidden="true" size={17} />
        </Link>
      </header>

      {result.status === "ready" ? (
        <>
          <ShopControls
            collections={result.data.collections}
            filters={filters}
            key={JSON.stringify(filters)}
            sizeCodes={result.data.filterOptions.sizeCodes}
          />
          <div className={styles.offers}>
            <OfferCarousel
              compact
              offers={result.data.offers}
              returnTo={buildCataloguePageHref(filters, filters.page)}
            />
          </div>
          {result.data.collections.length > 0 && (
            <nav
              aria-label="Shop by collection"
              className="shop-collection-nav"
              id="catalogue-collection"
            >
              <Link
                aria-current={!filters.collectionSlug ? "page" : undefined}
                className="shop-collection-nav__link"
                href={buildCataloguePageHref({ ...filters, collectionSlug: "" }, 1)}
              >
                <span className={styles.collectionImage}>
                  <StorefrontIcon name="grid" size={23} />
                </span>
                <span className={styles.collectionName}>All designs</span>
              </Link>
              {result.data.collections.map((collection) => (
                <Link
                  aria-current={filters.collectionSlug === collection.slug ? "page" : undefined}
                  className="shop-collection-nav__link"
                  href={buildCataloguePageHref({ ...filters, collectionSlug: collection.slug }, 1)}
                  key={collection.id}
                >
                  <span className={styles.collectionImage}>
                    {collection.images[0] ? (
                      <Image alt="" fill sizes="56px" src={collection.images[0].url} unoptimized />
                    ) : (
                      <StorefrontIcon name="gem" size={23} />
                    )}
                  </span>
                  <span className={styles.collectionName}>{collection.name}</span>
                </Link>
              ))}
            </nav>
          )}

          <section
            aria-labelledby="published-designs-heading"
            className="shop-results"
            id="published-designs"
          >
            <div className="shop-results__heading">
              <div>
                <h2 id="published-designs-heading">
                  {result.data.selectedCollection ? "In this collection" : "Explore the edit"}
                </h2>
              </div>
              <p aria-live="polite" className="catalogue-result-count" role="status">
                {result.data.totalCount > 0
                  ? `${(filters.page - 1) * PRODUCTS_PER_PAGE + 1}–${Math.min(filters.page * PRODUCTS_PER_PAGE, result.data.totalCount)} of `
                  : ""}
                {result.data.totalCount} {result.data.totalCount === 1 ? "design" : "designs"}
              </p>
            </div>

            {result.data.products.length > 0 ? (
              <ProductGrid
                priorityFirstImage
                products={result.data.products}
                returnTo={buildCataloguePageHref(filters, filters.page)}
              />
            ) : (
              <EmptyState title="No published designs match those filters">
                Clear the search or choose another collection. You can also read the{" "}
                <Link href="/size-guide">size guide</Link> while the catalogue is being prepared.
              </EmptyState>
            )}

            <CataloguePagination filters={filters} totalPages={result.data.totalPages} />
          </section>
        </>
      ) : (
        <CatalogueNotice state={result.status} />
      )}
    </main>
  );
}
