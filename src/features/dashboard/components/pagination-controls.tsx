"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AppLocale } from "@/lib/i18n/routing";
import { fillTemplate, formatCount } from "../model/format";
import type { CorporatePagination } from "../model/types";

export interface PaginationLabels {
  label: string;
  previous: string;
  next: string;
  pageOf: string;
}

export function PaginationControls({
  pagination,
  labels,
  locale,
  onPageChange,
  marker = "corporate",
}: {
  pagination: CorporatePagination;
  labels: PaginationLabels;
  locale: AppLocale;
  onPageChange: (nextPage: number) => void;
  marker?: string;
}) {
  if (pagination.totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label={labels.label}
      data-workspace-pagination={marker}
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-4 py-3 sm:px-5"
    >
      <p
        data-pagination-indicator={marker}
        className="text-xs font-medium text-foreground-muted tabular-nums"
      >
        {fillTemplate(labels.pageOf, {
          page: formatCount(pagination.page, locale),
          totalPages: formatCount(pagination.totalPages, locale),
        })}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          shape="pill"
          data-pagination-prev={marker}
          disabled={pagination.page <= 1}
          onClick={() => onPageChange(pagination.page - 1)}
          className="min-h-11 px-3.5 text-xs"
        >
          <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
          <span>{labels.previous}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          shape="pill"
          data-pagination-next={marker}
          disabled={pagination.page >= pagination.totalPages}
          onClick={() => onPageChange(pagination.page + 1)}
          className="min-h-11 px-3.5 text-xs"
        >
          <span>{labels.next}</span>
          <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </Button>
      </div>
    </nav>
  );
}
