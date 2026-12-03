"use client";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCinematicScene } from "./cinematic-context";
import { createCinematicPose } from "../domain/cinematic-pose";
import styles from "./home-motion.module.css";
gsap.registerPlugin(ScrollTrigger);
export function HomeMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const { pose, layer, allowed, ready, setSequenceVisible } = useCinematicScene();
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const hero = el.querySelector<HTMLElement>("[data-cinematic-hero]");
    const chapter = el.querySelector<HTMLElement>("[data-cinematic-chapter]");
    if (!hero || !chapter) return;
    const visibility = new IntersectionObserver((entries) => {
      entries.forEach((entry) => visibleSections.set(entry.target, entry.isIntersecting));
      setSequenceVisible([...visibleSections.values()].some(Boolean));
    });
    const visibleSections = new Map<Element, boolean>();
    visibility.observe(hero);
    visibility.observe(chapter);
    const sections = document.querySelectorAll<HTMLElement>(".storefront-shell [data-home-tone]");
    let toneObserver: IntersectionObserver | undefined;
    const observeTone = () => {
      toneObserver?.disconnect();
      const top = Math.min(
        (document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 88) + 12,
        innerHeight - 1,
      );
      toneObserver = new IntersectionObserver(
        (entries) =>
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const section = entry.target as HTMLElement;
              const tone = section.dataset.homeTone ?? "light";
              const background = getComputedStyle(section).backgroundColor;
              document.body.dataset.homeTone = tone;
              document.body.style.setProperty(
                "--home-nav-surface",
                section.dataset.navSurface ??
                  (background === "rgba(0, 0, 0, 0)" ? "#fff" : background),
              );
              document.body.style.setProperty(
                "--home-nav-ink",
                tone === "dark" ? "#fff" : "#500d1b",
              );
            }
          }),
        {
          rootMargin:
            "-" + Math.max(0, top) + "px 0px -" + (innerHeight - Math.max(0, top) - 1) + "px 0px",
        },
      );
      sections.forEach((section) => toneObserver?.observe(section));
    };
    observeTone();
    window.addEventListener("resize", observeTone);
    const media = gsap.matchMedia();
    const context = gsap.context(() => {
      media.add(
        {
          desktop: "(min-width: 900px)",
          mobile: "(max-width: 899px)",
          motion: "(prefers-reduced-motion: no-preference)",
        },
        (mediaContext) => {
          const { desktop, motion } = mediaContext.conditions ?? {};
          Object.assign(pose.current, createCinematicPose(!desktop));
          if (layer.current) gsap.set(layer.current, { opacity: 1 });
          if (!motion) return;
          gsap.fromTo(
            "[data-hero-word]",
            { yPercent: 110, clipPath: "inset(0 0 100% 0)" },
            {
              yPercent: 0,
              clipPath: "inset(0 0 0% 0)",
              duration: 1.35,
              stagger: 0.06,
              ease: "power4.out",
              delay: 0.25,
            },
          );
          gsap.fromTo(
            "[data-hero-enter]",
            { y: 28, opacity: 0 },
            { y: 0, opacity: 1, duration: 1, stagger: 0.12, delay: 0.65, ease: "power3.out" },
          );
          gsap.to(pose.current, {
            x: 0,
            y: desktop ? -0.19 : -0.16,
            rotationX: 1.1,
            rotationY: 1.2,
            rotationZ: 0.05,
            spread: 0.34,
            scale: desktop ? 0.64 : 0.72,
            light: 1,
            ease: "none",
            scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: 1 },
          });
          gsap.to(pose.current, {
            y: desktop ? -0.075 : -0.06,
            scale: desktop ? 0.76 : 0.85,
            rotationY: 3.8,
            rotationX: 1.42,
            rotationZ: -0.15,
            spread: 0.19,
            cameraZ: 5.8,
            ease: "none",
            immediateRender: false,
            scrollTrigger: {
              trigger: chapter,
              start: "top top",
              end: "bottom top",
              scrub: 1,
              invalidateOnRefresh: true,
            },
          });
          if (layer.current)
            gsap.to(layer.current, {
              opacity: 0,
              ease: "none",
              scrollTrigger: {
                trigger: "#home-catalogue",
                start: "top 75%",
                end: "top 15%",
                scrub: true,
              },
            });
          gsap.fromTo(
            "[data-chapter-title]",
            { y: 60, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 1.2,
              ease: "power4.out",
              scrollTrigger: {
                trigger: chapter,
                start: "top 75%",
                toggleActions: "play none none none",
              },
            },
          );
          // Shopping sections stay in normal flow, with content visible immediately.
          gsap.to("[data-hero-copy]", {
            y: desktop ? -65 : -30,
            opacity: 0.2,
            ease: "none",
            scrollTrigger: { trigger: hero, start: "top top", end: "bottom 15%", scrub: 1 },
          });
          el.querySelectorAll<HTMLElement>("[data-editorial-art]").forEach((art) => {
            gsap.fromTo(
              art,
              {
                y: 12,
              },
              {
                y: -12,
                ease: "none",
                scrollTrigger: {
                  trigger: art,
                  start: "top 95%",
                  end: "center 45%",
                  scrub: 0.7,
                  invalidateOnRefresh: true,
                },
              },
            );
          });
          gsap.fromTo(
            "[data-hero-break]",
            { y: 22, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              ease: "none",
              scrollTrigger: { trigger: chapter, start: "top 90%", end: "top 35%", scrub: 0.5 },
            },
          );
          // Images reserve their dimensions; a late download does not require a layout refresh.
          let disposed = false;
          void document.fonts.ready.then(() => {
            if (!disposed) ScrollTrigger.refresh(true);
          });
          return () => {
            disposed = true;
          };
        },
      );
    }, el);
    return () => {
      context.revert();
      media.revert();
      visibility.disconnect();
      toneObserver?.disconnect();
      window.removeEventListener("resize", observeTone);
      setSequenceVisible(false);
      delete document.body.dataset.homeTone;
      document.body.style.removeProperty("--home-nav-surface");
      document.body.style.removeProperty("--home-nav-ink");
    };
  }, [layer, pose, setSequenceVisible]);
  useLayoutEffect(() => {
    if (!ready || !allowed) return;
    const context = gsap.context(() => {
      gsap.fromTo(
        pose.current,
        { entrance: 0 },
        { entrance: 1, duration: 1.6, ease: "power3.out" },
      );
    });
    return () => context.revert();
  }, [ready, allowed, pose]);
  return (
    <div ref={root} className={styles.home} data-home-cinematic>
      {children}
    </div>
  );
}
