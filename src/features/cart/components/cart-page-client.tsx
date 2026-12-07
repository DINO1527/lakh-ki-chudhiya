"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { productDetailsHref } from "@/features/products/domain/shopping-navigation";
import { formatLkrPrice } from "@/features/products/domain/product-variant";
import type { CartQuote } from "../domain/cart";
import { useCart } from "./cart-provider";
import { ProductSelectionDialog } from "./product-selection-dialog";
import { CART_QUANTITY_LIMIT } from "../domain/cart";

export function CartPageClient() {
  const { items, hydrated, syncState, removeItem, setQuantity } = useCart();
  const itemsKey = JSON.stringify(items);
  const [refreshAttempt, setRefreshAttempt] = useState(0);
  const [quoteState, setQuoteState] = useState<{
    key: string;
    quote?: CartQuote;
    error?: string;
  } | null>(null);
  const currentQuoteState = quoteState?.key === itemsKey ? quoteState : null;
  const quote = currentQuoteState?.quote ?? null;
  const quoteError = currentQuoteState?.error ?? null;

  useEffect(() => {
    if (!hydrated || items.length === 0) return;

    const controller = new AbortController();
    void fetch("/api/cart/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Prices or availability could not be refreshed.");
        return (await response.json()) as CartQuote;
      })
      .then((nextQuote) => {
        if (!controller.signal.aborted) setQuoteState({ key: itemsKey, quote: nextQuote });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setQuoteState({
            key: itemsKey,
            error: error instanceof Error ? error.message : "Cart could not be refreshed.",
          });
        }
      });

    return () => controller.abort();
  }, [hydrated, items, itemsKey, refreshAttempt]);

  if (!hydrated) {
    return <p role="status">Loading your cart…</p>;
  }

  if (items.length === 0) {
    return (
      <section className="cart-empty">
        <h2>Your cart is empty</h2>
        <p>Choose a size from a published design to begin.</p>
        <Link className="button button--primary" href="/shop">
          Browse bangles
        </Link>
      </section>
    );
  }

  // Keep the last public product preview visible while totals are revalidated.
  // Only the quote matching the current cart may enable checkout or show line totals.
  const quoteByVariant = new Map(
    (quote?.items ?? quoteState?.quote?.items ?? []).map((item) => [item.variant_id, item]),
  );
  const unavailable = quote !== null && !quote.all_available;

  return (
    <div className="cart-layout">
      <section aria-label="Cart items" className="cart-list">
        {items.map((item) => {
          const quotedItem = quoteByVariant.get(item.variantId);
          const preview = quotedItem?.product_preview;
          return (
            <article aria-busy={!quote && !quoteError} className="cart-item" key={item.variantId}>
              <div className="cart-item__product">
                {preview ? (
                  <Link
                    aria-label={`View ${quotedItem?.product_title ?? "design"}`}
                    className="cart-item__thumbnail"
                    href={productDetailsHref(preview.slug, "/cart")}
                  >
                    {preview.images[0] ? (
                      <Image
                        alt={preview.images[0].altText}
                        height={240}
                        src={preview.images[0].url}
                        unoptimized
                        width={240}
                      />
                    ) : (
                      <span
                        aria-label="Product photo not available"
                        className="cart-item__thumbnail-placeholder"
                      >
                        L
                      </span>
                    )}
                  </Link>
                ) : (
                  <span aria-hidden="true" className="cart-item__thumbnail-placeholder">
                    L
                  </span>
                )}
                <div className="cart-item__details">
                  <h2>
                    {preview ? (
                      <Link href={productDetailsHref(preview.slug, "/cart")}>
                        {quotedItem?.product_title ?? "Refreshing item details…"}
                      </Link>
                    ) : (
                      (quotedItem?.product_title ?? "Refreshing item details…")
                    )}
                  </h2>
                  <p>{quotedItem?.variant_label ?? "Selected size"}</p>
                  {quotedItem && (
                    <p className="cart-item__price">
                      {formatLkrPrice(quotedItem.unit_price_minor)} per complete set
                      {quotedItem.set_count ? ` of ${quotedItem.set_count} bangles` : ""}
                    </p>
                  )}
                  {preview && quotedItem && (
                    <ProductSelectionDialog
                      currentVariantId={item.variantId}
                      initialQuantity={item.quantity}
                      mode="edit"
                      product={{
                        slug: preview.slug,
                        title: quotedItem.product_title,
                        setCount: preview.setCount,
                        image: preview.images[0] ?? null,
                        variants: preview.variants,
                      }}
                    />
                  )}
                  {quote && quotedItem && !quotedItem.quantity_available && (
                    <p className="form-message form-message--error" role="status">
                      This quantity is not currently available. Reduce it or remove this item.
                    </p>
                  )}
                </div>
              </div>
              <div
                aria-label={`Quantity for ${quotedItem?.product_title ?? "selected design"}`}
                className="cart-item__quantity"
                role="group"
              >
                <button
                  aria-label={`Decrease quantity of ${quotedItem?.product_title ?? "selected design"}`}
                  disabled={item.quantity <= 1}
                  onClick={() => setQuantity(item.variantId, item.quantity - 1)}
                  type="button"
                >
                  <Minus aria-hidden="true" size={15} />
                </button>
                <span aria-live="polite">
                  {item.quantity}
                  <span className="visually-hidden">
                    {" "}
                    complete {item.quantity === 1 ? "set" : "sets"}
                  </span>
                </span>
                <button
                  aria-label={`Increase quantity of ${quotedItem?.product_title ?? "selected design"}`}
                  disabled={item.quantity >= CART_QUANTITY_LIMIT}
                  onClick={() => setQuantity(item.variantId, item.quantity + 1)}
                  type="button"
                >
                  <Plus aria-hidden="true" size={15} />
                </button>
              </div>
              <div className="cart-item__total">
                {quote && quotedItem ? formatLkrPrice(quotedItem.line_total_minor) : "Updating…"}
              </div>
              <button
                aria-label={`Remove ${quotedItem?.product_title ?? "selected design"} from bag`}
                className="text-button cart-item__remove"
                onClick={() => removeItem(item.variantId)}
                type="button"
              >
                <X aria-hidden="true" size={17} />
                <span className="visually-hidden">Remove</span>
              </button>
            </article>
          );
        })}
        <p aria-live="polite" className="cart-sync-status" role="status">
          {syncState === "saving" && "Saving your account cart…"}
          {syncState === "saved" && "Account cart saved."}
          {syncState === "error" &&
            "Account cart is saved on this device; cloud sync needs attention."}
        </p>
      </section>

      <aside aria-labelledby="cart-summary-title" className="cart-summary">
        <h2 id="cart-summary-title">Order estimate</h2>
        {quoteError && (
          <p className="form-message form-message--error" role="alert">
            {quoteError}
          </p>
        )}
        <div className="cart-summary__line">
          <span>Items subtotal</span>
          <strong>{quote ? formatLkrPrice(quote.subtotal_minor) : "Refreshing…"}</strong>
        </div>
        <div className="cart-summary__line">
          <span>Delivery{quote?.district_name ? ` to ${quote.district_name}` : ""}</span>
          <strong>
            {quote?.delivery_fee_configured === false
              ? quote.weight_configured === false
                ? "Contact us for delivery"
                : "Choose address at checkout"
              : quote?.delivery_fee_minor == null
                ? "Refreshing…"
                : quote.delivery_fee_minor === 0
                  ? "Free"
                  : formatLkrPrice(quote.delivery_fee_minor)}
          </strong>
        </div>
        {quote?.cod_fee_minor != null && quote.cod_fee_minor > 0 && (
          <div className="cart-summary__line">
            <span>COD fee</span>
            <strong>{formatLkrPrice(quote.cod_fee_minor)}</strong>
          </div>
        )}
        {quote?.discount_minor ? (
          <div className="cart-summary__line">
            <span>{quote.offer_name ?? "Offer"}</span>
            <strong>−{formatLkrPrice(quote.discount_minor)}</strong>
          </div>
        ) : null}
        <div className="cart-summary__line cart-summary__line--total">
          <span>Estimated total</span>
          <strong>{quote?.total_minor == null ? "—" : formatLkrPrice(quote.total_minor)}</strong>
        </div>
        <p className="cart-summary__note">
          Adding items does not reserve stock. Staff confirm availability and delivery before
          fulfilment.
        </p>
        {unavailable && (
          <p className="form-message form-message--error" role="alert">
            Update quantities before continuing. Stock may change until staff confirms an order.
          </p>
        )}
        {quote && quote.all_available && !quoteError ? (
          <Link className="button button--primary" href="/checkout">
            Continue to checkout
          </Link>
        ) : quoteError ? (
          <button
            className="button button--primary"
            onClick={() => setRefreshAttempt((attempt) => attempt + 1)}
            type="button"
          >
            Retry price check
          </button>
        ) : (
          <button className="button button--primary" disabled type="button">
            {unavailable ? "Update unavailable items" : "Refreshing prices…"}
          </button>
        )}
      </aside>
    </div>
  );
}
