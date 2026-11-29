"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export type AdminDraftField = Readonly<{
  name: string;
  value: string;
  checked?: boolean;
  values?: string[];
}>;
const DraftContext = createContext<Map<string, readonly AdminDraftField[]> | null>(null);

/** Protected-layout memory only; nothing is written to browser storage or shared caches. */
export function AdminFormDraftProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [drafts] = useState(() => new Map<string, readonly AdminDraftField[]>());
  return <DraftContext.Provider value={drafts}>{children}</DraftContext.Provider>;
}

export function useAdminFormDraft(draftKey: string) {
  const drafts = useContext(DraftContext);
  const pathname = usePathname();
  const error = useSearchParams().get("error");
  const key = `${pathname}:${draftKey}`;
  return { drafts, key, error, fields: error ? drafts?.get(key) : undefined };
}

export function readAdminDraft(form: HTMLFormElement): readonly AdminDraftField[] {
  return Array.from(form.elements).flatMap((field) => {
    if (
      !(
        field instanceof HTMLInputElement ||
        field instanceof HTMLTextAreaElement ||
        field instanceof HTMLSelectElement
      ) ||
      !field.name
    )
      return [];
    if (
      field instanceof HTMLInputElement &&
      ["file", "password", "hidden", "submit", "button"].includes(field.type)
    )
      return [];
    return [
      {
        name: field.name,
        value: field.value,
        ...(field instanceof HTMLInputElement && ["checkbox", "radio"].includes(field.type)
          ? { checked: field.checked }
          : {}),
        ...(field instanceof HTMLSelectElement && field.multiple
          ? { values: Array.from(field.selectedOptions).map((option) => option.value) }
          : {}),
      },
    ];
  });
}
