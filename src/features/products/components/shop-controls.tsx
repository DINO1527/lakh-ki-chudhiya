"use client";

import Form from "next/form";
import Link from "next/link";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useId, useRef } from "react";
import {
  buildCataloguePageHref,
  type CatalogueFilters,
  type PublicCollection,
} from "../domain/catalogue";
import styles from "./shop-experience.module.css";

type Props = {
  filters: CatalogueFilters;
  collections: readonly PublicCollection[];
  sizeCodes: readonly string[];
};

export function ShopControls({ filters, collections, sizeCodes }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const activeCount =
    Number(Boolean(filters.collectionSlug)) +
    Number(Boolean(filters.sizeCode)) +
    Number(filters.sort !== "featured");
  const chips = [
    ...(filters.search
      ? [{ label: `Search: ${filters.search}`, filters: { ...filters, search: "" } }]
      : []),
    ...(filters.collectionSlug
      ? [
          {
            label:
              collections.find((item) => item.slug === filters.collectionSlug)?.name ??
              "Collection",
            filters: { ...filters, collectionSlug: "" },
          },
        ]
      : []),
    ...(filters.sizeCode
      ? [{ label: `Size ${filters.sizeCode}`, filters: { ...filters, sizeCode: "" } }]
      : []),
    ...(filters.sort !== "featured"
      ? [
          {
            label: filters.sort === "newest" ? "Newest" : "Name A–Z",
            filters: { ...filters, sort: "featured" as const },
          },
        ]
      : []),
  ];

  return (
    <div className={styles.controls}>
      <div className={styles.toolbar}>
        <Form action="/shop" className={styles.search} role="search">
          <label className="visually-hidden" htmlFor={`${titleId}-search`}>
            Search designs
          </label>
          <Search aria-hidden="true" size={19} />
          <input
            defaultValue={filters.search}
            id={`${titleId}-search`}
            key={filters.search}
            maxLength={80}
            name="q"
            placeholder="Search designs, colours…"
            type="search"
          />
          {filters.collectionSlug && (
            <input name="collection" type="hidden" value={filters.collectionSlug} />
          )}
          {filters.sizeCode && <input name="size" type="hidden" value={filters.sizeCode} />}
          <input name="sort" type="hidden" value={filters.sort} />
          <button aria-label="Search designs" type="submit">
            <Search aria-hidden="true" size={18} />
          </button>
        </Form>
        <button
          aria-label={`Filter & sort${activeCount > 0 ? `, ${activeCount} applied` : ""}`}
          aria-haspopup="dialog"
          className={styles.filterButton}
          onClick={() => dialog.current?.showModal()}
          type="button"
        >
          <SlidersHorizontal aria-hidden="true" size={18} />
          <span>Filter & sort</span>
          {activeCount > 0 && <b>{activeCount}</b>}
        </button>
      </div>
      <div className={styles.desktopFilters}>
        <FilterForm {...{ filters, collections, sizeCodes }} />
      </div>
      {chips.length > 0 && (
        <nav aria-label="Applied filters" className={styles.chips}>
          {chips.map((chip) => (
            <Link
              aria-label={`Remove ${chip.label}`}
              href={buildCataloguePageHref(chip.filters, 1)}
              key={chip.label}
            >
              {chip.label}
              <X aria-hidden="true" size={14} />
            </Link>
          ))}
          <Link className={styles.clear} href="/shop">
            Clear all
          </Link>
        </nav>
      )}
      <dialog
        data-lenis-prevent
        aria-labelledby={titleId}
        className={styles.filterDialog}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        ref={dialog}
      >
        <header className={styles.dialogHeader}>
          <div>
            <p className="eyebrow">Make it yours</p>
            <h2 id={titleId}>Filter & sort</h2>
          </div>
          <button
            aria-label="Close filters"
            className={styles.close}
            onClick={() => dialog.current?.close()}
            type="button"
          >
            <X aria-hidden="true" size={21} />
          </button>
        </header>
        <FilterForm
          {...{ filters, collections, sizeCodes }}
          onApply={() => dialog.current?.close()}
        />
        <Link className={styles.reset} href="/shop" onClick={() => dialog.current?.close()}>
          Reset all filters
        </Link>
      </dialog>
    </div>
  );
}

function FilterForm({
  filters,
  collections,
  sizeCodes,
  onApply,
}: Props & { onApply?: () => void }) {
  const id = useId();
  return (
    <Form action="/shop" className={styles.filterForm} onSubmit={onApply}>
      {filters.search && <input name="q" type="hidden" value={filters.search} />}
      <label htmlFor={`${id}-collection`}>
        Collection
        <select
          defaultValue={filters.collectionSlug}
          id={`${id}-collection`}
          key={filters.collectionSlug}
          name="collection"
        >
          <option value="">All designs</option>
          {collections.map((item) => (
            <option key={item.id} value={item.slug}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label htmlFor={`${id}-size`}>
        Available size
        <select
          defaultValue={filters.sizeCode}
          id={`${id}-size`}
          key={filters.sizeCode}
          name="size"
        >
          <option value="">All sizes</option>
          {sizeCodes.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
      <label htmlFor={`${id}-sort`}>
        Sort by
        <select defaultValue={filters.sort} id={`${id}-sort`} key={filters.sort} name="sort">
          <option value="featured">Featured</option>
          <option value="newest">Newest first</option>
          <option value="name">Name A–Z</option>
        </select>
      </label>
      <button className="button button--primary" type="submit">
        Show designs
      </button>
    </Form>
  );
}
