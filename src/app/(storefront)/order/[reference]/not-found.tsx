import Link from "next/link";
import { PackageSearch } from "lucide-react";
export default function OrderNotFound() {
  return (
    <main className="order-detail-view order-unavailable" id="main-content">
      <PackageSearch aria-hidden="true" size={38} />
      <h1>This order isn’t available here</h1>
      <p>
        Sign in with the account used for the order, or return on the device where you placed it.
      </p>
      <Link className="auth-submit" href="/account/login?next=/account/orders">
        Sign in to view orders
      </Link>
      <Link className="account-cancel" href="/shop">
        Back to shop
      </Link>
    </main>
  );
}
