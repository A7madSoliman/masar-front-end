import type { LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface KpiItem {
  key: string;
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
}

function KpiCard({ item }: { item: KpiItem }) {
  const Icon = item.icon;
  return (
    <li
      data-kpi-card={item.key}
      className="relative overflow-hidden rounded-[12px] border-2 border-workspace-gold bg-[linear-gradient(160deg,var(--color-workspace-kpi-start)_0%,var(--color-workspace-kpi-end)_100%)] p-4 shadow-[0_1px_2px_rgb(0_0_0/0.08)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-workspace-gold-soft">
            {item.label}
          </p>
          <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
            <bdi dir="ltr">{item.value}</bdi>
          </p>
          {item.hint ? (
            <p className="mt-1 text-xs text-white/60">{item.hint}</p>
          ) : null}
        </div>
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-workspace-gold-soft/30 bg-workspace-gold-soft/10 text-workspace-gold-soft">
          <Icon aria-hidden="true" className="size-5" />
        </span>
      </div>
    </li>
  );
}

export function KpiGrid({
  items,
  label,
  className,
}: {
  items: readonly KpiItem[];
  label: string;
  className?: string;
}) {
  return (
    <ul
      aria-label={label}
      className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2", className)}
    >
      {items.map((item) => (
        <KpiCard key={item.key} item={item} />
      ))}
    </ul>
  );
}

export function KpiGridSkeleton({ count }: { count: number }) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 sm:grid-cols-2",
        count === 3 ? "xl:grid-cols-3" : "xl:grid-cols-4",
      )}
    >
      {Array.from({ length: count }, (_, index) => (
        <Skeleton
          key={index}
          className="h-[120px] rounded-[12px] bg-foreground/10"
        />
      ))}
    </div>
  );
}
