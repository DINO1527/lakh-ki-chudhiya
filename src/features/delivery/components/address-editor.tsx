"use client";
import { useActionState, useState } from "react";
import { saveAddress, deleteAddress } from "../server/actions";
import type { District, SavedAddress } from "../domain/types";
export function AddressEditor({
  address,
  districts,
}: {
  address?: SavedAddress;
  districts: District[];
}) {
  const [fields, setFields] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      ["label", "recipient_name", "phone", "address", "city", "district_code", "postal_code"].map(
        (key) => [key, String(address?.[key as keyof SavedAddress] ?? "")],
      ),
    ),
  );
  const [isDefault, setIsDefault] = useState(address?.is_default ?? false);
  const [savedId, setSavedId] = useState(address?.id ?? "");
  const [state, action, pending] = useActionState(
    async (previous: import("../server/actions").DeliveryState, data: FormData) => {
      const result = await saveAddress(previous, data);
      if (result.ok && result.addressId) {
        if (address) setSavedId(result.addressId);
        else {
          setSavedId("");
          setFields((current) => Object.fromEntries(Object.keys(current).map((key) => [key, ""])));
          setIsDefault(false);
        }
      }
      return result;
    },
    { message: "", ok: false },
  );
  const [removed, remove, removing] = useActionState(deleteAddress, { message: "", ok: false });
  return (
    <section className="account-panel">
      <h3>{address?.label ?? "Add a new address"}</h3>
      <form action={action} className="account-editor">
        <input type="hidden" name="id" value={savedId} />
        <fieldset disabled={pending || removing}>
          {state.message && <p role={state.ok ? "status" : "alert"}>{state.message}</p>}
          {[
            ["label", "Address label", 60],
            ["recipient_name", "Recipient name", 120],
            ["phone", "Phone", 40],
            ["address", "Street address", 300],
            ["city", "City or town", 100],
            ["postal_code", "Postal code (optional)", 24],
          ].map(([name, label, max]) => (
            <label key={name}>
              {label}
              <input
                name={String(name)}
                maxLength={Number(max)}
                required={name !== "postal_code"}
                value={fields[String(name)]}
                onChange={(event) =>
                  setFields((current) => ({ ...current, [String(name)]: event.target.value }))
                }
              />
            </label>
          ))}
          <label>
            District
            <select
              name="district_code"
              required
              value={fields.district_code}
              onChange={(event) =>
                setFields((current) => ({ ...current, district_code: event.target.value }))
              }
            >
              <option value="">Choose district</option>
              {districts.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              name="is_default"
              type="checkbox"
              checked={isDefault}
              onChange={(event) => setIsDefault(event.target.checked)}
            />
            Use as default address
          </label>
          <button type="submit" className="button">
            {pending ? "Saving…" : "Save address"}
          </button>
        </fieldset>
      </form>
      {address && (
        <form action={remove}>
          <input name="id" type="hidden" value={address.id} />
          <button className="button button--secondary" disabled={pending || removing}>
            Remove address
          </button>
          {removed.message && <p role="status">{removed.message}</p>}
        </form>
      )}
    </section>
  );
}
