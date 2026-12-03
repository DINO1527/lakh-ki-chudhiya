import Link from "next/link";
import { ArrowLeft, ChevronRight, LayoutGrid, Package, ShieldCheck, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { ACCOUNT_SECTIONS, type AccountSection } from "../domain/account";

const icons = { overview: LayoutGrid, orders: Package, profile: UserRound, security: ShieldCheck };
export function AccountShell({
  active,
  title,
  description,
  children,
}: Readonly<{ active: AccountSection; title: string; description: string; children: ReactNode }>) {
  return (
    <main className="customer-account" id="main-content">
      <header className="customer-account__toolbar">
        <Link
          aria-label={active === "overview" ? "Back to shop" : "Back to account"}
          className="account-back"
          href={active === "overview" ? "/shop" : "/account"}
        >
          <ArrowLeft aria-hidden="true" size={20} />
        </Link>
        <span>{active === "overview" ? "My account" : title}</span>
        <Link className="account-store-link" href="/shop">
          Shop <ChevronRight aria-hidden="true" size={14} />
        </Link>
      </header>
      <div className="customer-account__layout">
        <aside className="customer-account__sidebar">
          <p className="eyebrow">Made for you</p>
          <h2>Your Lacora</h2>
          <nav aria-label="Account sections" className="account-section-nav">
            {ACCOUNT_SECTIONS.map((item) => {
              const Icon = icons[item.key];
              return (
                <Link
                  aria-current={active === item.key ? "page" : undefined}
                  href={item.href}
                  key={item.key}
                >
                  <Icon aria-hidden="true" size={19} />
                  <span>{item.label}</span>
                  <ChevronRight className="account-nav-arrow" aria-hidden="true" size={16} />
                </Link>
              );
            })}
          </nav>
        </aside>
        <div className="customer-account__content">
          <header className="account-heading">
            <p className="eyebrow">Your account</p>
            <h1>{title}</h1>
            <p>{description}</p>
          </header>
          {children}
        </div>
      </div>
    </main>
  );
}
