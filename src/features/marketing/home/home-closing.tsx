"use client";

import { useEffect, useRef } from "react";
import { BrandMark } from "@/components/layout/brand-mark";
import { Link } from "@/lib/i18n/navigation";
import styles from "./home-closing.module.css";

export function HomeClosing({
  brand,
  title,
  action,
  desktopCorporateAction,
  desktopCorporateHref = "/corporate",
}: {
  brand: string;
  title: string;
  action: string;
  desktopCorporateAction?: string;
  desktopCorporateHref?:
    "/corporate" | { pathname: "/contact"; query: { topic: "corporate" } };
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = panel.current;
    if (!node || !window.IntersectionObserver) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      if (!reduced.matches && !node.matches(":focus-within"))
        node.dataset.enter = "";
    });
    const stop = () => {
      observer.disconnect();
      delete node.dataset.enter;
    };
    observer.observe(node);
    node.addEventListener("focusin", stop);
    reduced.addEventListener("change", stop);
    return () => {
      stop();
      node.removeEventListener("focusin", stop);
      reduced.removeEventListener("change", stop);
    };
  }, []);
  return (
    <section className={styles.section} aria-labelledby="closing-title">
      <div ref={panel} className={styles.panel}>
        <div className={styles.scene} aria-hidden="true">
          <div className={styles.photo} />
        </div>
        <BrandMark brand={brand} className={styles.brand} />
        <h2 id="closing-title">{title}</h2>
        <Link
          href="/booking"
          className={
            desktopCorporateAction
              ? `${styles.glass} inline-flex lg:hidden`
              : `${styles.glass} inline-flex`
          }
        >
          <span className="primary-cta">{action}</span>
        </Link>
        {desktopCorporateAction && (
          <Link
            href={desktopCorporateHref}
            className={`${styles.glass} hidden lg:inline-flex`}
          >
            <span className="primary-cta">{desktopCorporateAction}</span>
          </Link>
        )}
      </div>
    </section>
  );
}
