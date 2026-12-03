"use client";

import { useActionState, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { adjustInventory } from "../server/inventory-actions";
import { AdminSubmitButton } from "./admin-submit-button";
import { FeedbackAnimation } from "@/components/ui/feedback-animation";

type StockProps = Readonly<{
  idempotencyKey: string;
  variantId: string;
  sku: string;
  onHand: number;
  reserved: number;
}>;
export function AdminStockAdjustment(props: StockProps) {
  const [requestKey, setRequestKey] = useState(props.idempotencyKey);
  return (
    <StockAdjustmentForm
      key={requestKey}
      {...props}
      requestKey={requestKey}
      onNew={() => setRequestKey(crypto.randomUUID())}
    />
  );
}
function StockAdjustmentForm({
  variantId,
  sku,
  onHand,
  reserved,
  onNew,
  requestKey,
}: StockProps & { requestKey: string; onNew: () => void }) {
  const [direction, setDirection] = useState<"add" | "remove">("add");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [state, action, pending] = useActionState(adjustInventory, {
    status: "idle" as const,
    message: "",
  });
  const amount = Number(quantity);
  const valid = /^[0-9]+$/.test(quantity) && Number.isSafeInteger(amount) && amount > 0;
  const nextOnHand = onHand + (direction === "add" ? amount : -amount);
  const blocked =
    !requestKey ||
    !valid ||
    state.status === "success" ||
    nextOnHand < reserved ||
    nextOnHand > 2_147_483_647;
  return (
    <form action={action} className="admin-form" aria-label={`Adjust ${sku}`}>
      <input name="idempotency_key" type="hidden" value={requestKey} />
      <input name="variant_id" type="hidden" value={variantId} />
      <input name="direction" type="hidden" value={direction} />
      {state.status !== "success" ? (
        <fieldset disabled={pending} className="admin-stock-fields">
          <legend className="admin-sr-only">Stock adjustment</legend>
          <div className="admin-stock-modes" role="group" aria-label="Adjustment direction">
            <button
              type="button"
              className="admin-button admin-button--secondary"
              aria-pressed={direction === "add"}
              onClick={() => setDirection("add")}
            >
              <Plus size={18} aria-hidden="true" />
              Add
            </button>
            <button
              type="button"
              className="admin-button admin-button--secondary"
              aria-pressed={direction === "remove"}
              onClick={() => setDirection("remove")}
            >
              <Minus size={18} aria-hidden="true" />
              Remove
            </button>
          </div>
          <label className="admin-field">
            <span>Sets</span>
            <div className="admin-stock-stepper">
              <button
                type="button"
                aria-label="Decrease adjustment by one set"
                disabled={!valid || amount <= 1}
                onClick={() => setQuantity(String(amount - 1))}
              >
                <Minus size={18} aria-hidden="true" />
              </button>
              <input
                name="quantity"
                type="number"
                inputMode="numeric"
                min="1"
                max={
                  direction === "remove" ? Math.max(0, onHand - reserved) : 2_147_483_647 - onHand
                }
                step="1"
                required
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
              <button
                type="button"
                aria-label="Increase adjustment by one set"
                disabled={
                  !valid ||
                  amount >= (direction === "remove" ? onHand - reserved : 2_147_483_647 - onHand)
                }
                onClick={() => setQuantity(String(amount + 1))}
              >
                <Plus size={18} aria-hidden="true" />
              </button>
            </div>
          </label>
          <p className="admin-stock-preview" role="status">
            {valid ? (
              <>
                On hand: {onHand} → <strong>{nextOnHand}</strong> · Available:{" "}
                {nextOnHand - reserved}
              </>
            ) : (
              "Enter whole sets."
            )}
          </p>
          {valid && nextOnHand < reserved ? (
            <p role="alert">Only {onHand - reserved} unreserved sets can be removed.</p>
          ) : null}
          <label className="admin-field">
            <span>Reason</span>
            <input
              name="reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Delivery received, damage, stock count…"
              maxLength={500}
              required
              data-require-trimmed="true"
            />
          </label>
        </fieldset>
      ) : null}
      {state.message ? (
        <p
          className={`admin-stock-feedback admin-alert--${state.status}`}
          role={state.status === "error" ? "alert" : "status"}
        >
          <FeedbackAnimation kind={state.status === "success" ? "save" : "error"} />
          {state.message}
        </p>
      ) : null}
      {state.status === "success" ? (
        <button className="admin-button admin-button--quiet" type="button" onClick={onNew}>
          New adjustment
        </button>
      ) : null}
      <AdminSubmitButton disabled={blocked} icon={direction === "add" ? "add" : "move"}>
        {direction === "add" ? "Add stock" : "Remove stock"}
      </AdminSubmitButton>
    </form>
  );
}
