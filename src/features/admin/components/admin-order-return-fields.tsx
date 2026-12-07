"use client";
import { useSearchParams } from "next/navigation";
export function AdminOrderReturnFields() {
  const query = useSearchParams();
  return (
    <>
      <input name="return_q" type="hidden" value={query.get("q") ?? ""} />
      <input name="return_page" type="hidden" value={query.get("page") ?? "1"} />
      <input name="return_status" type="hidden" value={query.get("status") ?? ""} />
    </>
  );
}
