"use client";

import type { Route } from "next";
import { Building2, MailCheck, UserRound } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AppMessages } from "@/lib/i18n/messages";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

type NoAccessLabels = AppMessages["dashboard"]["shell"]["noAccess"];

/**
 * Calm workspace state rendered when an authenticated Single Identity user has
 * zero active corporate memberships (non-member, pending invite, or disabled).
 * Issues zero `/api/v1/corporate/*` requests.
 */
export function NoCorporateAccessState({ labels }: { labels: NoAccessLabels }) {
  return (
    <Card
      surface="light"
      padding="md"
      data-corporate-no-access
      className="mx-auto max-w-xl rounded-[12px] border-border text-start shadow-[var(--shadow-card)]"
    >
      <CardHeader className="gap-2">
        <span
          aria-hidden="true"
          className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-link"
        >
          <Building2 className="size-6" />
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
          href={"/dashboard/accept-invite" as Route}
          data-no-access-accept-invite
          className={cn(
            buttonVariants({ variant: "primary", size: "md", shape: "pill" }),
            "min-h-12 w-full sm:w-auto",
          )}
        >
          <MailCheck aria-hidden="true" className="size-4" />
          <span>{labels.acceptInvite}</span>
        </Link>
        <Link
          href="/account"
          data-no-access-personal-account
          className={cn(
            buttonVariants({ variant: "outline", size: "md", shape: "pill" }),
            "min-h-12 w-full sm:w-auto",
          )}
        >
          <UserRound aria-hidden="true" className="size-4" />
          <span>{labels.personalAccount}</span>
        </Link>
      </CardFooter>
    </Card>
  );
}
