"use client";

import { FeedbackAnimation } from "@/components/ui/feedback-animation";
import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";
import { Save, Upload, Replace, RefreshCw, Check, Trash2, ArrowUpDown, Plus } from "lucide-react";

const actionIcons = {
  save: Save,
  upload: Upload,
  replace: Replace,
  retry: RefreshCw,
  confirm: Check,
  delete: Trash2,
  move: ArrowUpDown,
  add: Plus,
};

export function AdminSubmitButton({
  children,
  pendingLabel = "Saving…",
  className = "admin-button admin-button--primary",
  disabled = false,
  formAction,
  name,
  value,
  form,
  icon = "save",
}: Readonly<{
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
  disabled?: boolean;
  formAction?: (formData: FormData) => void | Promise<void>;
  name?: string;
  value?: string;
  form?: string;
  icon?: keyof typeof actionIcons;
}>) {
  const Icon = actionIcons[icon];
  const { action, pending } = useFormStatus();
  const isThisActionPending = pending && (!formAction || action === formAction);

  return (
    <button
      aria-busy={isThisActionPending || undefined}
      className={className}
      disabled={disabled || pending}
      formAction={formAction}
      form={form}
      name={name}
      type="submit"
      value={value}
    >
      {isThisActionPending ? (
        <FeedbackAnimation kind="processing" />
      ) : (
        <Icon aria-hidden="true" size={16} />
      )}
      <span>{isThisActionPending ? pendingLabel : children}</span>
    </button>
  );
}
