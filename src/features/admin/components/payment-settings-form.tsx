"use client";
import { useActionState } from "react";
import { savePaymentSettings } from "../server/payment-settings-actions";
import type { PaymentSettingsState } from "@/features/payments/domain/payment";

export function PaymentSettingsForm({
  settings,
  cardReady,
}: Readonly<{
  settings: {
    cod_enabled: boolean;
    card_enabled: boolean;
    cod_max_total_minor: number | null;
    whatsapp_number: string | null;
    updated_at: string;
  };
  cardReady: boolean;
}>) {
  const [state, action, pending] = useActionState(savePaymentSettings, {
    status: "idle",
    message: "",
  } as PaymentSettingsState);
  return (
    <form action={action} className="admin-form">
      <input type="hidden" name="updated_at" value={settings.updated_at} />
      <fieldset disabled={pending} className="admin-form">
        <legend>Available payment methods</legend>
        <label className="admin-checkbox">
          <input name="cod_enabled" type="checkbox" defaultChecked={settings.cod_enabled} />
          <span>
            Cash on delivery
            <small>
              Requires COD eligibility for every product in the order. WhatsApp is optional.
            </small>
          </span>
        </label>
        <label className="admin-field">
          <span>Maximum COD order total (LKR, optional)</span>
          <input
            name="cod_max_total"
            inputMode="decimal"
            maxLength={14}
            defaultValue={
              settings.cod_max_total_minor === null
                ? ""
                : (settings.cod_max_total_minor / 100).toFixed(2)
            }
          />
          <small>Includes delivery and discounts. Leave blank for no store limit.</small>
        </label>
        <label className="admin-checkbox">
          <input
            name="card_enabled"
            type="checkbox"
            disabled={!cardReady}
            defaultChecked={settings.card_enabled && cardReady}
          />
          <span>
            Card payment through PayHere
            <small>
              {cardReady
                ? "Deployment verification gate is configured. Enable only in the approved environment."
                : "Unavailable: secure credentials and sandbox verification are required."}
            </small>
          </span>
        </label>
        <p>
          Card payment opens after staff confirm the order and reserve stock. Card details are
          entered on PayHere. The store accepts payment only after a verified server notification.
        </p>
        <label className="admin-field">
          <span>WhatsApp support number (optional)</span>
          <input
            name="whatsapp_number"
            type="tel"
            autoComplete="off"
            maxLength={32}
            defaultValue={settings.whatsapp_number ?? ""}
          />
          <small>
            Country code and number. This is support contact, not a checkout payment method.
          </small>
        </label>
        <button className="admin-button admin-button--primary" type="submit">
          {pending ? "Saving settings…" : "Save checkout settings"}
        </button>
      </fieldset>
      {state.message && <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}
      <p>
        Turning off both methods pauses new checkout. Pending card notifications still reconcile
        existing payments.
      </p>
    </form>
  );
}
