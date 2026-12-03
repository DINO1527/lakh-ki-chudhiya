const STATUSES = {
  pending_confirmation: {
    label: "Awaiting confirmation",
    description:
      "Your order is saved. The store will confirm availability and delivery before preparing it.",
    step: 0,
  },
  confirmed: {
    label: "Order confirmed",
    description:
      "The store has confirmed your order. Your pieces are ready to move into preparation.",
    step: 1,
  },
  processing: {
    label: "Being prepared",
    description: "Your order is being prepared with care.",
    step: 2,
  },
  packed: {
    label: "Packed for you",
    description: "Your order is packed and waiting to be dispatched.",
    step: 3,
  },
  dispatched: {
    label: "On the way",
    description: "Your order has been dispatched. Contact the store if you need delivery help.",
    step: 4,
  },
  delivered: {
    label: "Delivered",
    description: "Your order has been delivered. You can review eligible purchased items below.",
    step: 5,
  },
  delivery_failed: {
    label: "Delivery needs attention",
    description: "Delivery was not completed. Contact the store to arrange the next step.",
    step: -1,
  },
  cancelled: {
    label: "Order cancelled",
    description: "This order is cancelled. Its payment status is shown separately.",
    step: -1,
  },
} as const;
export function orderPresentation(status: string): {
  label: string;
  description: string;
  step: number;
} {
  return Object.hasOwn(STATUSES, status)
    ? STATUSES[status as keyof typeof STATUSES]
    : {
        label: "Status unavailable",
        description: "Contact the store for the latest order update.",
        step: -1,
      };
}
export function orderDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en-LK", { dateStyle: "medium", timeZone: "Asia/Colombo" }).format(
        date,
      );
}
export function orderContactHref(number: string | null, reference: string): string | null {
  return number && /^[1-9]\d{7,14}$/.test(number)
    ? `https://wa.me/${number}?text=${encodeURIComponent("Hello, I need help with order " + reference + ".")}`
    : null;
}
