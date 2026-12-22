import { Badge } from "@/components/ui/badge";
import type { AppMessages } from "@/lib/i18n/messages";
import type { TripLifecycleStatus } from "../model/types";

type StatusLabels = AppMessages["dashboard"]["overview"]["status"];

const STATUS_VARIANTS = {
  booked: "info",
  inProgress: "warning",
  completed: "success",
  cancelled: "danger",
} as const;

export function TripStatusBadge({
  status,
  labels,
}: {
  status: TripLifecycleStatus;
  labels: StatusLabels;
}) {
  return (
    <Badge variant={STATUS_VARIANTS[status]} surface="light">
      {labels[status]}
    </Badge>
  );
}
