"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
export function CopyOrderReference({ reference }: Readonly<{ reference: string }>) {
  const [state, setState] = useState<"ready" | "copied" | "error">("ready");
  return (
    <div className="order-copy">
      <code>{reference}</code>
      <button
        type="button"
        aria-label="Copy order reference"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(reference);
            setState("copied");
          } catch {
            setState("error");
          }
        }}
      >
        {state === "copied" ? (
          <Check aria-hidden="true" size={16} />
        ) : (
          <Copy aria-hidden="true" size={16} />
        )}
        <span>{state === "copied" ? "Copied" : "Copy"}</span>
      </button>
      <span className={state === "error" ? "order-copy__error" : "visually-hidden"} role="status">
        {state === "error"
          ? "Copy is unavailable. Select the reference to copy it manually."
          : state === "copied"
            ? "Order reference copied."
            : ""}
      </span>
    </div>
  );
}
