import { CarFront, LayoutDashboard, ShieldAlert } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

export interface AdminRestrictedLabels {
  title: string;
  description: string;
  note: string;
  backToOverview: string;
  viewTrips: string;
}

export type AdminRestrictedScope = "expenses" | "members";

/**
 * Synchronous restricted-access card rendered whenever the simulated role is
 * not a corporate admin. It reveals no financial, tax, roster or trip data.
 */
export function AdminRestrictedState({
  labels,
  scope,
}: {
  labels: AdminRestrictedLabels;
  scope: AdminRestrictedScope;
}) {
  return (
    <Card
      surface="light"
      padding="md"
      data-admin-restricted={scope}
      data-expenses-restricted={scope === "expenses" ? "true" : undefined}
      data-members-restricted={scope === "members" ? "true" : undefined}
      className="mx-auto max-w-xl rounded-[12px] border-border text-start shadow-[var(--shadow-card)]"
    >
      <CardHeader className="gap-2">
        <span
          aria-hidden="true"
          className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-link"
        >
          <ShieldAlert className="size-6" />
        </span>
        <CardTitle as="h1" className="masar-heading-md">
          {labels.title}
        </CardTitle>
        <CardDescription className="masar-body">
          {labels.description}
        </CardDescription>
      </CardHeader>

      <p className="mt-4 rounded-[10px] border border-border/70 bg-surface-field/70 p-3 text-xs leading-relaxed text-foreground-muted">
        {labels.note}
      </p>

      <CardFooter className="flex-col items-stretch gap-2 pt-5 sm:flex-row sm:items-center">
        <Link
          href="/dashboard"
          className={cn(
            buttonVariants({ variant: "primary", size: "md", shape: "pill" }),
            "min-h-12 w-full sm:w-auto",
          )}
        >
          <LayoutDashboard aria-hidden="true" className="size-4" />
          <span>{labels.backToOverview}</span>
        </Link>
        <Link
          href="/dashboard/trips"
          className={cn(
            buttonVariants({ variant: "outline", size: "md", shape: "pill" }),
            "min-h-12 w-full sm:w-auto",
          )}
        >
          <CarFront aria-hidden="true" className="size-4" />
          <span>{labels.viewTrips}</span>
        </Link>
      </CardFooter>
    </Card>
  );
}
