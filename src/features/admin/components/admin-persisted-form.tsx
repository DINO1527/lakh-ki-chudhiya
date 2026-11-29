"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { readAdminDraft, useAdminFormDraft } from "./admin-form-drafts";

/** Restore the protected in-memory draft after an error; discard it after a successful step. */
export function AdminPersistedForm({
  action,
  children,
  className = "admin-form",
  draftKey = "details",
}: Readonly<{
  action: (data: FormData) => void | Promise<void>;
  children: ReactNode;
  className?: string;
  draftKey?: string;
}>) {
  const formRef = useRef<HTMLFormElement>(null);
  const { drafts, key, error } = useAdminFormDraft(draftKey);
  useLayoutEffect(() => {
    if (!error) {
      drafts?.delete(key);
      return;
    }
    const form = formRef.current;
    const fields = drafts?.get(key);
    if (!form || !fields) return;
    for (const saved of fields) {
      for (const field of Array.from(form.elements)) {
        if (
          !(
            field instanceof HTMLInputElement ||
            field instanceof HTMLTextAreaElement ||
            field instanceof HTMLSelectElement
          ) ||
          field.name !== saved.name
        )
          continue;
        if (saved.checked !== undefined && field instanceof HTMLInputElement) {
          if (field.value === saved.value) field.checked = saved.checked;
        } else if (saved.values && field instanceof HTMLSelectElement) {
          for (const option of Array.from(field.options))
            option.selected = saved.values.includes(option.value);
        } else field.value = saved.value;
      }
    }
    const focus =
      error === "duplicate"
        ? form.elements.namedItem("slug")
        : form.querySelector("input:not([type=hidden]), select, textarea");
    if (focus instanceof HTMLElement) focus.focus();
  }, [drafts, key, error]);

  function capture() {
    if (!formRef.current || !drafts) return;
    drafts.delete(key);
    drafts.set(key, readAdminDraft(formRef.current));
    while (drafts.size > 20) {
      const oldest = drafts.keys().next().value;
      if (oldest === undefined) break;
      drafts.delete(oldest);
    }
  }
  return (
    <form
      ref={formRef}
      action={action}
      className={className}
      data-step-navigation
      onChangeCapture={capture}
      onSubmitCapture={capture}
      onReset={(event) => event.preventDefault()}
    >
      {children}
    </form>
  );
}
