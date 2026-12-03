"use client";
import { AdminOrderReturnFields } from "@/features/admin/components/admin-order-return-fields";
import { useState } from "react";
import { inspectReturn } from "../server/order-actions";
import { AdminSubmitButton } from "./admin-submit-button";

export function AdminReturnInspection({
  orderId,
  itemId,
  quantity,
  idempotencyKey,
}: Readonly<{ orderId: string; itemId: string; quantity: number; idempotencyKey: string }>) {
  const [counts, setCounts] = useState({ sellable: "0", damaged: "0", missing: "0" });
  const [key] = useState(idempotencyKey);
  const total = Number(counts.sellable) + Number(counts.damaged) + Number(counts.missing);
  const valid =
    Object.values(counts).every((value) => /^[0-9]+$/.test(value)) && total === quantity;
  return (
    <form action={inspectReturn} className="admin-form">
      <input name="order_id" type="hidden" value={orderId} />
      <AdminOrderReturnFields />
      <input name="order_item_id" type="hidden" value={itemId} />
      <input name="idempotency_key" type="hidden" value={key} />
      <p>Classify all {quantity} dispatched sets.</p>
      <div className="admin-stock-modes" role="group" aria-label="Fill return quantities">
        <button
          type="button"
          className="admin-button admin-button--secondary"
          onClick={() => setCounts({ sellable: String(quantity), damaged: "0", missing: "0" })}
        >
          All sellable
        </button>
        <button
          type="button"
          className="admin-button admin-button--secondary"
          onClick={() => setCounts({ sellable: "0", damaged: String(quantity), missing: "0" })}
        >
          All damaged
        </button>
      </div>
      {(["sellable", "damaged", "missing"] as const).map((kind) => (
        <label className="admin-field" key={kind}>
          <span>
            {kind === "sellable"
              ? "Sellable · restock"
              : kind === "damaged"
                ? "Damaged"
                : "Missing"}
          </span>
          <input
            name={`${kind}_quantity`}
            inputMode="numeric"
            min="0"
            max={quantity}
            step="1"
            type="number"
            required
            value={counts[kind]}
            onChange={(event) => setCounts({ ...counts, [kind]: event.target.value })}
          />
        </label>
      ))}
      <p role="status">
        {total} / {quantity} classified · {Number(counts.sellable) || 0} sets return to stock
      </p>
      <label className="admin-field">
        <span>Inspection note</span>
        <input name="reason" maxLength={500} required data-require-trimmed="true" />
      </label>
      <AdminSubmitButton disabled={!valid} pendingLabel="Restocking…">
        Save inspection
      </AdminSubmitButton>
    </form>
  );
}
