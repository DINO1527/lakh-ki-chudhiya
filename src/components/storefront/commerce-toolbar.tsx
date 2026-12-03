import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CartIndicator } from "@/features/cart/components/cart-indicator";

export function CommerceToolbar({
  title = "Lacora.",
  backHref = "/",
  backLabel = "Back to home",
}: {
  title?: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <nav aria-label="Shopping navigation" className="commerce-toolbar">
      <Link aria-label={backLabel} className="commerce-toolbar__back" href={backHref}>
        <ArrowLeft aria-hidden="true" size={20} strokeWidth={1.6} />
        <span>{backLabel}</span>
      </Link>
      <Link className="commerce-toolbar__title" href="/shop">
        {title}
      </Link>
      <CartIndicator />
    </nav>
  );
}
