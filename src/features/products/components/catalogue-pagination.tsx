import Link from "next/link";
import { Fragment } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  buildCataloguePageHref,
  cataloguePageNumbers,
  type CatalogueFilters,
} from "../domain/catalogue";

type CataloguePaginationProps = {
  filters: CatalogueFilters;
  totalPages: number;
  basePath?: string;
};

export function CataloguePagination({
  filters,
  totalPages,
  basePath = "/shop",
}: CataloguePaginationProps) {
  if (totalPages <= 1) return null;
  const pages = cataloguePageNumbers(filters.page, totalPages);

  return (
    <nav aria-label="Catalogue pages" className="catalogue-pagination">
      {filters.page > 1 && (
        <Link href={buildCataloguePageHref(filters, filters.page - 1, basePath)} rel="prev">
          <ArrowLeft aria-hidden="true" size={17} />
          <span>Previous</span>
        </Link>
      )}
      <div className="catalogue-pagination__numbers">
        {pages.map((page, index) => (
          <Fragment key={page}>
            {index > 0 && page - pages[index - 1] > 1 && <span aria-hidden="true">…</span>}
            <Link
              aria-current={page === filters.page ? "page" : undefined}
              aria-label={`Page ${page} of ${totalPages}`}
              href={buildCataloguePageHref(filters, page, basePath)}
            >
              {page}
            </Link>
          </Fragment>
        ))}
      </div>
      {filters.page < totalPages && (
        <Link href={buildCataloguePageHref(filters, filters.page + 1, basePath)} rel="next">
          <span>Next</span>
          <ArrowRight aria-hidden="true" size={17} />
        </Link>
      )}
    </nav>
  );
}
