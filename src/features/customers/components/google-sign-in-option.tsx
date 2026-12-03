import { signInCustomerWithGoogle } from "../server/auth-actions";
import { isGoogleSsoEnabled } from "../server/auth-config";

export function GoogleSignInOption({ next }: Readonly<{ next: string }>) {
  const enabled = isGoogleSsoEnabled();

  return (
    <>
      <p className="account-auth-divider">Or continue with</p>
      <form action={signInCustomerWithGoogle} className="account-auth-option">
        <input name="next" type="hidden" value={next} />
        <button
          aria-describedby={enabled ? undefined : "google-auth-unavailable"}
          className="button button--secondary"
          disabled={!enabled}
          type="submit"
        >
          Continue with Google
        </button>
      </form>
      {!enabled && (
        <p className="field-hint" id="google-auth-unavailable">
          Google sign-in is not configured yet.
        </p>
      )}
    </>
  );
}
