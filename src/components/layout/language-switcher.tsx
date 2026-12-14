"use client";

import { useSearchParams } from "next/navigation";
import { Globe } from "lucide-react";
import { useLocale } from "next-intl";
import { Suspense, useSyncExternalStore } from "react";
import { getPathname, usePathname } from "@/lib/i18n/navigation";
import { LOCALE_NATIVE_LABELS, routing } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function LanguageLinks({
  label,
  suffix = "",
}: {
  label: string;
  suffix?: string;
}) {
  const activeLocale = useLocale();
  const pathname = usePathname();

  return (
    <nav aria-label={label}>
      <div className="inline-flex flex-wrap items-center gap-1 rounded-[var(--radius-pill)] border border-border-gold bg-surface/90 p-1">
        <span
          aria-hidden="true"
          className="inline-flex size-8 items-center justify-center text-brand-primary"
        >
          <Globe className="size-4" />
        </span>
        <ul className="flex flex-wrap items-center gap-1">
          {routing.locales.map((locale) => {
            const isCurrent = locale === activeLocale;
            return (
              <li key={locale}>
                {/* A document navigation lets the proxy persist the HttpOnly cookie. */}
                <a
                  href={getPathname({ locale, href: pathname }) + suffix}
                  lang={locale}
                  dir="auto"
                  hrefLang={locale}
                  aria-current={isCurrent ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-9 items-center rounded-[var(--radius-pill)] px-3 py-1.5 text-sm transition-[background-color,color] duration-[var(--duration-fast)] ease-[var(--ease-standard)]",
                    locale === "ar"
                      ? "font-(family-name:--font-arabic)"
                      : "font-(family-name:--font-sans-latin)",
                    "text-foreground-muted hover:bg-foreground/10 hover:text-foreground",
                    "aria-[current=page]:bg-brand-secondary aria-[current=page]:font-semibold aria-[current=page]:text-brand-ink aria-[current=page]:hover:bg-brand-hover",
                  )}
                >
                  {LOCALE_NATIVE_LABELS[locale]}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

function LanguageLinksWithState({ label }: { label: string }) {
  const query = useSearchParams().toString();
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => "",
  );
  return (
    <LanguageLinks label={label} suffix={(query ? `?${query}` : "") + hash} />
  );
}

export function LanguageSwitcher({ label }: { label: string }) {
  return (
    <Suspense fallback={<LanguageLinks label={label} />}>
      <LanguageLinksWithState label={label} />
    </Suspense>
  );
}
