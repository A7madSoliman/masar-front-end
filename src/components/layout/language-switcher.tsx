"use client";

import { useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import { Suspense, useSyncExternalStore } from "react";
import { getPathname, usePathname } from "@/lib/i18n/navigation";
import { LOCALE_NATIVE_LABELS, routing } from "@/lib/i18n/routing";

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
      <ul className="flex flex-wrap items-center gap-3">
        {routing.locales.map((locale) => (
          <li key={locale}>
            {/* A document navigation lets the proxy persist the HttpOnly cookie. */}
            <a
              href={getPathname({ locale, href: pathname }) + suffix}
              lang={locale}
              dir="auto"
              hrefLang={locale}
              aria-current={locale === activeLocale ? "page" : undefined}
              className="aria-[current=page]:underline"
            >
              {LOCALE_NATIVE_LABELS[locale]}
            </a>
          </li>
        ))}
      </ul>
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
