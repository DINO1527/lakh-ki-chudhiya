"use client";
import { Children, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { gsap } from "gsap";
import styles from "./home-rail.module.css";
import { normalizeLoopOffset, railViewIndex, railViewOffset } from "../domain/home-rail-state";
export function HomeRail({ children, label }: { children: ReactNode; label: string }) {
  const rail = useRef<HTMLDivElement>(null),
    original = useRef<HTMLDivElement>(null);
  const span = useRef(0),
    interactionUntil = useRef(0),
    animation = useRef<gsap.core.Tween | null>(null);
  const [active, setActive] = useState(0),
    [keyboardPaused, setKeyboardPaused] = useState(false);
  const items = Children.toArray(children),
    descriptionId = useId();
  useLayoutEffect(() => {
    const el = rail.current,
      segment = original.current;
    if (!el || !segment) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    el.querySelectorAll<HTMLElement>(
      "[data-rail-copy] a,[data-rail-copy] button,[data-rail-copy] [tabindex]",
    ).forEach((node) => (node.tabIndex = -1));
    const stopForPreference = () => {
      if (preference.matches) animation.current?.kill();
    };
    preference.addEventListener("change", stopForPreference);
    let visible = false,
      normalizing = false;
    const measure = () => {
      const gap = parseFloat(getComputedStyle(segment).columnGap) || 24;
      const next = segment.getBoundingClientRect().width + gap;
      const phase = span.current ? (el.scrollLeft % span.current) / span.current : 0;
      span.current = next;
      const loop = items.length > 1 && next > el.clientWidth;
      el.dataset.loopReady = String(loop);
      if (loop) el.scrollLeft = next + phase * next;
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    const normalize = () => {
      if (normalizing || el.dataset.loopReady !== "true" || !span.current) return;
      const length = span.current;
      if (el.scrollLeft < length - 1 || el.scrollLeft >= length * 2) {
        normalizing = true;
        el.scrollLeft = normalizeLoopOffset(el.scrollLeft, length);
        normalizing = false;
      }
      setActive(railViewIndex(el.scrollLeft, length, items.length));
    };
    el.addEventListener("scroll", normalize, { passive: true });
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    const timer = setInterval(() => {
      if (
        keyboardPaused ||
        preference.matches ||
        !visible ||
        document.hidden ||
        performance.now() < interactionUntil.current ||
        el.parentElement?.matches(":focus-within") ||
        el.matches(":hover") ||
        el.dataset.loopReady !== "true"
      )
        return;
      const stride = span.current / Math.max(items.length, 1);
      animation.current = gsap.to(el, {
        scrollLeft: el.scrollLeft + stride,
        duration: 1.25,
        ease: "power2.inOut",
        onComplete: normalize,
      });
    }, 4200);
    return () => {
      animation.current?.kill();
      preference.removeEventListener("change", stopForPreference);
      clearInterval(timer);
      resize.disconnect();
      observer.disconnect();
      el.removeEventListener("scroll", normalize);
    };
  }, [items.length, keyboardPaused]);
  const hold = (now: number) => {
    animation.current?.kill();
    interactionUntil.current = now + 6500;
  };
  const select = (page: number, now: number) => {
    hold(now);
    const el = rail.current;
    if (!el) return;
    const length = span.current;
    const target =
      el.dataset.loopReady === "true"
        ? railViewOffset(page, length, items.length)
        : ((el.scrollWidth - el.clientWidth) * page) / 2;
    animation.current = gsap.to(el, {
      scrollLeft: target,
      duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 0.75,
      ease: "power3.inOut",
    });
    setActive(page);
  };
  return (
    <div className={styles.frame} data-rail-frame data-rail-kind={label}>
      <p id={descriptionId} className="visually-hidden">
        Looping {label}. Autoplay pauses while hovered or focused. Press Space on this carousel to
        pause or resume.
      </p>
      <div
        className={styles.viewport}
        ref={rail}
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        aria-describedby={descriptionId}
        tabIndex={0}
        onPointerDown={(event) => hold(event.timeStamp)}
        onWheel={(event) => hold(event.timeStamp)}
        onKeyDown={(event) => {
          if (event.code === "Space" && event.target === event.currentTarget) {
            event.preventDefault();
            setKeyboardPaused((value) => !value);
          }
        }}
      >
        <div className={styles.track}>
          {[0, 1, 2].map((copy) => (
            <div
              key={copy}
              ref={copy === 1 ? original : undefined}
              className={styles.segment}
              data-rail-copy={copy !== 1 ? "true" : undefined}
              aria-hidden={copy !== 1 ? true : undefined}
            >
              {items.map((child, index) => (
                <div key={index} className={styles.item}>
                  {child}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      {items.length > 1 && (
        <div className={styles.navigation}>
          <span>Discover {label}</span>
          <div role="group" aria-label={label + " navigation"}>
            {[0, 1, 2].map((page) => (
              <button
                key={page}
                type="button"
                aria-label={"Show " + label + " view " + (page + 1) + " of 3"}
                aria-pressed={active === page}
                onClick={(event) => select(page, event.timeStamp)}
              >
                <span />
              </button>
            ))}
          </div>
          <span aria-live="polite" className="visually-hidden">
            {keyboardPaused ? "Autoplay paused" : ""}
          </span>
        </div>
      )}
    </div>
  );
}
