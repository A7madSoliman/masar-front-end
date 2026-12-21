"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import styles from "./home-testimonials.module.css";

interface Props {
  dir: "rtl" | "ltr";
  title: string;
  preview: string;
  prevLabel: string;
  nextLabel: string;
  items: readonly { quote: string; author: string; role: string }[];
}

export function HomeTestimonials({
  dir,
  title,
  preview,
  prevLabel,
  nextLabel,
  items,
}: Props) {
  const [index, setIndex] = useState(0);
  const section = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const current = items[index];

  useEffect(() => {
    const node = section.current;
    if (!node || !window.IntersectionObserver) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    const stop = () => {
      delete node.dataset.enter;
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      if (!reduced.matches && !node.contains(document.activeElement))
        node.dataset.enter = "";
    });
    observer.observe(node);
    reduced.addEventListener("change", stop);
    node.addEventListener("focusin", stop);
    node.addEventListener("touchstart", stop, { passive: true });
    return () => {
      observer.disconnect();
      stop();
      reduced.removeEventListener("change", stop);
      node.removeEventListener("focusin", stop);
      node.removeEventListener("touchstart", stop);
    };
  }, []);

  if (!current) return null;
  function move(delta: number) {
    setIndex((i) => (i + delta + items.length) % items.length);
  }
  const right = dir === "rtl" ? -1 : 1;

  return (
    <section
      ref={section}
      dir={dir}
      aria-labelledby="feedback-title"
      aria-describedby="feedback-preview"
      className={styles.section}
    >
      <div className={styles.stage}>
        <div className={styles.heading}>
          <div className={styles.accent} />
          <h2 id="feedback-title">{title}</h2>
        </div>
        <div className={styles.visual}>
          <div className={styles.crop}>
            <div className={styles.halo} />
            <div className={styles.portrait}>
              <Image
                alt=""
                unoptimized
                width={1536}
                height={1024}
                src="/images/marketing/testimonials/portrait.webp"
              />
            </div>
          </div>
        </div>
        <div
          className={styles.card}
          onTouchStart={(e) => {
            const point = e.touches[0];
            touch.current =
              point && e.touches.length === 1
                ? { x: point.clientX, y: point.clientY }
                : null;
          }}
          onTouchCancel={() => {
            touch.current = null;
          }}
          onTouchEnd={(e) => {
            const start = touch.current;
            touch.current = null;
            const end = e.changedTouches[0];
            if (!start || !end) return;
            const dx = end.clientX - start.x;
            if (
              Math.abs(dx) > 40 &&
              Math.abs(dx) > Math.abs(end.clientY - start.y) * 1.5
            )
              move(dx < 0 ? right : -right);
          }}
          onKeyDown={(e) => {
            if (e.altKey || e.ctrlKey || e.metaKey) return;
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              move(e.key === "ArrowRight" ? right : -right);
            }
          }}
        >
          <div className={styles.glow} />
          <div className={styles.paper} />
          <div className={styles.copy}>
            <p id="feedback-preview">{preview}</p>
            <blockquote aria-live="polite" aria-atomic="true">
              <span className="sr-only">
                {index + 1} / {items.length} — {current.author}, {current.role}
                .{" "}
              </span>
              {items.map((item, i) => (
                <span key={item.author} aria-hidden={index !== i}>
                  {item.quote}
                </span>
              ))}
            </blockquote>
          </div>
          <div className={styles.footer}>
            <div className={styles.people}>
              {items.map((item, i) => (
                <div
                  className={styles.person}
                  key={item.author}
                  aria-hidden={index !== i}
                >
                  <span className={styles.stars} aria-hidden="true" />
                  <strong>{item.author}</strong>
                  <span>{item.role}</span>
                </div>
              ))}
            </div>
            <div className={styles.controls}>
              <button
                type="button"
                aria-label={prevLabel}
                onClick={() => move(-1)}
              />
              <button
                type="button"
                aria-label={nextLabel}
                onClick={() => move(1)}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
