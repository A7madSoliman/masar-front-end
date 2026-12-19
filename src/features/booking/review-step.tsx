import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { AppMessages } from "@/lib/i18n/messages";
import type { AppLocale } from "@/lib/i18n/routing";
import { formatIllustrativeUsd } from "./format";
import type { RevalidationState } from "./journey";

type Labels = AppMessages["deferred"]["booking"]["journey"];

export function ReviewStep({
  labels: l,
  locale,
  revalidation,
  holdCreating,
  onRetry,
  onAcceptPriceChange,
  onCreateHold,
  onChangeVehicle,
  onBack,
}: {
  labels: Labels;
  locale: AppLocale;
  revalidation: RevalidationState;
  holdCreating: boolean;
  onRetry: () => void;
  onAcceptPriceChange: (accepted: boolean) => void;
  onCreateHold: () => void;
  onChangeVehicle: () => void;
  onBack: () => void;
}) {
  if (revalidation.status === "idle" || revalidation.status === "loading") {
    return (
      <div className="space-y-4">
        <Alert variant="info">
          <AlertTitle>{l.revalidatingTitle}</AlertTitle>
          <AlertDescription>{l.revalidatingBody}</AlertDescription>
        </Alert>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={onBack}>
            {l.back}
          </Button>
          <Button
            type="button"
            disabled
            loading
            loadingLabel={l.revalidatingCta}
          >
            {l.revalidatingCta}
          </Button>
        </div>
      </div>
    );
  }

  if (revalidation.status === "unavailable") {
    return (
      <div className="space-y-4">
        <Alert variant="warning">
          <AlertTitle>{l.unavailableTitle}</AlertTitle>
          <AlertDescription>{l.unavailableBody}</AlertDescription>
        </Alert>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={onBack}>
            {l.back}
          </Button>
          <Button type="button" onClick={onChangeVehicle}>
            {l.changeVehicle}
          </Button>
        </div>
      </div>
    );
  }

  if (revalidation.status === "error") {
    return (
      <div className="space-y-4">
        <Alert variant="danger">
          <AlertTitle>{l.reviewErrorTitle}</AlertTitle>
          <AlertDescription>{l.reviewErrorBody}</AlertDescription>
        </Alert>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={onBack}>
            {l.back}
          </Button>
          <Button type="button" onClick={onRetry}>
            {l.retry}
          </Button>
        </div>
      </div>
    );
  }

  if (revalidation.status === "priceChanged") {
    const increased =
      revalidation.updatedQuote.amount > revalidation.previousQuote.amount;
    return (
      <div className="space-y-4">
        <Alert variant={increased ? "warning" : "info"}>
          <AlertTitle>
            {increased ? l.priceIncreasedTitle : l.priceDecreasedTitle}
          </AlertTitle>
          <AlertDescription>
            {increased ? l.priceIncreasedBody : l.priceDecreasedBody}
          </AlertDescription>
        </Alert>
        <dl className="grid gap-3 rounded-xl border border-border p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-foreground-muted">{l.previousTotal}</dt>
            <dd>
              <bdi>
                {formatIllustrativeUsd(
                  revalidation.previousQuote.amount,
                  locale,
                )}
              </bdi>
            </dd>
          </div>
          <div>
            <dt className="text-foreground-muted">{l.updatedTotal}</dt>
            <dd className="font-semibold text-brand-primary">
              <bdi>
                {formatIllustrativeUsd(
                  revalidation.updatedQuote.amount,
                  locale,
                )}
              </bdi>
            </dd>
          </div>
        </dl>
        {increased && (
          <Checkbox
            id="accept-price-change"
            label={l.acceptPriceChange}
            checked={revalidation.accepted}
            disabled={holdCreating}
            onChange={(event) => onAcceptPriceChange(event.target.checked)}
          />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={holdCreating}
            onClick={onBack}
          >
            {l.back}
          </Button>
          <Button
            type="button"
            disabled={holdCreating || (increased && !revalidation.accepted)}
            loading={holdCreating}
            loadingLabel={l.creatingHold}
            onClick={onCreateHold}
          >
            {l.createHold}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Alert variant="success">
        <AlertTitle>{l.revalidationReadyTitle}</AlertTitle>
        <AlertDescription>{l.revalidationReadyBody}</AlertDescription>
      </Alert>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={holdCreating}
          onClick={onBack}
        >
          {l.back}
        </Button>
        <Button
          type="button"
          disabled={holdCreating}
          loading={holdCreating}
          loadingLabel={l.creatingHold}
          onClick={onCreateHold}
        >
          {l.createHold}
        </Button>
      </div>
    </div>
  );
}
