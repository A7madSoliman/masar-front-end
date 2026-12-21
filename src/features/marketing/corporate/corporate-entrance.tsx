"use client";
import { useEffect, useRef, type ReactNode } from "react";
import styles from "../home/home-corporate.module.css";

export function CorporateEntrance({ children }: { children: ReactNode }) {
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    const node = section.current;
    if (!node || !window.IntersectionObserver) return;
    const clear = () => {
      delete node.dataset.enter;
    };
    const desktop = window.matchMedia(
      "(min-width: 64rem) and (prefers-reduced-motion: no-preference)",
    );
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      if (!desktop.matches || node.contains(document.activeElement)) return;
      node.dataset.enter = "";
      // Removing the trigger prevents playback after resizing or changing preferences.
      desktop.addEventListener("change", clear, { once: true });
      node.addEventListener("animationcancel", clear, { once: true });
      node.addEventListener("focusin", clear, { once: true });
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      desktop.removeEventListener("change", clear);
      node.removeEventListener("focusin", clear);
      node.removeEventListener("animationcancel", clear);
      clear();
    };
  }, []);

  return (
    <section
      ref={section}
      className={styles.section}
      aria-labelledby="corporate-heading"
    >
      {children}
    </section>
  );
}
