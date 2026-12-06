"use client";

import Link from "next/link";
import { ArrowUpRight, Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { fetchPurchaseOptions } from "./purchase-options-request";
import { productDetailsHref } from "../domain/shopping-navigation";
import type { PublicProduct } from "../domain/catalogue";
import { ProductGallery } from "./product-gallery";
import { VariantPicker } from "./variant-picker";
import { StorefrontOfferList } from "./storefront-offers";
import styles from "./shop-experience.module.css";

export function ProductQuickView({
  product,
  returnTo = "/shop",
}: {
  product: PublicProduct;
  returnTo?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [opened, setOpened] = useState(false);
  const [images, setImages] = useState(product.images);
  const [galleryState, setGalleryState] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!opened) return;
    const controller = new AbortController();
    void fetchPurchaseOptions(product.id, controller.signal, true)
      .then((result) => {
        if (!controller.signal.aborted) {
          setImages(result.images);
          setGalleryState("ready");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setGalleryState("error");
      });
    return () => {
      controller.abort();
    };
  }, [opened, product.id, retry]);
  return (
    <>
      <button
        aria-haspopup="dialog"
        aria-label={`Quick view ${product.title}`}
        className={styles.quickButton}
        onClick={() => {
          setOpened(true);
          setGalleryState("loading");
          dialog.current?.showModal();
        }}
        type="button"
      >
        <Plus aria-hidden="true" size={20} strokeWidth={1.5} />
        <span>Quick view</span>
      </button>
      <dialog
        data-lenis-prevent
        aria-labelledby={titleId}
        className={styles.quickDialog}
        onClose={(event) => {
          if (event.target === event.currentTarget) setOpened(false);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        ref={dialog}
      >
        <button
          aria-label="Close quick view"
          className={`${styles.close} ${styles.quickClose}`}
          onClick={() => dialog.current?.close()}
          type="button"
        >
          <X aria-hidden="true" size={21} />
        </button>
        {opened && (
          <div className={styles.quickLayout}>
            <div className={styles.quickGallery}>
              <ProductGallery images={images} label={product.title} />
              {galleryState === "loading" && (
                <p role="status" className="purchase-flow-hint">
                  Loading all photos…
                </p>
              )}
              {galleryState === "error" && (
                <div role="status">
                  <p>More photos could not be loaded.</p>
                  <button
                    className="button button--quiet"
                    onClick={() => {
                      setGalleryState("loading");
                      setRetry((value) => value + 1);
                    }}
                    type="button"
                  >
                    Retry photos
                  </button>
                </div>
              )}
            </div>
            <div className={styles.quickContent}>
              <p className="eyebrow">{product.collections[0]?.name ?? "Lacora"}</p>
              <h2 id={titleId}>{product.title}</h2>
              <p>Set of {product.setCount} bangles</p>
              <VariantPicker
                key={product.id}
                productId={product.id}
                productTitle={product.title}
                variants={product.variants}
              />
              <StorefrontOfferList compact offers={product.offers} />
              <Link
                className={styles.fullDetails}
                href={productDetailsHref(product.slug, returnTo)}
              >
                Full details & more photos <ArrowUpRight aria-hidden="true" size={17} />
              </Link>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
