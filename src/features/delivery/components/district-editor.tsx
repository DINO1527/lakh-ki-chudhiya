"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Search, Pencil, Truck, Wallet, Package } from "lucide-react";
import { saveDistrict, type DeliveryState } from "../server/actions";
import type { District } from "../domain/types";
import { formatLkrPrice } from "@/features/products/domain/product-variant";
import { DeliveryDialog } from "./delivery-dialog";
import "./delivery-ui.css";
export function DistrictWorkspace({
  districts,
  canEdit,
  missingWeights,
}: {
  districts: District[];
  canEdit: boolean;
  missingWeights: number | null;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<District | null>(null);
  const [message, setMessage] = useState("");
  const enabled = districts.filter((d) => d.is_active).length;
  const visible = districts.filter(
    (d) =>
      d.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (filter === "all" || (filter === "enabled" ? d.is_active : !d.is_active)),
  );
  return (
    <div className="delivery-admin">
      <div className="delivery-metrics">
        <article>
          <Truck size={22} aria-hidden="true" />
          <strong>
            {enabled}
            <small> / {districts.length}</small>
          </strong>
          <span>Districts enabled</span>
        </article>
        <article>
          <Wallet size={22} aria-hidden="true" />
          <strong>{districts.filter((d) => d.is_active && d.cod_enabled).length}</strong>
          <span>COD available</span>
        </article>
        <article>
          <Package size={22} aria-hidden="true" />
          <strong>{missingWeights ?? "—"}</strong>
          <span>Products missing weight</span>
        </article>
      </div>
      {missingWeights === null ? (
        <p className="delivery-feedback" role="alert">
          Product weights could not be checked.
        </p>
      ) : missingWeights > 0 ? (
        <p className="delivery-feedback">
          <Link href="/admin/products">Add weights to {missingWeights} published products</Link> to
          enable delivery quotes.
        </p>
      ) : null}
      {message && (
        <p className="delivery-feedback" role="status">
          {message}
        </p>
      )}
      <section className="delivery-rate-panel">
        <div className="delivery-section-heading">
          <div>
            <h2>District rates</h2>
            <p>One delivery fee per order.</p>
          </div>
          <span className="delivery-badge">{visible.length} districts</span>
        </div>
        <div className="delivery-filters">
          <label className="delivery-search">
            <Search size={18} aria-hidden="true" />
            <input
              aria-label="Search districts"
              placeholder="Search districts"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            aria-label="Filter by delivery availability"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All districts</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>
        <div className="delivery-rate-list">
          {visible.map((d) => (
            <article className="delivery-rate-row" key={d.code}>
              <div>
                <h3>{d.name}</h3>
                <span className={"delivery-badge " + (!d.is_active ? "delivery-badge--muted" : "")}>
                  {d.is_active ? "Enabled" : "Disabled"}
                </span>
              </div>
              <dl>
                <div>
                  <dt>Delivery</dt>
                  <dd>
                    {d.delivery_fee_minor === null
                      ? "Not set"
                      : formatLkrPrice(d.delivery_fee_minor)}
                  </dd>
                </div>
                <div>
                  <dt>COD fee</dt>
                  <dd>{d.cod_enabled ? formatLkrPrice(d.cod_fee_minor) : "Unavailable"}</dd>
                </div>
                <div>
                  <dt>Included weight</dt>
                  <dd>
                    {d.included_weight_grams === null
                      ? "Not set"
                      : d.included_weight_grams.toLocaleString() + " g"}
                  </dd>
                </div>
              </dl>
              {canEdit && (
                <button
                  className="button button--secondary"
                  type="button"
                  aria-label={"Edit " + d.name + " rates"}
                  onClick={() => {
                    setMessage("");
                    setEditing(d);
                  }}
                >
                  <Pencil size={15} aria-hidden="true" />
                  Edit
                </button>
              )}
            </article>
          ))}
        </div>
        {!visible.length && <p className="delivery-empty">No districts match your search.</p>}
      </section>
      {editing && (
        <DistrictEditor
          key={editing.code + editing.updated_at}
          district={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setMessage(editing.name + " rates saved.");
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
function DistrictEditor({
  district: d,
  onClose,
  onSaved,
}: {
  district: District;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState({
    delivery_fee: d.delivery_fee_minor === null ? "" : (d.delivery_fee_minor / 100).toFixed(2),
    cod_fee: (d.cod_fee_minor / 100).toFixed(2),
    included_weight: String(d.included_weight_grams ?? ""),
    cod_enabled: d.cod_enabled,
    is_active: d.is_active,
  });
  const [state, action, pending] = useActionState(
    async (previous: DeliveryState, data: FormData) => {
      try {
        const result = await saveDistrict(previous, data);
        if (result.ok) onSaved();
        return result;
      } catch {
        return { ok: false, message: "Rates could not be saved. Try again." };
      }
    },
    { message: "", ok: false },
  );
  return (
    <DeliveryDialog title={d.name + " delivery"} busy={pending} onClose={onClose}>
      <form action={action}>
        <input type="hidden" name="code" value={d.code} />
        <input type="hidden" name="updated_at" value={d.updated_at} />
        <fieldset disabled={pending} className="delivery-form-grid">
          {state.message && (
            <p className="delivery-feedback delivery-span" role="alert">
              {state.message}
            </p>
          )}
          {(
            [
              ["delivery_fee", "Delivery fee (LKR)", "0", "0.01"],
              ["cod_fee", "COD service fee (LKR)", "0", "0.01"],
              ["included_weight", "Included weight (grams)", "1", "1"],
            ] as const
          ).map(([name, label, min, step]) => (
            <label
              className={"delivery-field " + (name === "included_weight" ? "delivery-span" : "")}
              key={name}
            >
              {label}
              <input
                name={name}
                required
                type="number"
                inputMode={name === "included_weight" ? "numeric" : "decimal"}
                min={min}
                max={name === "included_weight" ? 10000000 : undefined}
                step={step}
                value={values[name]}
                onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
              />
              {name === "cod_fee" && <small>Use 0 when included in delivery.</small>}
            </label>
          ))}
          <label className="delivery-check delivery-span">
            <input
              type="checkbox"
              name="is_active"
              checked={values.is_active}
              onChange={(e) => setValues((v) => ({ ...v, is_active: e.target.checked }))}
            />
            Enable delivery
          </label>
          <label className="delivery-check delivery-span">
            <input
              type="checkbox"
              name="cod_enabled"
              checked={values.cod_enabled}
              onChange={(e) => setValues((v) => ({ ...v, cod_enabled: e.target.checked }))}
            />
            Allow cash on delivery
          </label>
          <div className="delivery-form-actions delivery-span">
            <button type="button" className="button button--secondary" onClick={onClose}>
              Cancel
            </button>
            <button className="button button--primary" type="submit">
              {pending ? "Saving…" : "Save rates"}
            </button>
          </div>
        </fieldset>
      </form>
    </DeliveryDialog>
  );
}
