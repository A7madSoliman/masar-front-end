"use client";

import type { NavLinkItem } from "@/components/layout/nav-config";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

export interface SiteNavLinksProps {
  items: ReadonlyArray<NavLinkItem>;
  navLabel: string;
  orientation?: "horizontal" | "vertical";
  onNavigate?: () => void;
}

/**
 * Primary marketing navigation list highlighting the active route with gold underline + text.
 */
export function SiteNavLinks({
  items,
  navLabel,
  orientation = "horizontal",
  onNavigate,
}: SiteNavLinksProps) {
  const pathname = usePathname();

  return (
    <nav aria-label={navLabel}>
      <ul
        className={cn(
          orientation === "horizontal"
            ? "flex items-center gap-5 2xl:gap-7"
            : "flex flex-col gap-1",
        )}
      >
        {items.map((item) => {
          const isCurrent =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={isCurrent ? "page" : undefined}
                onClick={onNavigate}
                className={cn(
                  "inline-flex items-center whitespace-nowrap text-sm font-medium transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)]",
                  orientation === "horizontal"
                    ? "min-h-11 border-b-2 border-transparent py-2 text-foreground/90 hover:text-brand-primary aria-[current=page]:border-brand-secondary aria-[current=page]:font-semibold aria-[current=page]:text-brand-primary"
                    : "min-h-11 w-full rounded-[var(--radius-xs)] border-s-2 border-transparent px-3 py-2 text-base text-foreground/90 hover:bg-foreground/10 hover:text-brand-primary aria-[current=page]:border-brand-secondary aria-[current=page]:bg-brand-primary/10 aria-[current=page]:font-semibold aria-[current=page]:text-brand-primary",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
