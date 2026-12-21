"use client";
import { useEffect, useRef, type ReactNode } from "react";
export function CorporateReveal({
  children,
  className,
}: {
  children: ReactNode;
  className: string | undefined;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        node.dataset.enter = "";
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
