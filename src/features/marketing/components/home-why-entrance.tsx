"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./home-why.module.css";

const entrance = "cubic-bezier(0.22, 1, 0.36, 1)";
const glide = "cubic-bezier(0.16, 1, 0.3, 1)";
const delays = { prestige: 180, precision: 320, privacy: 460 };

export function HomeWhyEntrance({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = stage.current;
    if (!root || !window.IntersectionObserver || !Element.prototype.animate)
      return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    const desktop = matchMedia("(min-width: 960px)");
    const animations: Animation[] = [];
    function play(
      node: Element,
      frames: PropertyIndexedKeyframes,
      delay: number,
      duration = 850,
      easing = entrance,
    ) {
      animations.push(
        node.animate(frames, { duration, delay, easing, fill: "backwards" }),
      );
    }
    function rise(node: Element, y: number, delay: number, duration = 850) {
      play(
        node,
        { opacity: [0, 1], transform: [`translateY(${y}px)`, "none"] },
        delay,
        duration,
      );
    }
    function reveal(node: HTMLElement) {
      const wide = desktop.matches;
      if (node.tagName === "H2") {
        if (wide) rise(node, 28, 0, 900);
        else {
          play(node, { opacity: [0, 1] }, 630, 1260);
          play(
            node,
            { transform: ["translateY(22px)", "none"] },
            630,
            1260,
            glide,
          );
        }
      } else if (node.dataset.benefit) {
        rise(node, 36, delays[node.dataset.benefit as keyof typeof delays]);
      } else {
        const title = node.querySelector("h3")!;
        const metrics = node.querySelector("dl")!;
        rise(title, 28, 720);
        play(
          title.firstElementChild!,
          { transform: ["translateX(-30px)", "none"] },
          1100,
          wide ? 1000 : 900,
          glide,
        );
        rise(metrics, wide ? 28 : 16.047, 620);
        play(
          metrics.lastElementChild!,
          {
            transform: [
              `translateY(${wide ? 24 : 13.754}px) scale(.9)`,
              "none",
            ],
          },
          1600,
          wide ? 900 : 400,
          glide,
        );
      }
    }
    // Start the desktop timeline together. Stacked items wait for their own viewport entry.
    const nodes = root.querySelectorAll<HTMLElement>(
      `h2,[data-benefit],.${styles.band}`,
    );
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (entry.target === root) nodes.forEach(reveal);
        else reveal(entry.target as HTMLElement);
      }
    });
    if (desktop.matches) observer.observe(root);
    else nodes.forEach((node) => observer.observe(node));
    function stop() {
      observer.disconnect();
      animations.forEach((animation) => animation.cancel());
      reduced.removeEventListener("change", stop);
      desktop.removeEventListener("change", stop);
    }
    reduced.addEventListener("change", stop);
    desktop.addEventListener("change", stop);
    return stop;
  }, []);
  return (
    <div ref={stage} className={styles.stage}>
      {children}
    </div>
  );
}
