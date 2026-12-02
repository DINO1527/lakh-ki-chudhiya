import type { Metadata } from "next";
import { PolicyShell } from "@/components/storefront/policy-shell";

export const metadata: Metadata = {
  title: "Privacy policy | Lacora",
  description: "How Lacora handles information used for accounts, orders and support.",
  robots: { index: false, follow: true },
};

export default function PrivacyPolicyPage() {
  return (
    <PolicyShell
      title="Privacy policy"
      intro="This page explains the information used to run the Lacora storefront, save orders and help customers."
    >
      <section>
        <h2>Information we collect</h2>
        <p>
          When you create an account or place an order, we receive the details you enter, such as
          your name, email address, phone number, delivery address and order notes. We keep order
          items, prices, payment arrangement and fulfilment status so we can process and support
          your purchase. If you submit a review, we keep its rating and text for moderation.
        </p>
        <p>
          Our hosting and authentication services may process standard technical information, such
          as IP address, browser details and security logs. The current checkout does not collect
          card numbers or connect to an online payment gateway.
        </p>
      </section>
      <section>
        <h2>How we use information</h2>
        <p>
          We use these details to operate accounts and carts, create and fulfil orders, contact you
          about a purchase, respond to support requests, moderate reviews and protect the store
          against misuse. We do not sell customer personal information.
        </p>
      </section>
      <section>
        <h2>Cookies and device storage</h2>
        <p>
          Essential cookies keep account sessions and guest order access working. Cart selections
          are also stored in your browser; checkout uses temporary browser storage to avoid
          duplicate order submissions. The service worker may keep public pages and assets for
          offline browsing, but private account, checkout and order pages are excluded. Clearing
          browser data or blocking essential cookies can affect these features.
        </p>
      </section>
      <section>
        <h2>Who receives information</h2>
        <p>
          We use Supabase for account and order data and Cloudflare to deliver the site. Delivery
          partners may receive the contact and address details needed to fulfil a confirmed order.
          When you choose to open WhatsApp and send a message, WhatsApp handles that message under
          its own privacy terms. We may also disclose information when legally required.
        </p>
      </section>
      <section>
        <h2>Security, retention and your choices</h2>
        <p>
          Access to account and order records is restricted by account ownership and staff
          permissions. No internet service can guarantee absolute security. We keep information
          while needed for orders, support, security and required business records, then remove or
          minimise it when no longer needed.
        </p>
        <p>
          You can ask to access, correct or delete your information. We may need to verify your
          identity and keep records that law requires us to retain. Contact us using the support
          option below to make a request.
        </p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>
          We may update this page as the store changes. Any updated policy will be published here; a
          new payment provider will be described before it is offered at checkout.
        </p>
      </section>
    </PolicyShell>
  );
}
