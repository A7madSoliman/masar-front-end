import type { ReactNode } from "react";
import { ReceiptText } from "lucide-react";

export function AccountEmptyState({
  icon = <ReceiptText aria-hidden="true" className="size-6" />,
  title,
  description,
  action,
  marker,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  marker?: string;
}) {
  return (
    <div
      data-account-empty={marker ?? "true"}
      className="flex flex-col items-center gap-2 px-6 py-12 text-center"
    >
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-link">
        {icon}
      </span>
      <p className="masar-heading-sm text-foreground-strong">{title}</p>
      <p className="max-w-md text-sm text-foreground-muted">{description}</p>
      {action}
    </div>
  );
}
