"use client";

import { useState, type FormEvent } from "react";
import { useFormStatus } from "react-dom";
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Mail,
  UserRound,
} from "lucide-react";
import {
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
  validAuthEmail,
  validNewPassword,
} from "../domain/auth-validation";

type Mode = "login" | "register" | "forgot" | "reset" | "resend";
type Props = { action: (data: FormData) => Promise<never>; mode: Mode; next?: string };

export function AuthForm({ action, mode, next }: Readonly<Props>) {
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const isNew = mode === "register" || mode === "reset";
  const hasPassword = isNew || mode === "login";

  function validate(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const values = new FormData(form);
    let message = "";
    if (mode !== "reset" && !validAuthEmail(values.get("email")))
      message = "Enter a valid email address.";
    else if (mode === "register" && !String(values.get("full_name") ?? "").trim())
      message = "Enter your name.";
    else if (isNew && !validNewPassword(password, confirmation))
      message = `Use ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters and make sure both passwords match.`;
    if (message) {
      event.preventDefault();
      setError(message);
      const name =
        mode !== "reset" && !validAuthEmail(values.get("email"))
          ? "email"
          : mode === "register" && !String(values.get("full_name") ?? "").trim()
            ? "full_name"
            : "confirm_password";
      form.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.focus();
    } else setError("");
  }

  const labels = {
    login: "Sign in",
    register: "Create account",
    forgot: "Send reset link",
    reset: "Save new password",
    resend: "Resend verification email",
  };
  return (
    <form action={action} className="auth-form" onSubmit={validate}>
      {next && <input name="next" type="hidden" value={next} />}
      {mode === "register" && (
        <label className="auth-field">
          <span>Full name</span>
          <span className="auth-input">
            <UserRound aria-hidden="true" size={18} />
            <input
              autoComplete="name"
              maxLength={120}
              name="full_name"
              required
              placeholder="Your name"
            />
          </span>
        </label>
      )}
      {mode !== "reset" && (
        <label className="auth-field">
          <span>Email address</span>
          <span className="auth-input">
            <Mail aria-hidden="true" size={18} />
            <input
              autoComplete="email"
              maxLength={254}
              name="email"
              required
              type="email"
              placeholder="you@example.com"
            />
          </span>
        </label>
      )}
      {hasPassword && (
        <PasswordField
          name={mode === "reset" ? "new_password" : "password"}
          label={isNew ? "Choose a password" : "Password"}
          isNew={isNew}
          value={password}
          onChange={setPassword}
        />
      )}
      {isNew && (
        <>
          <p className="auth-hint">
            Use {MIN_PASSWORD_LENGTH}–{MAX_PASSWORD_LENGTH} characters. A few unrelated words work
            well.
          </p>
          <PasswordField
            name="confirm_password"
            label="Confirm password"
            isNew
            value={confirmation}
            onChange={setConfirmation}
            invalid={Boolean(confirmation && confirmation !== password)}
          />
          <p className="auth-hint" aria-live="polite">
            {confirmation ? (
              confirmation === password ? (
                <>
                  <Check aria-hidden="true" size={14} /> Passwords match
                </>
              ) : (
                "Passwords do not match yet."
              )
            ) : (
              "Enter your password again to confirm."
            )}
          </p>
        </>
      )}
      {error && (
        <p className="form-message form-message--error" role="alert">
          {error}
        </p>
      )}
      <SubmitButton label={labels[mode]} />
    </form>
  );
}

export function PasswordField({
  name,
  label,
  isNew,
  value,
  onChange,
  invalid = false,
}: Readonly<{
  name: string;
  label: string;
  isNew: boolean;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="auth-field">
      <label htmlFor={`auth-${name}`}>{label}</label>
      <span className="auth-input">
        <KeyRound aria-hidden="true" size={18} />
        <input
          id={`auth-${name}`}
          aria-invalid={invalid || undefined}
          autoComplete={isNew ? "new-password" : "current-password"}
          minLength={isNew ? MIN_PASSWORD_LENGTH : undefined}
          maxLength={isNew ? MAX_PASSWORD_LENGTH : 1024}
          name={name}
          required
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="auth-reveal"
          type="button"
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
        </button>
      </span>
    </div>
  );
}

function SubmitButton({ label }: Readonly<{ label: string }>) {
  const { pending } = useFormStatus();
  return (
    <button className="auth-submit" disabled={pending} type="submit">
      {pending ? "Please wait…" : label}
      {pending ? (
        <LoaderCircle className="auth-spinner" aria-hidden="true" size={18} />
      ) : (
        <ArrowRight aria-hidden="true" size={18} />
      )}
    </button>
  );
}
