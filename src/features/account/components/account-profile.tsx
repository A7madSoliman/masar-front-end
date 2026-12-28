"use client";

import { RotateCcw } from "lucide-react";
import type { AuthLabels } from "@/features/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { AppMessages } from "@/lib/i18n/messages";
import { useAccountProfile } from "./account-profile-context";
import { ProfileInformationCard } from "./profile-information-card";
import { AccountSecurityCard } from "./account-security-card";

type AccountLabels = AppMessages["account"];
type ProfileLabels = AccountLabels["profile"];
export type AccountProfilePasswordLabels = Pick<AuthLabels, "show" | "hide"> & {
  errors?: Pick<AuthLabels["errors"], "signOutFailed">;
};
export type AccountProfileLabels = Pick<AccountLabels, "profile">;

export type AccountProfileData =
  { status: "loading" } | { status: "error" } | { status: "ready" };

export interface AccountProfileProps {
  labels: AccountProfileLabels;
  passwordLabels: AccountProfilePasswordLabels;
  data?: AccountProfileData;
}

const CARD_CLASS_NAME =
  "overflow-hidden rounded-[12px] border-border shadow-[var(--shadow-card)]";

function ProfileHeader({ labels }: { labels: ProfileLabels }) {
  return (
    <header data-account-profile-header className="space-y-2">
      <p className="text-xs font-semibold tracking-[0.14em] text-brand-link uppercase">
        {labels.eyebrow}
      </p>
      <h1 className="masar-heading-md text-foreground-strong">
        {labels.title}
      </h1>
      <p className="max-w-2xl text-sm text-foreground-muted">
        {labels.description}
      </p>
    </header>
  );
}

function ProfileLoading({ labels }: { labels: ProfileLabels }) {
  return (
    <div data-account-profile-screen className="space-y-5">
      <ProfileHeader labels={labels} />
      <div aria-busy="true" className="space-y-5">
        <p role="status" className="sr-only">
          {labels.loading}
        </p>
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {Array.from({ length: 2 }, (_, index) => (
            <Card
              key={index}
              surface="light"
              padding="none"
              className={CARD_CLASS_NAME}
            >
              <div className="space-y-3 p-4 sm:p-5">
                <Skeleton className="size-11 rounded-full" />
                <Skeleton className="h-6 w-44" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-12 w-full rounded-[var(--radius-pill)]" />
                <Skeleton className="h-12 w-full rounded-[var(--radius-pill)]" />
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProfileError({
  labels,
  onRetry,
}: {
  labels: ProfileLabels;
  onRetry?: () => void;
}) {
  return (
    <div data-account-profile-screen className="space-y-5">
      <ProfileHeader labels={labels} />
      <Card surface="light" padding="none" className={CARD_CLASS_NAME}>
        <div className="space-y-4 p-4 sm:p-5">
          <Alert variant="danger" surface="light">
            <AlertTitle>{labels.errorTitle}</AlertTitle>
            <AlertDescription>{labels.errorDescription}</AlertDescription>
          </Alert>
          {onRetry ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              shape="pill"
              data-account-profile-retry
              onClick={onRetry}
              className="min-h-11"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span>{labels.retry}</span>
            </Button>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

/**
 * Personal profile and account security view backed by
 * `GET/PATCH /api/v1/account/profile` and `POST /api/v1/account/change-password`.
 */
export function AccountProfile({
  labels,
  passwordLabels,
  data,
}: AccountProfileProps) {
  const { profile, status, refreshProfile } = useAccountProfile();
  const effectiveStatus = data?.status ?? status;

  if (effectiveStatus === "loading") {
    return <ProfileLoading labels={labels.profile} />;
  }

  if (effectiveStatus === "error" || !profile) {
    return (
      <ProfileError
        labels={labels.profile}
        onRetry={data === undefined ? () => void refreshProfile() : undefined}
      />
    );
  }

  return (
    <div data-account-profile className="space-y-5">
      <ProfileHeader labels={labels.profile} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <ProfileInformationCard
          key={profile.id}
          profile={profile}
          labels={labels.profile}
        />
        <AccountSecurityCard
          profile={profile}
          labels={labels.profile}
          passwordLabels={passwordLabels}
        />
      </div>
    </div>
  );
}
