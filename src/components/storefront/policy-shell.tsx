import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./policy-shell.module.css";

const policyLinks = [
  { href: "/policies/returns", label: "Returns & refunds" },
  { href: "/policies/privacy", label: "Privacy" },
  { href: "/policies/terms", label: "Terms & conditions" },
] as const;

export function PolicyShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className={`page-shell ${styles.page}`} id="main-content">
      <p className="eyebrow">Lacora · customer care</p>
      <h1 className="page-heading">{title}</h1>
      <p className="page-intro">{intro}</p>
      <p className={styles.reviewNotice}>
        These policy details are being finalised for the store. Please confirm the current terms
        with us before placing an order.
      </p>
      <nav aria-label="Store policies" className={styles.navigation}>
        {policyLinks.map(({ href, label }) => (
          <Link href={href} key={href}>
            {label}
          </Link>
        ))}
      </nav>
      <div className={styles.content}>{children}</div>
      <section aria-labelledby="policy-contact-title" className={styles.contact}>
        <h2 id="policy-contact-title">Questions about a policy?</h2>
        <p>
          Email{" "}
          <a href="mailto:dinoshan.theiventhiran@gmail.com">dinoshan.theiventhiran@gmail.com</a> or
          call <a href="tel:0779028812">077 902 8812</a>. Please include your order reference when
          asking about a purchase.
        </p>
      </section>
    </main>
  );
}
