import type { Metadata } from "next";
import Link from "next/link";
import { PolicyShell } from "@/components/storefront/policy-shell";

export const metadata: Metadata = {
  title: "Business terms & conditions | Lacora",
  description: "Terms for browsing and placing an order with Lacora.",
  robots: { index: false, follow: true },
};

export default function TermsPolicyPage() {
  return (
    <PolicyShell
      title="Business terms & conditions"
      intro="These terms describe how the Lacora storefront, orders, delivery and current payment arrangements work."
    >
      <section>
        <h2>Using the store</h2>
        <p>
          Please provide accurate contact and delivery details and use the site lawfully. If you
          create an account, keep your sign-in details private and contact us if you believe someone
          else has accessed it.
        </p>
      </section>
      <section>
        <h2>Products and prices</h2>
        <p>
          Product pages describe the sellable set, available size or colour and price in Sri Lankan
          rupees. Handcrafted pieces can show small variations. We aim to show each product
          accurately; please tell us if an item differs materially from its description.
        </p>
        <p>
          The server rechecks product availability, prices, offers and delivery fees during
          checkout. If a quote changes before submission, you must review the updated amount before
          saving an order. The saved order records the quoted items and amounts. If delivery
          arrangements need to change later, we will discuss them with you before fulfilment.
        </p>
      </section>
      <section>
        <h2>Orders and confirmation</h2>
        <p>
          Saving an order creates a pending order record. You then choose whether to open WhatsApp
          and send the prepared message yourself; opening the link alone does not send the message
          or confirm the order. Staff confirm availability and the order before reserving stock. We
          may need to contact you if an item is no longer available or the details need correction.
        </p>
      </section>
      <section>
        <h2>Payment and delivery</h2>
        <p>
          Payment is arranged after order confirmation, or by cash on delivery only when that option
          is shown for your order. This website does not currently accept online card or PayHere
          payments. Do not send card details in an order note or WhatsApp message.
        </p>
        <p>
          The checkout quote shows the applicable delivery fee. We will confirm delivery
          arrangements with you after accepting the order. Delivery timing can vary by destination
          and carrier, and a specific delivery period has not yet been published.
        </p>
      </section>
      <section>
        <h2>Cancellations, returns and refunds</h2>
        <p>
          Contact us promptly if you want to cancel before dispatch or need help after receiving
          your order. See the <Link href="/policies/returns">Returns & refunds policy</Link> for the
          current request process. Your applicable consumer rights remain in place.
        </p>
      </section>
      <section>
        <h2>Updates to these terms</h2>
        <p>
          We may update these terms as store services change. Revised terms will appear on this
          page. Please review them when placing a new order.
        </p>
      </section>
    </PolicyShell>
  );
}
