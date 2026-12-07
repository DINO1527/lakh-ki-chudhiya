"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, Minus, Plus, Ruler, ShoppingBag, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useCart } from "@/features/cart/components/cart-provider";
import { CART_ITEM_LIMIT } from "@/features/cart/domain/cart";
import { formatLkrPrice, formatVariantLabel, type ProductVariant } from "../domain/product-variant";
import { remainingPurchaseQuantity, type PurchaseVariant } from "../domain/purchase-selection";
import { fetchPurchaseOptions } from "./purchase-options-request";

type VariantPickerProps = {
  productId: string;
  productTitle: string;
  variants: readonly ProductVariant[];
};

export function VariantPicker({ productId, productTitle, variants }: VariantPickerProps) {
  const router = useRouter();
  const titleId = useId();
  const quantityId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const submitting = useRef(false);
  const { addItem, hydrated, items, syncsToAccount, syncState } = useCart();
  const [intent, setIntent] = useState<"add" | "buy" | null>(null);
  const [options, setOptions] = useState<PurchaseVariant[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [awaitingSync, setAwaitingSync] = useState(false);
  const [checkoutPending, startCheckout] = useTransition();
  const selected = options.find((variant) => variant.id === selectedId);
  const inBag = (id: string) => items.find((item) => item.variantId === id)?.quantity ?? 0;
  const maxQuantity = selected ? remainingPurchaseQuantity(selected, inBag(selected.id)) : 0;
  const bagFull = items.length >= CART_ITEM_LIMIT && !inBag(selectedId);
  const valid =
    Boolean(selected) &&
    Number.isSafeInteger(quantity) &&
    quantity >= 1 &&
    quantity <= maxQuantity &&
    !bagFull;
  const syncMessage = awaitingSync
    ? syncState === "saved"
      ? "Your bag is up to date."
      : syncState === "error"
        ? "Saved on this device. Account sync failed; open your bag to retry."
        : "Saving your bag to your account…"
    : notice;

  useEffect(() => () => request.current?.abort(), []);

  function close() {
    request.current?.abort();
    dialog.current?.close();
    setIntent(null);
    setLoading(false);
    setSaving(false);
    submitting.current = false;
  }

  async function refresh() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    try {
      const result = await fetchPurchaseOptions(productId, controller.signal);
      if (!controller.signal.aborted) setOptions(result.variants);
    } catch {
      if (!controller.signal.aborted) {
        setOptions([]);
        setError("We couldn’t check availability. Please try again.");
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function open(nextIntent: "add" | "buy") {
    setIntent(nextIntent);
    setSelectedId("");
    setQuantity(1);
    setOptions([]);
    setNotice("");
    setAwaitingSync(false);
    dialog.current?.showModal();
    void refresh();
  }

  async function confirm() {
    if (!selected || !valid || !hydrated || submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError("");
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const result = await fetchPurchaseOptions(productId, controller.signal);
      if (controller.signal.aborted) return;
      setOptions(result.variants);
      const fresh = result.variants.find((variant) => variant.id === selected.id);
      if (!fresh || quantity > remainingPurchaseQuantity(fresh, inBag(selected.id))) {
        setError("Availability changed. Review the size and quantity before trying again.");
        return;
      }
      if (fresh.priceMinor !== selected.priceMinor) {
        setError("The price changed. Review the updated price and confirm again.");
        return;
      }
      addItem(fresh.id, quantity);
      const buyNow = intent === "buy";
      setAwaitingSync(syncsToAccount);
      setNotice(`${quantity} complete ${quantity === 1 ? "set" : "sets"} added to your bag.`);
      close();
      if (buyNow) startCheckout(() => router.push("/checkout"));
    } catch {
      if (!controller.signal.aborted)
        setError("We couldn’t confirm availability. Your bag hasn’t changed. Please try again.");
    } finally {
      if (!controller.signal.aborted) {
        submitting.current = false;
        setSaving(false);
      }
    }
  }

  return (
    <section className="variant-picker">
      <p className="purchase-flow-hint">Choose your size and quantity after tapping below.</p>
      <div className="variant-picker__actions purchase-triggers">
        <button
          aria-haspopup="dialog"
          className="button button--primary variant-picker__submit"
          disabled={!hydrated || checkoutPending}
          onClick={() => open("add")}
          type="button"
        >
          <ShoppingBag aria-hidden="true" size={18} /> Add to bag
        </button>
        <button
          aria-haspopup="dialog"
          className="button button--quiet"
          disabled={!hydrated || checkoutPending}
          onClick={() => open("buy")}
          type="button"
        >
          {checkoutPending ? "Opening checkout…" : "Buy now"}
        </button>
      </div>
      {!variants.some((variant) => variant.isAvailable) && (
        <p className="purchase-flow-hint">
          Currently unavailable. Open size selection to check the latest stock.
        </p>
      )}
      <p className="variant-picker__checkout-note">
        Buy now adds your selection to your bag and opens checkout for all bag items.
      </p>
      {syncMessage && (
        <p aria-live="polite" className="purchase-notice" role="status">
          {syncMessage} <Link href="/cart">View bag</Link>
        </p>
      )}
      <dialog
        aria-labelledby={titleId}
        className="purchase-sheet"
        data-lenis-prevent
        ref={dialog}
        onCancel={(event) => {
          event.preventDefault();
          event.stopPropagation();
          close();
        }}
        onClose={() => {
          if (intent) close();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="purchase-sheet__surface" aria-busy={loading || saving}>
          <header className="purchase-sheet__header">
            <div>
              <p className="eyebrow">{productTitle}</p>
              <h2 id={titleId}>Choose size & quantity</h2>
            </div>
            <button
              autoFocus
              aria-label="Close size selection"
              className="purchase-sheet__close"
              type="button"
              onClick={close}
            >
              <X aria-hidden="true" size={22} />
            </button>
          </header>
          <Link className="variant-picker__size-guide" href="/size-guide">
            <Ruler aria-hidden="true" size={16} /> Size guide
          </Link>
          {loading ? (
            <p role="status" className="purchase-sheet__loading">
              <LoaderCircle aria-hidden="true" className="icon-spin" size={20} /> Checking sizes and
              availability…
            </p>
          ) : (
            <>
              <fieldset className="purchase-sheet__sizes" disabled={saving}>
                <legend>Size</legend>
                {options.map((variant) => {
                  const remaining = remainingPurchaseQuantity(variant, inBag(variant.id));
                  const full = !inBag(variant.id) && items.length >= CART_ITEM_LIMIT;
                  return (
                    <label
                      className="purchase-size"
                      data-unavailable={remaining === 0 || full}
                      key={variant.id}
                    >
                      <input
                        checked={selectedId === variant.id}
                        disabled={remaining === 0 || full}
                        name={`${titleId}-size`}
                        onChange={() => {
                          setSelectedId(variant.id);
                          setQuantity(1);
                          setError("");
                        }}
                        type="radio"
                        value={variant.id}
                      />
                      <span>
                        <strong>{formatVariantLabel(variant)}</strong>
                        <small>
                          {remaining === 0
                            ? variant.purchaseLimit === 0
                              ? "Out of stock"
                              : "Available stock already in your bag"
                            : full
                              ? "Bag is full"
                              : `Up to ${remaining} ${remaining === 1 ? "set" : "sets"} available to add`}
                        </small>
                      </span>
                      <span>{formatLkrPrice(variant.priceMinor)}</span>
                    </label>
                  );
                })}
              </fieldset>
              {!options.length && !error && <p role="status">No sizes are currently available.</p>}
              <div className="purchase-sheet__quantity">
                <label htmlFor={quantityId}>Complete sets</label>
                <div className="purchase-stepper">
                  <button
                    aria-label="Decrease quantity"
                    disabled={!selected || saving || quantity <= 1}
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    type="button"
                  >
                    <Minus aria-hidden="true" size={18} />
                  </button>
                  <input
                    aria-describedby={`${quantityId}-hint`}
                    aria-invalid={Boolean(selected) && !valid}
                    disabled={!selected || saving || maxQuantity === 0}
                    id={quantityId}
                    inputMode="numeric"
                    min={1}
                    max={maxQuantity || 1}
                    step={1}
                    type="number"
                    value={quantity}
                    onChange={(event) => {
                      setQuantity(Number(event.target.value));
                      setError("");
                    }}
                  />
                  <button
                    aria-label="Increase quantity"
                    disabled={!selected || saving || quantity >= maxQuantity}
                    onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                    type="button"
                  >
                    <Plus aria-hidden="true" size={18} />
                  </button>
                </div>
              </div>
              <p className="purchase-flow-hint" id={`${quantityId}-hint`}>
                {selected
                  ? maxQuantity === 0
                    ? selected.purchaseLimit === 0
                      ? "This size is now out of stock. Choose another available size."
                      : "All available sets for this size are already in your bag."
                    : `Enter 1–${maxQuantity} complete sets. ${inBag(selected.id)} already in your bag.`
                  : "Select an available size to choose the quantity."}
              </p>
              {selected && !valid && (
                <p className="form-message form-message--error">
                  {bagFull
                    ? "Your bag is full. Remove a size before adding another."
                    : maxQuantity === 0
                      ? "No more sets of this size can be added."
                      : `Choose a whole quantity between 1 and ${maxQuantity}.`}
                </p>
              )}
            </>
          )}
          {error && (
            <div role="alert" className="form-message form-message--error">
              <p>{error}</p>
              {!options.length && (
                <button
                  className="button button--quiet"
                  disabled={loading || saving}
                  onClick={() => void refresh()}
                  type="button"
                >
                  Try again
                </button>
              )}
            </div>
          )}
          <p className="purchase-flow-hint">
            Adding to your bag does not reserve stock. Availability is checked again before order
            confirmation.
          </p>
          <footer className="purchase-sheet__footer">
            {selected && valid && (
              <p>
                {formatVariantLabel(selected)} · {quantity} {quantity === 1 ? "set" : "sets"}
                <strong>{formatLkrPrice(selected.priceMinor * quantity)}</strong>
              </p>
            )}
            <button
              className="button button--primary"
              disabled={!valid || !hydrated || loading || saving}
              onClick={() => void confirm()}
              type="button"
            >
              {saving
                ? "Checking availability…"
                : intent === "buy"
                  ? "Continue to checkout"
                  : "Add to bag"}
            </button>
          </footer>
        </div>
      </dialog>
    </section>
  );
}
