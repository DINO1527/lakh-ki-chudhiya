"use client";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import {
  Component,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CinematicContext } from "@/features/content/components/cinematic-context";
import { createCinematicPose } from "@/features/content/domain/cinematic-pose";
import styles from "./storefront-experience.module.css";
import { canAnimateRoute } from "./route-transition";
import { needsScrollResync } from "./scroll-sync";
gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
const Scene = dynamic(
  () => import("@/features/content/components/cinematic-scene").then((m) => m.CinematicScene),
  { ssr: false },
);
class SceneBoundary extends Component<
  { children: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export function StorefrontExperience({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isHome = pathname === "/";
  const pose = useRef(createCinematicPose());
  const layer = useRef<HTMLDivElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const [allowed, setAllowed] = useState(false);
  const [requested, setRequested] = useState(isHome);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sequenceVisible, setSequenceVisible] = useState(false);
  const [visible, setVisible] = useState(true);
  const navigating = useRef(false);
  const onReady = useCallback(() => setReady(true), []);
  const onFailure = useCallback(() => {
    setFailed(true);
    setReady(false);
  }, []);
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setAllowed(!preference.matches);
      if (preference.matches) setReady(false);
    };
    const visibility = () => setVisible(!document.hidden);
    update();
    visibility();
    preference.addEventListener("change", update);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      preference.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const lenis = new Lenis({
        lerp: 0.12,
        smoothWheel: true,
        syncTouch: false,
        autoRaf: false,
        anchors: true,
        prevent: (node) => Boolean(node.closest("[data-lenis-prevent], .mobile-menu__panel")),
      });
      lenis.on("scroll", ScrollTrigger.update);
      const synchronizeNativeScroll = () => {
        const actual = window.scrollY;
        if (needsScrollResync(actual, lenis.animatedScroll))
          lenis.scrollTo(actual, { immediate: true, force: true });
      };
      window.addEventListener("scroll", synchronizeNativeScroll, { passive: true });
      const tick = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(tick);
      return () => {
        window.removeEventListener("scroll", synchronizeNativeScroll);
        gsap.ticker.remove(tick);
        lenis.off("scroll", ScrollTrigger.update);
        lenis.destroy();
      };
    });
    return () => media.revert();
  }, []);
  useLayoutEffect(() => {
    navigating.current = false;
    if (!curtain.current || !allowed) return;
    const context = gsap.context(() => {
      gsap.fromTo(
        curtain.current,
        { scaleY: 1, transformOrigin: "50% 0%" },
        { scaleY: 0, duration: 0.75, ease: "power4.inOut", delay: 0.05 },
      );
    });
    return () => context.revert();
  }, [pathname, allowed]);
  useEffect(() => {
    let fallback: ReturnType<typeof setTimeout> | undefined;
    let transition: gsap.core.Tween | undefined;
    const navigate = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || navigating.current) return;
      const url = new URL(link.href, location.href);
      if (url.origin === location.origin && url.pathname === "/") setRequested(true);
      if (
        !allowed ||
        !canAnimateRoute(link.href, location.href, {
          target: link.target,
          download: link.hasAttribute("download"),
          optOut: link.hasAttribute("data-no-transition"),
        })
      )
        return;
      event.preventDefault();
      navigating.current = true;
      transition = gsap.to(curtain.current, {
        scaleY: 1,
        transformOrigin: "50% 100%",
        duration: 0.35,
        ease: "power3.inOut",
        onComplete: () => {
          router.push(url.pathname + url.search + url.hash);
          fallback = setTimeout(() => {
            gsap.to(curtain.current, { scaleY: 0, duration: 0.45 });
            navigating.current = false;
          }, 3500);
        },
      });
    };
    document.addEventListener("click", navigate, true);
    return () => {
      document.removeEventListener("click", navigate, true);
      clearTimeout(fallback);
      transition?.kill();
    };
  }, [allowed, router, pathname]);
  const value = useMemo(
    () => ({
      pose,
      layer,
      ready: ready && allowed && !failed,
      allowed,
      paused,
      setPaused,
      setSequenceVisible,
    }),
    [ready, allowed, failed, paused],
  );
  return (
    <CinematicContext.Provider value={value}>
      <div className={styles.scene} ref={layer} aria-hidden="true" data-home={isHome}>
        <div className={styles.halo} />
        <div className={styles.orbit} />
        {requested && allowed && !failed && (
          <SceneBoundary onFailure={onFailure}>
            <Scene
              pose={pose}
              active={isHome && sequenceVisible && visible && !paused}
              onReady={onReady}
              onFailure={onFailure}
            />
          </SceneBoundary>
        )}
      </div>
      {children}
      <div ref={curtain} className={styles.curtain} aria-hidden="true">
        <span>Lacora</span>
        <small>A romance in the circles</small>
      </div>
    </CinematicContext.Provider>
  );
}
