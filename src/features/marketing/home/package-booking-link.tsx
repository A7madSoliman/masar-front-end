"use client";

import type { ReactNode } from "react";
import { stageBookingHandoff, type PackageId } from "@/features/booking";
import { Link } from "@/lib/i18n/navigation";

export function PackageBookingLink({
  packageId,
  className,
  children,
}: {
  packageId: PackageId;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href="/booking"
      className={className}
      onClick={() => stageBookingHandoff({ kind: "package", packageId })}
    >
      {children}
    </Link>
  );
}
