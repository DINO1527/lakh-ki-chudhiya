"use client";
import type { District, SavedAddress } from "@/features/delivery/domain/types";
import { saveAddress } from "@/features/delivery/server/actions";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useCart } from "@/features/cart/components/cart-provider";
import type { CheckoutPaymentMethod } from "@/features/payments/domain/payment";
import type { CartQuote } from "@/features/cart/domain/cart";
import {
  isCheckoutFieldErrors,
  validateCheckoutDetails,
  type CheckoutDetails,
  type CheckoutField,
  type CheckoutFieldErrors,
} from "@/features/orders/domain/checkout-validation";
import { formatLkrPrice } from "@/features/products/domain/product-variant";

type CheckoutValues = CheckoutDetails;

export type CheckoutPrefill = Partial<CheckoutValues>;

const EMPTY_VALUES: CheckoutValues = {
  customerName: "",
  customerEmail: "",
  customerPhone: "",
  deliveryAddress: "",
  deliveryCity: "",
  deliveryPostalCode: "",
  deliveryNote: "",
};

export function CheckoutForm({
  isSignedIn,
  savedAddresses = [],
  districts = [],
  initialValues,
}: {
  isSignedIn: boolean;
  savedAddresses?: SavedAddress[];
  districts?: District[];
  initialValues?: CheckoutPrefill;
}) {
  const { items, hydrated, completeCheckout } = useCart();
  const router = useRouter();
  const [selectedAddress, setSelectedAddress] = useState(
    savedAddresses.find((a) => a.is_default)?.id ?? savedAddresses[0]?.id ?? "",
  );
  const [addressMessage, setAddressMessage] = useState("");
  const [savingAddress, setSavingAddress] = useState(false);
  const [makeDefault, setMakeDefault] = useState(
    savedAddresses.find((a) => a.is_default)?.id === selectedAddress,
  );

  const [quoteState, setQuoteState] = useState<{
    key: string;
    quote?: CartQuote;
    error?: string;
  } | null>(null);
  const [values, setValues] = useState<CheckoutValues>(() => ({
    ...EMPTY_VALUES,
    ...initialValues,
  }));
  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>("cod");
  const itemsKey = JSON.stringify([items, values.deliveryDistrict, paymentMethod]);
  const currentQuoteState = quoteState?.key === itemsKey ? quoteState : null;
  const quote = currentQuoteState?.quote ?? null;
  const quoteError = currentQuoteState?.error ?? "";
  const submitLock = useRef(false);
  const retryKey = useRef<{ fingerprint: string; key: string } | null>(null);
  const [quoteRetry, setQuoteRetry] = useState(0);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<CheckoutFieldErrors>({});

  function updateField(field: CheckoutField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setMessage("");
  }

  function focusFirstFieldError(errors: CheckoutFieldErrors) {
    const firstField = Object.keys(errors)[0] as CheckoutField | undefined;
    if (firstField) document.getElementById(`checkout-${firstField}`)?.focus();
  }

  function renderFieldError(field: CheckoutField) {
    const error = fieldErrors[field];
    return error ? (
      <span className="field-error" id={`checkout-${field}-error`}>
        {error}
      </span>
    ) : null;
  }

  useEffect(() => {
    if (!hydrated || items.length === 0) return;
    const controller = new AbortController();
    void fetch("/api/cart/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items, districtCode: values.deliveryDistrict, paymentMethod }),
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Cart prices could not be refreshed.");
        return (await response.json()) as CartQuote;
      })
      .then((nextQuote) => {
        setQuoteState({ key: itemsKey, quote: nextQuote });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setQuoteState({
            key: itemsKey,
            error: error instanceof Error ? error.message : "Cart prices could not be refreshed.",
          });
        }
      });
    return () => controller.abort();
  }, [hydrated, items, itemsKey, quoteRetry, values.deliveryDistrict, paymentMethod]);

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current) return;
    const nextFieldErrors = validateCheckoutDetails(values);
    if (paymentMethod === "card" && !values.customerEmail.trim())
      nextFieldErrors.customerEmail = "Enter an email address for card payment.";
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setMessage("Please correct the highlighted contact and delivery details.");
      focusFirstFieldError(nextFieldErrors);
      return;
    }
    setFieldErrors({});
    if (
      !quote ||
      !quote.all_available ||
      quote.delivery_fee_configured === false ||
      (paymentMethod === "cod" && !quote.cod_available) ||
      (paymentMethod === "card" && !quote.online_payment_available) ||
      submitting
    )
      return;
    submitLock.current = true;
    setSubmitting(true);
    setMessage("");

    try {
      const sessionResponse = await fetch("/api/checkout/session", {
        method: "POST",
        signal: AbortSignal.timeout(20_000),
      });
      if (!sessionResponse.ok)
        throw new Error("Checkout could not be started. Refresh and try again.");

      // Quote refreshes must not create a new order after an uncertain saved response.
      const payload = { items, ...values, paymentMethod };
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(payload)),
      );
      const fingerprint = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      const keyName = "lakh-checkout-request-v2";
      if (!retryKey.current || retryKey.current.fingerprint !== fingerprint) {
        let saved: unknown;
        try {
          saved = JSON.parse(sessionStorage.getItem(keyName) ?? "null");
        } catch {
          /* In-memory retries still work when storage is blocked. */
        }
        const previous = saved as { fingerprint?: unknown; key?: unknown } | null;
        retryKey.current = {
          fingerprint,
          key:
            previous?.fingerprint === fingerprint &&
            typeof previous.key === "string" &&
            /^[a-f0-9-]{36}$/i.test(previous.key)
              ? previous.key
              : crypto.randomUUID(),
        };
        try {
          sessionStorage.setItem(keyName, JSON.stringify(retryKey.current));
        } catch {
          /* Never persist contact details. */
        }
      }
      const idempotencyKey = retryKey.current.key;

      const response = await fetch("/api/checkout", {
        signal: AbortSignal.timeout(20_000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          idempotencyKey,
          ...values,
          confirmedSubtotalMinor: quote.subtotal_minor,
          confirmedQuoteHash: quote.quote_hash,
          paymentMethod,
        }),
      });
      const result = (await response.json()) as {
        error?: string;
        quote?: CartQuote | null;
        reference?: string;
        fieldErrors?: unknown;
      };

      if (response.status === 409 && result.error === "price_changed") {
        if (result.quote) setQuoteState({ key: itemsKey, quote: result.quote });
        setMessage("Prices changed. Review the updated subtotal and submit again to confirm.");
        return;
      }
      if (!response.ok || !result.reference || !/^[A-Z0-9-]{8,32}$/.test(result.reference)) {
        if (isCheckoutFieldErrors(result.fieldErrors) && Object.keys(result.fieldErrors).length) {
          setFieldErrors(result.fieldErrors);
          setMessage(
            result.error ?? "Please correct the highlighted contact and delivery details.",
          );
          focusFirstFieldError(result.fieldErrors);
          return;
        }
        throw new Error(result.error ?? "The order could not be saved. Your cart is still here.");
      }

      try {
        sessionStorage.removeItem(keyName);
      } catch {
        /* Optional retry cache. */
      }
      completeCheckout(items);
      router.push(`/order/${encodeURIComponent(result.reference)}`);
    } catch (error) {
      setMessage(
        error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")
          ? "The result is uncertain. Retry the same details to recover your saved order."
          : error instanceof Error
            ? error.message
            : "The order could not be saved. Retry from this page.",
      );
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  if (!hydrated) return <p role="status">Loading checkout…</p>;
  if (items.length === 0) {
    return (
      <section className="cart-empty">
        <h2>Your cart is empty</h2>
        <Link className="button button--primary" href="/shop">
          Browse bangles
        </Link>
      </section>
    );
  }

  return (
    <div className="checkout-layout">
      <form className="account-form checkout-form" noValidate onSubmit={submitOrder}>
        <h2>Contact and delivery</h2>
        {isSignedIn ? (
          <p className="field-hint">
            This order will be saved to your customer account.{" "}
            <Link href="/account/profile">Manage saved details</Link>
          </p>
        ) : (
          <p className="field-hint">
            You can check out as a guest, or{" "}
            <Link href="/account/login?next=%2Fcheckout">sign in</Link> first.
          </p>
        )}
        <label>
          Name
          <input
            autoComplete="name"
            aria-describedby={fieldErrors.customerName ? "checkout-customerName-error" : undefined}
            aria-invalid={Boolean(fieldErrors.customerName)}
            id="checkout-customerName"
            maxLength={120}
            onChange={(event) => updateField("customerName", event.target.value)}
            required
            value={values.customerName}
          />
          {renderFieldError("customerName")}
        </label>
        <label>
          Email (optional)
          <input
            autoComplete="email"
            aria-describedby={
              fieldErrors.customerEmail ? "checkout-customerEmail-error" : undefined
            }
            aria-invalid={Boolean(fieldErrors.customerEmail)}
            id="checkout-customerEmail"
            maxLength={254}
            onChange={(event) => updateField("customerEmail", event.target.value)}
            type="email"
            value={values.customerEmail}
          />
          {renderFieldError("customerEmail")}
        </label>
        <label>
          Phone
          <input
            autoComplete="tel"
            aria-describedby={
              fieldErrors.customerPhone ? "checkout-customerPhone-error" : undefined
            }
            aria-invalid={Boolean(fieldErrors.customerPhone)}
            maxLength={40}
            id="checkout-customerPhone"
            inputMode="tel"
            onChange={(event) => updateField("customerPhone", event.target.value)}
            required
            type="tel"
            value={values.customerPhone}
          />
          {renderFieldError("customerPhone")}
        </label>
        {isSignedIn && (
          <>
            <label>
              Delivery address selection
              <select
                value={selectedAddress}
                onChange={(event) => {
                  const id = event.target.value;
                  setSelectedAddress(id);
                  setMakeDefault(savedAddresses.find((a) => a.id === id)?.is_default ?? false);
                  const a = savedAddresses.find((a) => a.id === id);
                  if (a)
                    setValues((current) => ({
                      ...current,
                      customerName: a.recipient_name,
                      customerPhone: a.phone,
                      deliveryAddress: a.address,
                      deliveryCity: a.city,
                      deliveryDistrict: a.district_code ?? "",
                      deliveryPostalCode: a.postal_code,
                    }));
                  else
                    setValues((current) => ({
                      ...current,
                      deliveryAddress: "",
                      deliveryCity: "",
                      deliveryDistrict: "",
                      deliveryPostalCode: "",
                    }));
                }}
              >
                <option value="">Add a new address</option>
                {savedAddresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}: {a.address}, {a.city}
                    {a.is_default ? " (default)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <p>
              Address changes here apply to this order. Use Save address to keep them in your
              account.
            </p>
          </>
        )}
        <label>
          Delivery address
          <textarea
            autoComplete="street-address"
            aria-describedby={
              fieldErrors.deliveryAddress ? "checkout-deliveryAddress-error" : undefined
            }
            aria-invalid={Boolean(fieldErrors.deliveryAddress)}
            maxLength={300}
            id="checkout-deliveryAddress"
            onChange={(event) => updateField("deliveryAddress", event.target.value)}
            required
            rows={3}
            value={values.deliveryAddress}
          />
          {renderFieldError("deliveryAddress")}
        </label>
        <label>
          District
          <select
            required
            id="checkout-deliveryDistrict"
            value={values.deliveryDistrict ?? ""}
            onChange={(event) => updateField("deliveryDistrict", event.target.value)}
            aria-invalid={Boolean(fieldErrors.deliveryDistrict)}
          >
            <option value="">Choose district</option>
            {districts.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
                {d.is_active ? "" : " — delivery unavailable"}
              </option>
            ))}
          </select>
          {renderFieldError("deliveryDistrict")}
        </label>
        <label>
          City or town
          <input
            autoComplete="address-level2"
            aria-describedby={fieldErrors.deliveryCity ? "checkout-deliveryCity-error" : undefined}
            aria-invalid={Boolean(fieldErrors.deliveryCity)}
            id="checkout-deliveryCity"
            maxLength={100}
            onChange={(event) => updateField("deliveryCity", event.target.value)}
            required
            value={values.deliveryCity}
          />
          {renderFieldError("deliveryCity")}
        </label>
        <label>
          Postal code (optional)
          <input
            autoComplete="postal-code"
            aria-describedby={
              fieldErrors.deliveryPostalCode ? "checkout-deliveryPostalCode-error" : undefined
            }
            aria-invalid={Boolean(fieldErrors.deliveryPostalCode)}
            maxLength={24}
            id="checkout-deliveryPostalCode"
            onChange={(event) => updateField("deliveryPostalCode", event.target.value)}
            value={values.deliveryPostalCode}
          />
          {renderFieldError("deliveryPostalCode")}
        </label>
        <label>
          Delivery note (optional)
          <textarea
            aria-describedby={fieldErrors.deliveryNote ? "checkout-deliveryNote-error" : undefined}
            aria-invalid={Boolean(fieldErrors.deliveryNote)}
            id="checkout-deliveryNote"
            maxLength={500}
            onChange={(event) => updateField("deliveryNote", event.target.value)}
            rows={2}
            value={values.deliveryNote}
          />
          {renderFieldError("deliveryNote")}
        </label>
        {isSignedIn && (
          <>
            <label>
              <input
                type="checkbox"
                checked={makeDefault}
                onChange={(e) => setMakeDefault(e.target.checked)}
              />
              Use as my default address
            </label>
            <button
              className="button button--secondary"
              type="button"
              disabled={savingAddress || submitting}
              onClick={async () => {
                setSavingAddress(true);
                try {
                  const data = new FormData();
                  for (const [key, value] of Object.entries({
                    id: selectedAddress,
                    label:
                      savedAddresses.find((a) => a.id === selectedAddress)?.label ??
                      "Checkout address",
                    recipient_name: values.customerName,
                    phone: values.customerPhone,
                    address: values.deliveryAddress,
                    city: values.deliveryCity,
                    district_code: values.deliveryDistrict ?? "",
                    postal_code: values.deliveryPostalCode,
                  }))
                    data.set(key, value);
                  if (makeDefault) data.set("is_default", "on");
                  const result = await saveAddress({ message: "", ok: false }, data);
                  setAddressMessage(result.message);
                  if (result.ok) {
                    if (result.addressId) setSelectedAddress(result.addressId);
                    router.refresh();
                  }
                } catch {
                  setAddressMessage("Address could not be saved. Retry.");
                } finally {
                  setSavingAddress(false);
                }
              }}
            >
              {savingAddress ? "Saving…" : "Save address to account"}
            </button>
            {addressMessage && <p role="status">{addressMessage}</p>}
          </>
        )}
        <fieldset className="checkout-payment-options" disabled={submitting}>
          <legend>Choose how to pay</legend>
          <label>
            <input
              checked={paymentMethod === "cod"}
              disabled={!quote?.cod_available}
              name="payment_method"
              onChange={() => {
                setPaymentMethod("cod");
                setMessage("");
              }}
              type="radio"
              value="cod"
            />
            <span>
              Cash on delivery{!quote?.cod_available ? " · unavailable for this order" : ""}
            </span>
          </label>
          <label>
            <input
              checked={paymentMethod === "card"}
              disabled={!quote?.online_payment_available}
              name="payment_method"
              onChange={() => {
                setPaymentMethod("card");
                setMessage("");
              }}
              type="radio"
              value="card"
            />
            <span>
              Card payment{!quote?.online_payment_available ? " · currently unavailable" : ""}
            </span>
          </label>
          <p className="field-hint">
            {paymentMethod === "card"
              ? "After the store confirms your order and reserves your pieces, continue to secure card payment from your order page."
              : "Pay the confirmed order total when your delivery arrives."}
          </p>
          {quote && !quote.cod_available && !quote.online_payment_available && (
            <p role="alert" className="form-message form-message--error">
              No payment method is currently available for this order. Please return to your bag or
              try again later.
            </p>
          )}
        </fieldset>
        {message && (
          <p className="form-message form-message--error" role="alert">
            {message}
          </p>
        )}
        <button
          className="button button--primary"
          disabled={
            submitting ||
            !quote ||
            !quote.all_available ||
            quote.delivery_fee_configured === false ||
            (paymentMethod === "cod" && !quote.cod_available) ||
            (paymentMethod === "card" && !quote.online_payment_available) ||
            Boolean(quoteError)
          }
          type="submit"
        >
          {submitting ? "Saving order…" : "Place order"}
        </button>
        <p className="field-hint">
          Your order is saved for confirmation. Stock is reserved when the store confirms it. No
          payment is taken when placing this order.
        </p>
        <p className="field-hint">
          Before ordering, read our <Link href="/policies/terms">terms & conditions</Link>,{" "}
          <Link href="/policies/privacy">privacy policy</Link> and{" "}
          <Link href="/policies/returns">returns & refunds policy</Link>.
        </p>
      </form>

      <aside aria-labelledby="checkout-summary-title" className="cart-summary">
        <h2 id="checkout-summary-title">Order summary</h2>
        {quoteError && (
          <p className="form-message form-message--error" role="alert">
            {quoteError}
            <button
              type="button"
              className="text-link"
              onClick={() => setQuoteRetry((count) => count + 1)}
            >
              Retry prices
            </button>
          </p>
        )}
        {quote?.items.map((item) => (
          <div className="checkout-summary-item" key={item.variant_id}>
            {item.product_preview?.images[0] ? (
              <Image
                alt={item.product_preview.images[0].altText}
                className="checkout-summary-item__image"
                height={160}
                src={item.product_preview.images[0].url}
                unoptimized
                width={160}
              />
            ) : (
              <span aria-hidden="true" className="checkout-summary-item__placeholder">
                L
              </span>
            )}
            <span className="checkout-summary-item__description">
              <strong>{item.product_title}</strong>
              <small>
                Size {item.variant_label} · {item.quantity} complete{" "}
                {item.quantity === 1 ? "set" : "sets"}
                {item.set_count ? ` of ${item.set_count} bangles` : ""}
              </small>
            </span>
            <strong>{formatLkrPrice(item.line_total_minor)}</strong>
          </div>
        ))}
        <div className="cart-summary__line cart-summary__line--total">
          <span>Items subtotal</span>
          <strong>{quote ? formatLkrPrice(quote.subtotal_minor) : "Refreshing…"}</strong>
        </div>
        {quote?.discount_minor ? (
          <div className="cart-summary__line">
            <span>{quote.offer_name ? `${quote.offer_name} discount` : "Offer discount"}</span>
            <strong>−{formatLkrPrice(quote.discount_minor)}</strong>
          </div>
        ) : null}
        <div className="cart-summary__line">
          <span>Delivery</span>
          <strong>
            {quote?.delivery_fee_configured === false
              ? "Select a district / delivery needs setup"
              : quote?.delivery_fee_minor != null
                ? quote.delivery_fee_minor === 0
                  ? "Free"
                  : formatLkrPrice(quote.delivery_fee_minor)
                : "Refreshing…"}
          </strong>
        </div>
        {quote?.shipment_weight_grams != null && (
          <p>Shipment weight: {quote.shipment_weight_grams} g</p>
        )}
        {quote?.additional_delivery_review && (
          <p role="status">
            This shipment exceeds the district’s included weight. Additional delivery charges may
            apply. Staff will confirm the final amount before payment or dispatch.
          </p>
        )}
        {paymentMethod === "cod" && (
          <div className="cart-summary__line">
            <span>COD service fee</span>
            <strong>{formatLkrPrice(quote?.cod_fee_minor ?? 0)}</strong>
          </div>
        )}
        <div className="cart-summary__line cart-summary__line--total">
          <span>Order total</span>
          <strong>{quote?.total_minor != null ? formatLkrPrice(quote.total_minor) : "—"}</strong>
        </div>
        {quote?.delivery_fee_configured === false ? (
          <p className="form-message form-message--error" role="alert">
            Choose a delivery district. If delivery is unavailable or a product weight is missing,
            contact the store before checkout.
          </p>
        ) : null}
        {quote && !quote.all_available && (
          <p className="form-message form-message--error" role="alert">
            A quantity is no longer available. Return to your cart to change it.
          </p>
        )}
        <Link className="text-link" href="/cart">
          Edit cart
        </Link>
      </aside>
    </div>
  );
}
