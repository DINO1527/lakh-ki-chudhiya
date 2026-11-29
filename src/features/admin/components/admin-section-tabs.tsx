"use client";

import {
  Children,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useFormStatus } from "react-dom";
const StepContext = createContext<{
  sections: readonly AdminFormSection[];
  index: number;
  select: (id: string) => void;
} | null>(null);

export type AdminFormSection = Readonly<{ id: string; label: string }>;

export function AdminSectionTabs({
  sections,
  children,
  initialActiveId,
  trailingAction,
  onActiveChange,
  label = "Form",
  managedSections = [],
  completeHref,
}: Readonly<{
  sections: readonly AdminFormSection[];
  children: ReactNode;
  initialActiveId?: string;
  trailingAction?: ReactNode;
  onActiveChange?: (id: string) => void;
  label?: string;
  managedSections?: readonly string[];
  completeHref?: string;
}>) {
  const [activeId, setActiveId] = useState(initialActiveId ?? sections[0]?.id ?? "");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const sectionNodes = Children.toArray(children);
  const activeIndex = Math.max(
    0,
    sections.findIndex((section) => section.id === activeId),
  );
  const activeSection = sections[activeIndex];
  useEffect(() => {
    const tab = tabRefs.current[activeIndex];
    const keepVisible = () => tab?.scrollIntoView({ block: "nearest", inline: "nearest" });
    keepVisible();
    const navigation = tab?.closest("nav");
    if (!navigation) return;
    const observer = new ResizeObserver(keepVisible);
    observer.observe(navigation);
    return () => observer.disconnect();
  }, [activeIndex]);

  function selectSection(id: string) {
    setActiveId(id);
    onActiveChange?.(id);
    const location = new URL(window.location.href);
    location.searchParams.set("section", id);
    window.history.replaceState(null, "", `${location.pathname}${location.search}${location.hash}`);
  }

  function navigateSection(id: string) {
    const targetIndex = sections.findIndex((section) => section.id === id);
    if (targetIndex > activeIndex) {
      const forms = Array.from(
        document
          .getElementById(`${activeSection.id}-panel`)
          ?.querySelectorAll<HTMLFormElement>("form[data-step-navigation]") ?? [],
      );
      const form =
        forms.find(
          (candidate) =>
            (candidate.querySelector<HTMLInputElement>('input[type="file"]')?.files?.length ?? 0) >
            0,
        ) ?? forms.find((candidate) => !candidate.querySelector('input[type="file"]'));
      const submit = form?.querySelector<HTMLButtonElement>('button[name="next_section"]');
      if (form && submit) {
        if (submit.disabled) return;
        const previousValue = submit.value;
        submit.value = id;
        form.requestSubmit(submit);
        submit.value = previousValue;
        return;
      }
    }
    selectSection(id);
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % sections.length;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + sections.length) % sections.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = sections.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    tabRefs.current[nextIndex]?.focus();
  }

  if (!activeSection) return null;

  return (
    <>
      <nav aria-label={`${label} sections`} className="admin-section-nav">
        <div
          aria-label={`${label} editing sections`}
          className="admin-section-nav__tabs"
          role="tablist"
        >
          {sections.map((section, index) => (
            <button
              aria-controls={`${section.id}-panel`}
              aria-selected={section.id === activeSection.id}
              className="admin-section-nav__tab"
              id={`${section.id}-tab`}
              key={section.id}
              onClick={() => navigateSection(section.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              role="tab"
              tabIndex={section.id === activeSection.id ? 0 : -1}
              type="button"
            >
              {section.label}
            </button>
          ))}
        </div>
        {trailingAction}
      </nav>
      {sections.map((section, index) => (
        <StepContext.Provider key={section.id} value={{ sections, index, select: navigateSection }}>
          <div
            aria-labelledby={`${section.id}-tab`}
            className="admin-product-section-panel"
            hidden={index !== activeIndex}
            id={`${section.id}-panel`}
            key={section.id}
            role="tabpanel"
            tabIndex={0}
            onInvalidCapture={(event) => {
              const field = event.target;
              if (
                !(
                  field instanceof HTMLInputElement ||
                  field instanceof HTMLSelectElement ||
                  field instanceof HTMLTextAreaElement
                )
              )
                return;
              if (field.form?.querySelector(":invalid") !== field) return;
              selectSection(section.id);
              requestAnimationFrame(() => {
                field.focus();
              });
            }}
          >
            {sectionNodes[index] ?? null}
            {!managedSections.includes(section.id) ? (
              <AdminFormNavigation submit={false} completeHref={completeHref} />
            ) : null}
          </div>
        </StepContext.Provider>
      ))}
    </>
  );
}

export function AdminFormNavigation({
  submit = true,
  nextSection,
  previousHref,
  completeHref,
  pendingLabel = "Saving…",
}: Readonly<{
  submit?: boolean;
  nextSection?: string;
  previousHref?: string;
  completeHref?: string;
  pendingLabel?: string;
}>) {
  const context = useContext(StepContext);
  const { pending } = useFormStatus();
  const previous = context && context.index > 0 ? context.sections[context.index - 1] : undefined;
  const next = context ? context.sections[context.index + 1] : undefined;
  const target = nextSection ?? next?.id ?? "complete";
  return (
    <div className="admin-form__actions admin-step-actions">
      {previous ? (
        <button
          className="admin-button admin-button--quiet"
          disabled={pending}
          type="button"
          onClick={() => context?.select(previous.id)}
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Back
        </button>
      ) : previousHref ? (
        <Link className="admin-button admin-button--quiet" href={previousHref}>
          <ArrowLeft aria-hidden="true" size={16} />
          Back
        </Link>
      ) : null}
      {submit ? (
        <button
          aria-busy={pending || undefined}
          className="admin-button admin-button--primary"
          disabled={pending}
          type="submit"
          name="next_section"
          value={target}
        >
          {pending ? (
            <span className="admin-button__spinner" aria-hidden="true" />
          ) : target === "complete" ? (
            <Check aria-hidden="true" size={16} />
          ) : (
            <ArrowRight aria-hidden="true" size={16} />
          )}
          <span>{pending ? pendingLabel : target === "complete" ? "Done" : "Next"}</span>
        </button>
      ) : next ? (
        <button
          className="admin-button admin-button--primary"
          type="button"
          onClick={() => context?.select(next.id)}
        >
          <ArrowRight aria-hidden="true" size={16} />
          Next
        </button>
      ) : completeHref ? (
        <Link className="admin-button admin-button--primary" href={completeHref}>
          <Check aria-hidden="true" size={16} />
          Done
        </Link>
      ) : null}
    </div>
  );
}

export function AdminCreationSteps({ labels }: Readonly<{ labels: readonly string[] }>) {
  return (
    <nav aria-label="Creation steps" className="admin-section-nav">
      <ol className="admin-creation-steps">
        {labels.map((label, index) => (
          <li aria-current={index === 0 ? "step" : undefined} key={label}>
            <span>{index + 1}</span>
            {label}
          </li>
        ))}
      </ol>
    </nav>
  );
}
