"use client";

import { useEffect } from "react";

/** Селекторы, на которые расширение навешивает декоративный спотлайт. */
const TARGET_SELECTOR = [
  ".home-tui__modulecard",
  ".home-tui__btn",
  ".nx-run-button",
  ".nx-btn-primary",
  ".nx-track-node",
  ".home-tui__progress .home-tui__btn--primary",
].join(", ");

const GLOW_CLASS = "magic-spotlight__glow";
const HOST_CLASS = "magic-spotlight";
const HOVER_CLASS = "is-hovered";
const HOST_SELECTOR = `.${HOST_CLASS}`;

/** Renders nothing; decorates matching elements in place via a delegated pointer enhancer. */
export function SpotlightEnhancer() {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const rects = new WeakMap<HTMLElement, DOMRect>();
    const seenHosts = new WeakSet<Element>();
    const pending = new Set<Element>();
    let rafId: number | null = null;
    let disposed = false;
    let active: HTMLElement | null = null;

    const resizeObserver = new ResizeObserver(() => {
      if (active && active.isConnected) rects.set(active, active.getBoundingClientRect());
    });

    const decorate = (element: Element) => {
      if (seenHosts.has(element)) return;
      seenHosts.add(element);
      element.classList.add(HOST_CLASS);
      // Единственное изменение DOM: декоративный aria-hidden слой. Текст и дети не трогаем.
      const glow = document.createElement("span");
      glow.className = GLOW_CLASS;
      glow.setAttribute("aria-hidden", "true");
      element.appendChild(glow);
    };

    const flushPending = () => {
      rafId = null;
      if (disposed) return;
      for (const element of pending) decorate(element);
      pending.clear();
    };

    const schedule = (element: Element) => {
      if (seenHosts.has(element) || pending.has(element)) return;
      pending.add(element);
      if (rafId === null) rafId = window.requestAnimationFrame(flushPending);
    };

    const collect = (root: ParentNode) => {
      root.querySelectorAll<Element>(TARGET_SELECTOR).forEach(schedule);
    };

    const setHover = (element: Element, hovered: boolean) => {
      element.classList.toggle(HOVER_CLASS, hovered);
    };

    const clearActive = () => {
      if (active) setHover(active, false);
      resizeObserver.disconnect();
      active = null;
    };

    const activate = (element: HTMLElement) => {
      if (active) setHover(active, false);
      active = element;
      // Rect кэшируется только на enter/resize/scroll — не на каждом pointermove.
      rects.set(element, element.getBoundingClientRect());
      setHover(element, true);
      resizeObserver.disconnect();
      resizeObserver.observe(element);
    };

    // Capture на document: подсвечиваемые элементы не перехватывают события.
    const onPointerOver = (event: PointerEvent) => {
      if (disposed || event.pointerType === "touch") return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const host = target.closest<HTMLElement>(HOST_SELECTOR);
      if (host && host !== active) activate(host);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (disposed || event.pointerType === "touch") return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const under = target.closest<HTMLElement>(HOST_SELECTOR);

      if (!under) {
        clearActive();
        return;
      }
      if (under !== active) activate(under);

      const rect = rects.get(under);
      if (!rect) return;
      under.style.setProperty("--magic-x", `${event.clientX - rect.left}px`);
      under.style.setProperty("--magic-y", `${event.clientY - rect.top}px`);
    };

    const onPointerOut = (event: PointerEvent) => {
      if (disposed || !active) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(HOST_SELECTOR) !== active) return;
      const to = event.relatedTarget;
      if (to instanceof Element && to.closest(HOST_SELECTOR) === active) return;
      clearActive();
    };

    const onWindowOut = (event: PointerEvent) => {
      if (!event.relatedTarget) clearActive();
    };

    const onViewportChange = () => {
      if (active && active.isConnected) rects.set(active, active.getBoundingClientRect());
    };

    collect(document);

    const mutationObserver = new MutationObserver((records) => {
      if (disposed) return;
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          const element = node as Element;
          if (element.matches(TARGET_SELECTOR)) schedule(element);
          collect(element);
        }
      }
    });
    mutationObserver.observe(document.body, { subtree: true, childList: true });

    const capture = { capture: true } as const;
    document.addEventListener("pointerover", onPointerOver, capture);
    document.addEventListener("pointermove", onPointerMove, capture);
    document.addEventListener("pointerout", onPointerOut, capture);
    document.addEventListener("pointerleave", onWindowOut);
    window.addEventListener("scroll", onViewportChange, { passive: true, capture: true });
    window.addEventListener("resize", onViewportChange, { passive: true });

    return () => {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("pointerover", onPointerOver, capture);
      document.removeEventListener("pointermove", onPointerMove, capture);
      document.removeEventListener("pointerout", onPointerOut, capture);
      document.removeEventListener("pointerleave", onWindowOut);
      window.removeEventListener("scroll", onViewportChange, { capture: true } as EventListenerOptions);
      window.removeEventListener("resize", onViewportChange);
    };
  }, []);

  return null;
}
