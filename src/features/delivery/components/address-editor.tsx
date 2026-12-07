"use client";
import { useActionState, useState } from "react";
import { MapPin, Plus, Pencil, Trash2 } from "lucide-react";
import { saveAddress, deleteAddress, type DeliveryState } from "../server/actions";
import type { District, SavedAddress } from "../domain/types";
import { DeliveryDialog } from "./delivery-dialog";
import "./delivery-ui.css";

export function AddressBook({
  addresses,
  districts,
}: {
  addresses: SavedAddress[];
  districts: District[];
}) {
  const [editing, setEditing] = useState<SavedAddress | "new" | null>(null);
  const [removing, setRemoving] = useState<SavedAddress | null>(null);
  const [message, setMessage] = useState("");
  return (
    <section className="address-book">
      <header className="delivery-section-heading">
        <div>
          <h2>Saved addresses</h2>
          <p>{addresses.length} of 10 addresses</p>
        </div>
        <button
          className="button button--secondary"
          type="button"
          disabled={addresses.length >= 10}
          onClick={() => {
            setMessage("");
            setEditing("new");
          }}
        >
          <Plus size={17} aria-hidden="true" /> Add address
        </button>
      </header>
      {message && (
        <p className="delivery-feedback" role="status">
          {message}
        </p>
      )}
      <div className="address-book__grid">
        {addresses.map((a) => (
          <article className="address-card" key={a.id}>
            <div className="address-card__heading">
              <MapPin size={19} aria-hidden="true" />
              <h3>{a.label}</h3>
              {a.is_default && <span className="delivery-badge">Default</span>}
            </div>
            <strong>{a.recipient_name}</strong>
            <p>
              {a.address}
              <br />
              {a.city}
              {a.postal_code ? ", " + a.postal_code : ""}
              <br />
              {districts.find((d) => d.code === a.district_code)?.name ?? "District needed"}
            </p>
            <p>{a.phone}</p>
            {!a.district_code && (
              <p className="delivery-feedback">Complete this address to calculate delivery.</p>
            )}
            <footer>
              <button type="button" className="delivery-text-button" onClick={() => setEditing(a)}>
                <Pencil size={15} aria-hidden="true" />
                Edit
              </button>
              <button type="button" className="delivery-text-button" onClick={() => setRemoving(a)}>
                <Trash2 size={15} aria-hidden="true" />
                Remove
              </button>
            </footer>
          </article>
        ))}
      </div>
      {!addresses.length && (
        <div className="delivery-empty">
          <MapPin size={26} aria-hidden="true" />
          <h3>Your addresses, ready for checkout</h3>
          <p>Add your first delivery address.</p>
        </div>
      )}
      {editing && (
        <AddressEditor
          key={editing === "new" ? "new" : editing.id}
          address={editing === "new" ? undefined : editing}
          districts={districts}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setMessage("Address saved.");
          }}
        />
      )}
      {removing && (
        <RemoveAddress
          address={removing}
          onClose={() => setRemoving(null)}
          onRemoved={() => {
            setRemoving(null);
            setMessage("Address removed.");
          }}
        />
      )}
    </section>
  );
}
function RemoveAddress({
  address,
  onClose,
  onRemoved,
}: {
  address: SavedAddress;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const [state, action, pending] = useActionState(
    async (previous: DeliveryState, data: FormData) => {
      try {
        const result = await deleteAddress(previous, data);
        if (result.ok) onRemoved();
        return result;
      } catch {
        return { ok: false, message: "Could not remove address. Try again." };
      }
    },
    { message: "", ok: false },
  );
  return (
    <DeliveryDialog title="Remove address?" onClose={onClose} busy={pending}>
      <p>Remove {address.label} from your saved addresses?</p>
      <form action={action}>
        <input type="hidden" name="id" value={address.id} />
        {state.message && <p role="alert">{state.message}</p>}
        <div className="delivery-form-actions">
          <button
            type="button"
            className="button button--secondary"
            disabled={pending}
            onClick={onClose}
          >
            Keep address
          </button>
          <button className="button button--primary" disabled={pending}>
            {pending ? "Removing…" : "Remove address"}
          </button>
        </div>
      </form>
    </DeliveryDialog>
  );
}
function AddressEditor({
  address,
  districts,
  onClose,
  onSaved,
}: {
  address?: SavedAddress;
  districts: District[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [fields, setFields] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      ["label", "recipient_name", "phone", "address", "city", "district_code", "postal_code"].map(
        (key) => [key, String(address?.[key as keyof SavedAddress] ?? "")],
      ),
    ),
  );
  const [isDefault, setDefault] = useState(address?.is_default ?? false);
  const [state, action, pending] = useActionState(
    async (previous: DeliveryState, data: FormData) => {
      try {
        const result = await saveAddress(previous, data);
        if (result.ok) onSaved();
        return result;
      } catch {
        return { ok: false, message: "Address could not be saved. Try again." };
      }
    },
    { message: "", ok: false },
  );
  return (
    <DeliveryDialog
      title={address ? "Edit address" : "Add address"}
      onClose={onClose}
      busy={pending}
    >
      <form action={action}>
        <input type="hidden" name="id" value={address?.id ?? ""} />
        <fieldset className="delivery-form-grid" disabled={pending}>
          {state.message && (
            <p className="delivery-feedback delivery-span" role="alert">
              {state.message}
            </p>
          )}
          {(
            [
              ["label", "Address label", 60, "off"],
              ["recipient_name", "Recipient name", 120, "name"],
              ["phone", "Phone number", 40, "tel"],
              ["address", "Street address", 300, "street-address"],
              ["city", "City or town", 100, "address-level2"],
              ["postal_code", "Postal code (optional)", 24, "postal-code"],
            ] as const
          ).map(([name, label, max, auto]) => (
            <label
              className={"delivery-field " + (name === "address" ? "delivery-span" : "")}
              key={name}
            >
              {label}
              <input
                name={name}
                type={name === "phone" ? "tel" : "text"}
                autoComplete={auto}
                maxLength={max}
                required={name !== "postal_code"}
                value={fields[name]}
                onChange={(e) => setFields((v) => ({ ...v, [name]: e.target.value }))}
              />
            </label>
          ))}
          <label className="delivery-field delivery-span">
            District
            <select
              name="district_code"
              required
              value={fields.district_code}
              onChange={(e) => setFields((v) => ({ ...v, district_code: e.target.value }))}
            >
              <option value="">Choose district</option>
              {districts.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="delivery-check delivery-span">
            <input
              name="is_default"
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setDefault(e.target.checked)}
            />
            Use as default address
          </label>
          <div className="delivery-form-actions delivery-span">
            <button className="button button--secondary" type="button" onClick={onClose}>
              Cancel
            </button>
            <button className="button button--primary" type="submit">
              {pending ? "Saving…" : "Save address"}
            </button>
          </div>
        </fieldset>
      </form>
    </DeliveryDialog>
  );
}
