"use client";
import { AdminOrderReturnFields } from "@/features/admin/components/admin-order-return-fields";
import { useState } from "react";

import {
  orderActions,
  orderActionHint,
  orderActionLabels,
  selectOrderAction,
} from "../domain/order-workflow";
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
  const progression = actions.filter((action) => action !== "cancelled");
  const selectedIndex = progression.indexOf(selected);
  return (
    <AdminDialog
      title={reference}
      triggerLabel="Update status"
      triggerClassName="admin-button admin-button--primary"
      eyebrow="Order action"
      closeOnSubmit
    >
      <form action={transitionOrderStatus} className="admin-form">
        <input type="hidden" name="order_id" value={id} />
        <AdminOrderReturnFields />
        <input type="hidden" name="expected_status" value={status} />
        <input name="next_status" type="hidden" value={selected} />
        <fieldset className="admin-order-workflow__options">
          <legend>Order steps</legend>
          <p>Choose how far to move the order. Earlier steps are included automatically.</p>
          {progression.map((action, index) => (
            <label className="admin-order-workflow__option" key={action}>
              <input
                checked={selectedIndex >= index && selected !== "cancelled"}
                onChange={(event) =>
                  setSelected(
                    selectOrderAction(
                      status,
                      selected,
                      action,
                      event.currentTarget.checked,
                      canCancel,
                    ),
                  )
                }
                type="checkbox"
              />
              <span>{orderActionLabels[action]}</span>
            </label>
          ))}
          {actions.includes("cancelled") ? (
            <label className="admin-order-workflow__option admin-order-workflow__option--cancel">
              <input
                checked={selected === "cancelled"}
                onChange={(event) =>
                  setSelected(
                    selectOrderAction(
                      status,
                      selected,
                      "cancelled",
                      event.currentTarget.checked,
                      canCancel,
                    ),
                  )
                }
                type="checkbox"
              />
              <span>{orderActionLabels.cancelled}</span>
            </label>
          ) : null}
        </fieldset>
        <div className="admin-confirm-message">
          <FeedbackAnimation
            kind={selected === "dispatched" || selected === "delivered" ? "delivery" : "confirm"}
          />
          <p>{orderActionHint(selected, status)}</p>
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
          disabled={!selected}
          pendingLabel="Updating…"
        >
          {orderActionLabels[selected]}
        </AdminSubmitButton>
      </form>
    </AdminDialog>
  );
}
