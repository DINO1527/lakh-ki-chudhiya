import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageSquareText } from "lucide-react";
import { accountOrderReturn } from "@/features/customers/domain/account";
import { AccountLoadError } from "@/features/customers/components/account-feedback";
import { OrderReviewSection } from "@/features/customers/components/order-review-section";
import { getOrderSummaryByReference } from "@/features/orders/server/order-summary";
import { OrderDetail } from "@/features/orders/components/order-detail";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Order details | Lacora",
  robots: { index: false, follow: false },
};
type PageProps = {
  params: Promise<{ reference: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
export default async function OrderPage({ params, searchParams }: PageProps) {
  const [{ reference }, query] = await Promise.all([params, searchParams]);
  const fromAccount = query.from === "account";
  const back = fromAccount ? accountOrderReturn(query.returnTo) : "/shop";
  const result = await getOrderSummaryByReference(reference);
  if (result.status === "not_found") notFound();
  if (result.status === "error")
    return (
      <main className="order-detail-view" id="main-content">
        <Link className="account-order-back" href={back}>
          <ArrowLeft aria-hidden="true" size={18} />
          {fromAccount ? "Back to orders" : "Back to shop"}
        </Link>
        <h1>Order details unavailable</h1>
        <AccountLoadError message="We couldn’t load this order. Try again, or sign in using the account you placed it with." />
        <Link className="account-text-link" href="/account/login?next=/account/orders">
          Sign in to your account
        </Link>
      </main>
    );
  const order = result.order;
  return (
    <OrderDetail
      order={order}
      back={back}
      fromAccount={fromAccount}
      reviews={
        order.status === "delivered" ? (
          <Suspense
            fallback={
              <section className="order-reviews-panel" id="order-reviews" role="status">
                Loading your review options…
              </section>
            }
          >
            <OrderReviewSection orderId={order.id} />
          </Suspense>
        ) : (
          <section className="order-reviews-panel">
            <div className="order-section-title">
              <span className="order-section-icon">
                <MessageSquareText aria-hidden="true" size={21} />
              </span>
              <div>
                <h2>Reviews after delivery</h2>
                <p>
                  {order.status === "cancelled"
                    ? "Cancelled orders are not eligible for reviews."
                    : "You can review eligible items once this order is marked delivered."}
                </p>
              </div>
            </div>
          </section>
        )
      }
    />
  );
}
