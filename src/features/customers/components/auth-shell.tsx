import Link from "next/link";
import { ArrowLeft, Gem, ShieldCheck, ShoppingBag } from "lucide-react";
import type { ReactNode } from "react";

export function AuthShell({
  title,
  description,
  admin = false,
  children,
}: Readonly<{ title: string; description: string; admin?: boolean; children: ReactNode }>) {
  return (
    <main className="auth-page" id="main-content">
      <div className="auth-layout">
        <aside
          className="auth-story"
          aria-label={admin ? "Lacora store desk" : "Welcome to Lacora"}
        >
          <Link className="auth-brand" href="/">
            <Gem aria-hidden="true" /> LACORA
          </Link>
          <div className="auth-orbit" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="auth-story__copy">
            <p className="auth-kicker">
              {admin ? "Behind every beautiful detail" : "Handcrafted. Personal. Yours."}
            </p>
            <h2>
              {admin ? (
                <>
                  A thoughtful space.
                  <br />
                  <em>For your store.</em>
                </>
              ) : (
                <>
                  Your next chapter,
                  <br />
                  <em>beautifully adorned.</em>
                </>
              )}
            </h2>
            <p>
              {admin
                ? "Keep your collections, orders and everyday details in one place."
                : "A little colour. A familiar circle. Discover pieces that feel like you."}
            </p>
          </div>
          <p className="auth-story__note">
            {admin ? <ShieldCheck aria-hidden="true" /> : <ShoppingBag aria-hidden="true" />}
            {admin
              ? "Access for authorised staff only"
              : "Your favourites, orders and bag, together"}
          </p>
        </aside>
        <section className="auth-panel" aria-labelledby="auth-title">
          <Link className="auth-back" href="/shop">
            <ArrowLeft aria-hidden="true" size={16} /> Back to the store
          </Link>
          <div className="auth-panel__content">
            <p className="auth-kicker">{admin ? "Store desk" : "Your Lacora account"}</p>
            <h1 id="auth-title">{title}</h1>
            <p className="auth-description">{description}</p>
            {children}
          </div>
          <p className="auth-footnote">
            <ShieldCheck aria-hidden="true" size={16} />
            {admin
              ? "Staff permissions are checked on the server."
              : "Your account, with a little extra care."}
          </p>
        </section>
      </div>
    </main>
  );
}
