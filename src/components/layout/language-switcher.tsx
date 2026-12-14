"use client";

import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Suspense } from "react";
import { Link, usePathname } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/i18n/routing";
import { LOCALE_NATIVE_LABELS, routing } from "@/lib/i18n/routing";

type SearchQuery = Record<string, string | string[]>;

function buildQueryFromSearchParams(
  searchParams: ReturnType<typeof useSearchParams>,
): SearchQuery {
  const query: SearchQuery = {};

  for (const key of new Set(searchParams.keys())) {
    const values = searchParams.getAll(key);
    if (values.length === 1) {
      const [first] = values;
      if (first !== undefined) {
        query[key] = first;
      }
    } else if (values.length > 1) {
      query[key] = values;
    }
  }

  return query;
}

function LanguageSwitcherList({
  pathname,
  query,
}: {
  pathname: string;
  query?: SearchQuery;
}) {
  const activeLocale = useLocale();
  const t = useTranslations("languageSwitcher");
  const hasQuery = query !== undefined && Object.keys(query).length > 0;

  return (
    <nav aria-label={t("label")}>
      <ul className="flex flex-wrap items-center gap-3">
        {routing.locales.map((targetLocale: AppLocale) => {
          const isActive = targetLocale === activeLocale;
          const href = hasQuery ? { pathname, query } : pathname;

          return (
            <li key={targetLocale}>
              <Link
                href={href}
                locale={targetLocale}
                lang={targetLocale}
                hrefLang={targetLocale}
                aria-current={isActive ? "page" : undefined}
              >
                {LOCALE_NATIVE_LABELS[targetLocale]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function LanguageSwitcherWithSearchParams() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = buildQueryFromSearchParams(searchParams);

  return <LanguageSwitcherList pathname={pathname} query={query} />;
}

function LanguageSwitcherFallback() {
  const pathname = usePathname();

  return <LanguageSwitcherList pathname={pathname} />;
}

export function LanguageSwitcher() {
  return (
    <Suspense fallback={<LanguageSwitcherFallback />}>
      <LanguageSwitcherWithSearchParams />
    </Suspense>
  );
}
