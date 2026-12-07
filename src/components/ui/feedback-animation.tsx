"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleAlert, LoaderCircle, Save, ShieldCheck, Truck } from "lucide-react";
import type { AnimationItem } from "lottie-web";

const feedbackIcons = {
  success: CheckCircle2,
  error: CircleAlert,
  delivery: Truck,
  save: Save,
  confirm: ShieldCheck,
  processing: LoaderCircle,
};
export type FeedbackKind = keyof typeof feedbackIcons;

/** Decorative only: the adjacent status text carries the accessible message. */
export function FeedbackAnimation({ kind }: Readonly<{ kind: FeedbackKind }>) {
  const container = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);
  const Icon = feedbackIcons[kind];
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const abort = new AbortController();
    let player: AnimationItem | undefined;
    let disposed = false;
    const visibility = () => {
      if (document.hidden || preference.matches) player?.pause();
      else player?.play();
    };
    const preferenceChanged = () => {
      if (preference.matches) {
        player?.destroy();
        player = undefined;
        setReady(false);
      } else void load();
    };
    async function load() {
      if (preference.matches || disposed) return;
      try {
        const [module, response] = await Promise.all([
          import("lottie-web/build/player/lottie_light"),
          fetch(`/animations/feedback/${kind}.json`, { signal: abort.signal }),
        ]);
        if (!response.ok) return;
        const animationData: unknown = await response.json();
        if (disposed || preference.matches || !container.current) return;
        player?.destroy();
        player = module.default.loadAnimation({
          container: container.current,
          renderer: "svg",
          loop: kind === "processing",
          autoplay: !document.hidden,
          animationData,
        });
        player.addEventListener("DOMLoaded", () => {
          if (!disposed) setReady(true);
        });
        player.addEventListener("data_failed", () => {
          if (!disposed) setReady(false);
        });
      } catch {
        if (!disposed) setReady(false);
      }
    }
    void load();
    preference.addEventListener("change", preferenceChanged);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      disposed = true;
      abort.abort();
      player?.destroy();
      preference.removeEventListener("change", preferenceChanged);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [kind]);
  return (
    <span className="feedback-animation" aria-hidden="true" data-ready={ready}>
      <Icon className="feedback-animation__fallback" size={24} />
      <span ref={container} className="feedback-animation__player" />
    </span>
  );
}
