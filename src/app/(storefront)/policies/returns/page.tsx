import type { Metadata } from "next";
import { PolicyShell } from "@/components/storefront/policy-shell";

export const metadata: Metadata = {
  title: "Returns & refunds | Lacora",
  description: "How to ask Lacora about a return, exchange or refund.",
  robots: { index: false, follow: true },
};

export default function ReturnsPolicyPage() {
  return (
    <PolicyShell
      title="Returns & refunds"
      intro="Please contact us before sending an item back so we can review your order and give you the right return instructions."
    >
      <section>
        <h2>Requesting help</h2>
        <p>
          If an item arrives damaged, defective or different from what you ordered, contact us as
          soon as practical. Tell us your order reference and what happened. Photographs can help us
          understand the issue, but please do not send sensitive information through WhatsApp.
        </p>
        <p>
          For a change of size, colour or mind, contact us before returning anything. We will check
          the item and your order and tell you whether an exchange or return can be arranged.
        </p>
      </section>
      <section>
        <h2>Returning an item</h2>
        <p>
          Wait for our return instructions before shipping an item. Where a return is appropriate,
          keep it unused and in its original packaging where reasonably possible. This does not
          limit your rights if an item is faulty or was supplied incorrectly.
        </p>
        <p>
          We will explain the return destination and any shipping cost before you send the parcel.
          Please use a trackable service where available and retain your proof of postage.
        </p>
      </section>
      <section>
        <h2>Refunds and exchanges</h2>
        <p>
          We will review the order and, where an item must be returned, inspect it after receipt. We
          will then tell you what exchange, replacement or refund is available. Any remedy required
          by applicable consumer law still applies.
        </p>
        <p>
          Payment is currently arranged after order confirmation or by cash on delivery when
          available. If a refund is due after payment, we will confirm the refund method, amount and
          expected timing with you. Online card payments through PayHere are not available on this
          site yet.
        </p>
      </section>
      <section>
        <h2>Order cancellation</h2>
        <p>
          Contact us promptly if you need to cancel. Orders can be cancelled before dispatch. If
          payment has already been made, the team must arrange and record any due refund as part of
          the cancellation.
        </p>
      </section>
    </PolicyShell>
  );
}
