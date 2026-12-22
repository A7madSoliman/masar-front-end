import { Archive, CalendarClock, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AppMessages } from "@/lib/i18n/messages";
import type { ExpenseStatementCycle, PaymentStatus } from "../model/types";

type BadgeSurface = "light" | "dark";

export function PaidOnlineBadge({
  labels,
  surface = "light",
}: {
  labels: Record<PaymentStatus, string>;
  surface?: BadgeSurface;
}) {
  return (
    <Badge
      variant="success"
      surface={surface}
      icon={<CheckCircle2 className="size-3.5" />}
    >
      {labels.paid}
    </Badge>
  );
}

export function StatementCycleBadge({
  cycle,
  labels,
  surface = "light",
}: {
  cycle: ExpenseStatementCycle;
  labels: AppMessages["dashboard"]["expenses"]["cycle"];
  surface?: BadgeSurface;
}) {
  const Icon = cycle === "current" ? CalendarClock : Archive;
  return (
    <Badge
      variant={cycle === "current" ? "brand" : "neutral"}
      surface={surface}
      icon={<Icon className="size-3.5" />}
    >
      {labels[cycle]}
    </Badge>
  );
}
