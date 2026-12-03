"use client";
import { AdminOrderReturnFields } from "@/features/admin/components/admin-order-return-fields";
import { useState } from "react";

import { orderActions, orderActionHint, orderActionLabels } from "../domain/order-workflow";
import { transitionOrderStatus } from "../server/order-actions";
import { AdminDialog } from "./admin-dialog";
import { AdminSubmitButton } from "./admin-submit-button";
import { FeedbackAnimation } from "@/components/ui/feedback-animation";

export function AdminOrderWorkflow({
  id,
  reference,
  status,
  canCancel,
}: Readonly<{ id: string; reference: string; status: string; canCancel: boolean }>) {
  const actions = orderActions(status, canCancel);
  const [selected, setSelected] = useState(actions[0] ?? "");
  if (!actions.length) return null;
  return (
    <AdminDialog
      title={reference}
      triggerLabel={orderActionLabels[actions[0]] ?? "Update"}
      triggerClassName="admin-button admin-button--primary"
      eyebrow="Order action"
    >
      <form action={transitionOrderStatus} className="admin-form">
        <input type="hidden" name="order_id" value={id} />
        <AdminOrderReturnFields />
        <input type="hidden" name="expected_status" value={status} />
        <label className="admin-field">
          <span>Action</span>
          <select
            name="next_status"
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
          >
            {actions.map((action) => (
              <option key={action} value={action}>
                {orderActionLabels[action]}
              </option>
            ))}
          </select>
        </label>
        <div className="admin-confirm-message">
          <FeedbackAnimation
            kind={selected === "dispatched" || selected === "delivered" ? "delivery" : "confirm"}
          />
          <p>{orderActionHint(selected)}</p>
        </div>
        <label className="admin-field">
          <span>Note</span>
          <input
            name="reason"
            required
            maxLength={500}
            data-require-trimmed="true"
            placeholder="Stock checked, parcel handed to courier…"
          />
        </label>
        <AdminSubmitButton
          icon={selected === "cancelled" ? "delete" : "confirm"}
          className={`admin-button admin-button--${selected === "cancelled" ? "danger" : "primary"}`}
          pendingLabel="Updating…"
        >
          {orderActionLabels[selected]}
        </AdminSubmitButton>
      </form>
    </AdminDialog>
  );
}
