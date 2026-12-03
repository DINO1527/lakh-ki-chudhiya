"use client";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import styles from "./scroll-reveal.module.css";

type ScrollRevealProps = { children: ReactNode; className?: string; delayMs?: number };
export function ScrollReveal({ children, className, delayMs = 0 }: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || element.closest("[data-home-cinematic]") || !("IntersectionObserver" in window))
      return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let observer: IntersectionObserver | undefined;
    const reveal = () => {
      element.dataset.revealVisible = "true";
      observer?.disconnect();
    };
    const updatePreference = () => {
      observer?.disconnect();
      if (preference.matches || element.getBoundingClientRect().top <= window.innerHeight) {
        reveal();
        return;
      }
      if (element.dataset.revealVisible === "true") return;
      element.dataset.revealReady = "true";
      element.dataset.revealVisible = "false";
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) reveal();
        },
        { rootMargin: "48px 0px", threshold: 0 },
      );
      observer.observe(element);
    };
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => {
      observer?.disconnect();
      preference.removeEventListener("change", updatePreference);
    };
  }, []);
  return (
    <div
      ref={ref}
      className={[styles.reveal, className].filter(Boolean).join(" ")}
      style={{ "--reveal-delay": Math.min(Math.max(delayMs, 0), 210) + "ms" } as CSSProperties}
    >
      {children}
    </div>
  );
}
