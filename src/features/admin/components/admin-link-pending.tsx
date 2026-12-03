"use client";
import { useLinkStatus } from "next/link";
export function AdminLinkPending() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span role="status" className="admin-link-pending">
      <span className="admin-button__spinner" aria-hidden="true" />
      <span className="admin-sr-only">Opening page…</span>
    </span>
  ) : null;
}
