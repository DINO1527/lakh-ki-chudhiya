"use client";
import { useActionState, useState } from "react";
import { saveDistrict } from "../server/actions";
import type { District } from "../domain/types";
export function DistrictEditor({ district: d }: { district: District }) {
  const [values, setValues] = useState({
    delivery_fee: d.delivery_fee_minor === null ? "" : (d.delivery_fee_minor / 100).toFixed(2),
    cod_fee: (d.cod_fee_minor / 100).toFixed(2),
    included_weight: String(d.included_weight_grams ?? ""),
    cod_enabled: d.cod_enabled,
    is_active: d.is_active,
  });
  const [state, action, pending] = useActionState(saveDistrict, { message: "", ok: false });
  return (
    <details className="admin-section">
      <summary>
        {d.name} · {d.is_active ? "Enabled" : "Not available"}
      </summary>
      <form action={action} className="admin-form">
        <input type="hidden" name="code" value={d.code} />
        <input type="hidden" name="updated_at" value={d.updated_at} />
        <fieldset disabled={pending}>
          {state.message && <p role={state.ok ? "status" : "alert"}>{state.message}</p>}
          <label>
            Delivery fee (LKR)
            <input
              required
              name="delivery_fee"
              type="number"
              min="0"
              step="0.01"
              value={values.delivery_fee}
              onChange={(e) => setValues((v) => ({ ...v, delivery_fee: e.target.value }))}
            />
          </label>
          <label>
            Additional COD service fee (LKR)
            <input
              required
              name="cod_fee"
              type="number"
              min="0"
              step="0.01"
              value={values.cod_fee}
              onChange={(e) => setValues((v) => ({ ...v, cod_fee: e.target.value }))}
            />
            <small>Charged once per COD order. Use zero if included in delivery.</small>
          </label>
          <label>
            Weight included in the delivery fee (grams)
            <input
              required
              name="included_weight"
              type="number"
              min="1"
              max="10000000"
              step="1"
              value={values.included_weight}
              onChange={(e) => setValues((v) => ({ ...v, included_weight: e.target.value }))}
            />
          </label>
          <label>
            <input
              name="cod_enabled"
              type="checkbox"
              checked={values.cod_enabled}
              onChange={(e) => setValues((v) => ({ ...v, cod_enabled: e.target.checked }))}
            />
            Allow COD in this district
          </label>
          <label>
            <input
              name="is_active"
              type="checkbox"
              checked={values.is_active}
              onChange={(e) => setValues((v) => ({ ...v, is_active: e.target.checked }))}
            />
            Enable delivery to this district
          </label>
          <button className="button" type="submit">
            {pending ? "Saving…" : "Save district"}
          </button>
        </fieldset>
      </form>
    </details>
  );
}
