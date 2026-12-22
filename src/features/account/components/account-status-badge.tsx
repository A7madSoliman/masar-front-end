import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AppMessages } from "@/lib/i18n/messages";
import type {
  PersonalBookingStatus,
  PersonalPaymentStatus,
} from "../model/types";

type BadgeSurface = "light" | "dark";

const STATUS_VARIANTS = {
  booked: "info",
  inProgress: "warning",
  completed: "success",
  cancelled: "danger",
} as const;

/** Lifecycle status badge kept separate from the prepaid payment badge. */
export function AccountBookingStatusBadge({
  status,
  labels,
  surface = "light",
}: {
  status: PersonalBookingStatus;
  labels: AppMessages["account"]["status"];
  surface?: BadgeSurface;
}) {
  return (
    <Badge variant={STATUS_VARIANTS[status]} surface={surface}>
      {labels[status]}
    </Badge>
  );
}

export function AccountPaidOnlineBadge({
  labels,
  surface = "light",
}: {
  labels: Record<PersonalPaymentStatus, string>;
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
