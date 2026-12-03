"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  MapPin,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import {
  EMPTY_ACCOUNT_STATE,
  validateAccountDetails,
  type AccountDetails,
  type AccountFieldErrors,
  type AccountFormState,
} from "../domain/account";
import { saveAccountDetails, changeAccountPassword } from "../server/account-actions";
import { validNewPassword } from "../domain/auth-validation";
import { PasswordField } from "./auth-form";

function FormFeedback({ state }: Readonly<{ state: AccountFormState }>) {
  if (!state.message) return null;
  const Icon = state.status === "saved" ? CheckCircle2 : CircleAlert;
  return (
    <div
      className={`account-notice ${state.status === "error" ? "account-notice--error" : "account-notice--success"}`}
      role={state.status === "error" ? "alert" : "status"}
    >
      <Icon aria-hidden="true" size={20} />
      <p>{state.message}</p>
    </div>
  );
}
function FormActions({ pending, label }: Readonly<{ pending: boolean; label: string }>) {
  return (
    <div className="account-form-actions">
      <button className="auth-submit" disabled={pending} type="submit">
        {pending ? (
          <LoaderCircle aria-hidden="true" size={18} />
        ) : (
          <Save aria-hidden="true" size={18} />
        )}
        {pending ? "Saving…" : label}
      </button>
      {pending ? (
        <span aria-disabled="true" className="account-cancel">
          Cancel
        </span>
      ) : (
        <Link className="account-cancel" href="/account">
          Cancel
        </Link>
      )}
    </div>
  );
}

export function AccountProfileForm({
  initial,
  email,
}: Readonly<{ initial: AccountDetails; email: string }>) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<AccountFieldErrors>({});
  const [feedbackVisible, setFeedbackVisible] = useState(false);
  const [state, action, pending] = useActionState(
    async (previous: AccountFormState, data: FormData) => {
      const result = await saveAccountDetails(previous, data);
      setErrors(result.errors ?? {});
      setFeedbackVisible(true);
      return result;
    },
    EMPTY_ACCOUNT_STATE,
  );
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.errors)
      form.current
        ?.querySelector<HTMLInputElement>(`[name="${Object.keys(state.errors)[0]}"]`)
        ?.focus();
  }, [state]);
  function validate(event: FormEvent<HTMLFormElement>) {
    const nextErrors = validateAccountDetails(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      event.preventDefault();
      form.current
        ?.querySelector<HTMLInputElement>(`[name="${Object.keys(nextErrors)[0]}"]`)
        ?.focus();
    }
  }
  const shownErrors = errors;
  function field(
    name: keyof AccountDetails,
    label: string,
    autoComplete: string,
    maxLength: number,
    type = "text",
  ) {
    const common = {
      id: `profile-${name}`,
      name,
      value: values[name],
      autoComplete,
      maxLength,
      "aria-invalid": Boolean(shownErrors[name]),
      "aria-describedby": shownErrors[name] ? `error-${name}` : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setValues((current) => ({ ...current, [name]: event.target.value }));
        setErrors((current) => {
          const next = { ...current };
          delete next[name];
          return next;
        });
        setFeedbackVisible(false);
      },
    };
    return (
      <div className="account-field">
        <label htmlFor={`profile-${name}`}>
          {label}
          {name !== "full_name" && <span>Optional</span>}
        </label>
        {name === "delivery_address" ? (
          <textarea {...common} rows={3} />
        ) : (
          <input {...common} required={name === "full_name"} type={type} />
        )}
        {shownErrors[name] && (
          <p className="account-field-error" id={`error-${name}`}>
            {shownErrors[name]}
          </p>
        )}
      </div>
    );
  }
  return (
    <form action={action} className="account-editor" ref={form} onSubmit={validate}>
      {feedbackVisible && <FormFeedback state={state} />}
      <fieldset disabled={pending} className="account-panel">
        <legend>
          <UserRound aria-hidden="true" size={20} />
          Personal details
        </legend>
        <p className="account-panel-intro">How we can reach you about your orders.</p>
        {field("full_name", "Full name", "name", 120)}
        <div className="account-field">
          <label htmlFor="profile-email">
            Email address<span>Sign-in email</span>
          </label>
          <input id="profile-email" readOnly type="email" value={email} />
          <p className="account-hint">
            Your sign-in email is shown here for reference. Contact the store if you need help with
            access.
          </p>
        </div>
        {field("phone", "Phone number", "tel", 40, "tel")}
      </fieldset>
      <fieldset disabled={pending} className="account-panel">
        <legend>
          <MapPin aria-hidden="true" size={20} />
          Delivery address
        </legend>
        <p className="account-panel-intro">
          Save one default address for faster checkout. Add the street and city together, or leave
          both blank.
        </p>
        {field("delivery_address", "Street address", "street-address", 300)}
        <div className="account-field-row">
          {field("delivery_city", "City or town", "address-level2", 100)}
          {field("delivery_postal_code", "Postal code", "postal-code", 24)}
        </div>
      </fieldset>
      <FormActions pending={pending} label="Save changes" />
    </form>
  );
}

export function AccountPasswordForm() {
  const [passwords, setPasswords] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [clientError, setClientError] = useState("");
  const [state, action, pending] = useActionState(
    async (previous: AccountFormState, form: FormData) => {
      const result = await changeAccountPassword(previous, form);
      if (result.status === "saved")
        setPasswords({ current_password: "", new_password: "", confirm_password: "" });
      return result;
    },
    EMPTY_ACCOUNT_STATE,
  );
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.errors)
      form.current
        ?.querySelector<HTMLInputElement>(`[name="${Object.keys(state.errors)[0]}"]`)
        ?.focus();
  }, [state]);
  return (
    <form
      action={action}
      className="account-editor"
      ref={form}
      onSubmit={(event) => {
        if (!validNewPassword(passwords.new_password, passwords.confirm_password)) {
          event.preventDefault();
          setClientError("Use 12–128 characters and make sure both new passwords match.");
          form.current?.querySelector<HTMLInputElement>('[name="confirm_password"]')?.focus();
        } else setClientError("");
      }}
    >
      <FormFeedback state={state} />
      {clientError && (
        <p className="account-notice account-notice--error" role="alert">
          {clientError}
        </p>
      )}
      <fieldset disabled={pending} className="account-panel">
        <legend>
          <ShieldCheck aria-hidden="true" size={20} />
          Change password
        </legend>
        <p className="account-panel-intro">
          Confirm your current password, then choose a new one with 12–128 characters.
        </p>
        {(
          [
            ["current_password", "Current password"],
            ["new_password", "New password"],
            ["confirm_password", "Confirm new password"],
          ] as const
        ).map(([name, label]) => (
          <div key={name}>
            <PasswordField
              name={name}
              label={label}
              isNew={name !== "current_password"}
              value={passwords[name]}
              onChange={(value) => setPasswords((current) => ({ ...current, [name]: value }))}
              invalid={
                Boolean(state.errors?.[name]) ||
                (name === "confirm_password" &&
                  Boolean(
                    passwords.confirm_password &&
                      passwords.new_password !== passwords.confirm_password,
                  ))
              }
            />
            {state.errors?.[name] && <p className="account-field-error">{state.errors[name]}</p>}
          </div>
        ))}
        <Link className="account-text-link" href="/account/forgot-password">
          Forgot your current password?
        </Link>
      </fieldset>
      <FormActions pending={pending} label="Update password" />
    </form>
  );
}
