"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./home-offers.module.css";

export function HomeOfferCarousel({ children }: { children: ReactNode }) {
  const slides = Children.toArray(children);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const touchStart = useRef<number | null>(null);
  const count = slides.length;
  const move = (direction: number) => setActive((value) => (value + direction + count) % count);

  useEffect(() => {
    if (count < 2 || paused) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    if (frame.current) observer.observe(frame.current);
    const timer = setInterval(() => {
      if (
        !visible ||
        document.hidden ||
        preference.matches ||
        frame.current?.matches(":hover, :focus-within")
      )
        return;
      setActive((value) => (value + 1) % count);
    }, 5500);
    return () => {
      clearInterval(timer);
      observer.disconnect();
    };
  }, [count, paused]);

  return (
    <div
      ref={frame}
      role="region"
      aria-roledescription="carousel"
      aria-label="Current offers"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          setPaused(true);
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
      onTouchStart={(event) => {
        touchStart.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const end = event.changedTouches[0]?.clientX;
        if (
          touchStart.current !== null &&
          end !== undefined &&
          Math.abs(end - touchStart.current) > 45
        ) {
          setPaused(true);
          move(end < touchStart.current ? 1 : -1);
        }
        touchStart.current = null;
      }}
    >
      {slides.map((slide, index) => (
        <div
          key={index}
          hidden={index !== active}
          role="group"
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${count}`}
        >
          {slide}
        </div>
      ))}
      {count > 1 && (
        <div className={styles.controls} role="group" aria-label="Choose an offer">
          {slides.map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Show offer ${index + 1}`}
              aria-pressed={active === index}
              onClick={() => {
                setPaused(true);
                setActive(index);
              }}
            >
              <span aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
