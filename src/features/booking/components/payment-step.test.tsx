// @vitest-environment jsdom

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ar from "../../../../messages/ar.json";
import en from "../../../../messages/en.json";
import fr from "../../../../messages/fr.json";
import { PaymentStep } from "./payment-step";
import type { JourneyHold, PaymentStatus } from "../model/journey";

const l = en.deferred.booking.journey;
const start = new Date("2026-12-19T12:00:00.000Z").getTime();

function makeHold(overrides: Partial<JourneyHold> = {}): JourneyHold {
  return {
    status: "active",
    holdId: "HLD-000001",
    quote: {
      classId: "executive-sedan",
      amount: 120,
      currency: "USD",
      pricingKind: "customQuote",
    },
    expiresAt: start + 120_000,
    ...overrides,
  };
}

function setup({
  hold = makeHold(),
  payment = "idle",
  renewing = false,
  labels = l,
  serverCardLast4Error = null,
}: {
  hold?: JourneyHold;
  payment?: PaymentStatus;
  renewing?: boolean;
  labels?: typeof l;
  serverCardLast4Error?: string | null;
} = {}) {
  const props = {
    labels,
    hold,
    payment,
    renewing,
    serverCardLast4Error,
    onPay: vi.fn(),
    onExpireNow: vi.fn(),
    onRenew: vi.fn(),
    onBack: vi.fn(),
  };
  const result = render(<PaymentStep {...props} />);
  return { ...props, ...result };
}

describe("PaymentStep", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(start);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("computes remaining time from expiresAt even across timer throttling", () => {
    setup();
    expect(screen.getByText(l.simulationCheckoutNotice)).toBeVisible();
    expect(screen.getByText(l.holdActiveLabel)).toBeVisible();
    expect(screen.getByRole("timer")).toHaveTextContent("02:00");
    expect(screen.queryByText(l.lowTimeWarning)).not.toBeInTheDocument();

    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("timer")).toHaveTextContent("01:59");

    // Simulate a throttled background tab: wall time moves without steady ticks.
    vi.setSystemTime(start + 61_000);
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("timer")).toHaveTextContent("00:58");
    expect(screen.getByText(l.lowTimeWarning)).toBeVisible();
  });

  it("shows the low-time warning inside the final minute", () => {
    setup({ hold: makeHold({ expiresAt: start + 30_000 }) });
    expect(screen.getByRole("timer")).toHaveTextContent("00:30");
    expect(screen.getByText(l.lowTimeWarning)).toBeVisible();
  });

  it("offers clearly labeled simulation outcomes and passes the chosen outcome and safe card metadata", () => {
    const props = setup();
    expect(
      screen.getByRole("button", { name: l.paymentSuccessOption }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Mastercard" }));
    fireEvent.change(document.getElementById("card-last4")!, {
      target: { value: "5555" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: l.paymentFailureOption }),
    );
    expect(
      screen.getByRole("button", { name: l.paymentFailureOption }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: l.payNow }));
    expect(props.onPay).toHaveBeenCalledWith("failure", {
      type: "card",
      brand: "mastercard",
      last4: "5555",
    });

    fireEvent.click(
      screen.getByRole("button", { name: l.paymentCancellationOption }),
    );
    fireEvent.click(screen.getByRole("button", { name: l.payNow }));
    expect(props.onPay).toHaveBeenLastCalledWith("cancellation", {
      type: "card",
      brand: "mastercard",
      last4: "5555",
    });

    fireEvent.click(screen.getByRole("button", { name: l.expireHoldNow }));
    expect(props.onExpireNow).toHaveBeenCalledTimes(1);
  });

  it("keeps the sandbox 4242 prefill, validates cards inline, blocks invalid submission, and submits the entered 4 digits verbatim", () => {
    const props = setup();
    const input = document.getElementById("card-last4") as HTMLInputElement;
    expect(input).toHaveValue("4242");
    expect(
      screen.queryByText(l.errors.cardLast4Invalid),
    ).not.toBeInTheDocument();

    for (const invalid of ["12ab", "12", ""]) {
      fireEvent.change(input, { target: { value: invalid } });
      expect(input).toHaveValue(invalid);
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByText(l.errors.cardLast4Invalid)).toBeVisible();

      input.blur();
      fireEvent.click(screen.getByRole("button", { name: l.payNow }));
      expect(props.onPay).not.toHaveBeenCalled();
      expect(input).toHaveFocus();
    }

    fireEvent.change(input, { target: { value: "5555" } });
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(
      screen.queryByText(l.errors.cardLast4Invalid),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: l.payNow }));
    expect(props.onPay).toHaveBeenCalledTimes(1);
    expect(props.onPay).toHaveBeenCalledWith("success", {
      type: "card",
      brand: "visa",
      last4: "5555",
    });
  });

  it("shows invalid-card errors on blur and renders localized inline errors in Arabic and French", () => {
    for (const [labels] of [
      [ar.deferred.booking.journey],
      [fr.deferred.booking.journey],
    ] as const) {
      const view = render(
        <PaymentStep
          labels={labels}
          hold={makeHold()}
          payment="idle"
          renewing={false}
          onPay={vi.fn()}
          onExpireNow={vi.fn()}
          onRenew={vi.fn()}
          onBack={vi.fn()}
        />,
      );
      const input = view.container.querySelector(
        "#card-last4",
      ) as HTMLInputElement;
      fireEvent.change(input, { target: { value: "12" } });
      fireEvent.blur(input);
      expect(view.getByText(labels.errors.cardLast4Invalid)).toBeVisible();
      expect(input).toHaveAttribute("aria-invalid", "true");
      view.unmount();
    }
  });

  it("renders a backend last4 field error inline without fabricating a value", () => {
    setup({ serverCardLast4Error: l.errors.cardLast4Invalid });
    const input = document.getElementById("card-last4") as HTMLInputElement;
    expect(input).toHaveValue("4242");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(l.errors.cardLast4Invalid)).toBeVisible();
  });

  it("locks pay, back, outcome and expiry controls while processing and ignores countdown expiry", () => {
    const props = setup({
      hold: makeHold({ expiresAt: start + 1000 }),
      payment: "processing",
    });
    expect(
      screen.getAllByText(l.paymentProcessingTitle).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(l.paymentProcessingBody)).toBeVisible();
    expect(
      screen.getByRole("button", { name: l.paymentProcessingTitle }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: l.back })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: l.paymentSuccessOption }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: l.expireHoldNow }),
    ).toBeDisabled();

    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole("timer")).toHaveTextContent("00:00");
    expect(props.onExpireNow).not.toHaveBeenCalled();
  });

  it("keeps active controls for retry after failure and cancellation", () => {
    const props = setup({ payment: "failed" });
    expect(screen.getByText(l.paymentFailedTitle)).toBeVisible();
    expect(screen.getByText(l.paymentFailedBody)).toBeVisible();
    expect(screen.getByText(l.holdActiveLabel)).toBeVisible();
    const retry = screen.getByRole("button", { name: l.retryPayment });
    expect(retry).toBeEnabled();
    fireEvent.click(retry);
    expect(props.onPay).toHaveBeenCalledWith("success", {
      type: "card",
      brand: "visa",
      last4: "4242",
    });

    props.rerender(
      <PaymentStep
        {...props}
        payment="failed"
        errorMessage={l.errors.paymentFailed}
      />,
    );
    expect(screen.getByText(l.errors.paymentFailed)).toBeVisible();

    props.rerender(<PaymentStep {...props} payment="cancelled" />);
    expect(screen.getByText(l.paymentCancelledTitle)).toBeVisible();
    expect(screen.getByText(l.paymentCancelledBody)).toBeVisible();
    expect(screen.getByRole("button", { name: l.retryPayment })).toBeEnabled();
    expect(props.onExpireNow).not.toHaveBeenCalled();
  });

  it("stays on the expired step with pay disabled and renewal available", () => {
    const props = setup({ hold: makeHold({ status: "expired" }) });
    expect(screen.getByText(l.holdExpiredBody)).toBeVisible();
    expect(screen.getByRole("button", { name: l.payNow })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: l.expireHoldNow }),
    ).toBeDisabled();
    const renew = screen.getByRole("button", { name: l.renewHold });
    expect(renew).toBeEnabled();
    fireEvent.click(renew);
    expect(props.onRenew).toHaveBeenCalledTimes(1);
    expect(props.onBack).toHaveBeenCalledTimes(0);
    fireEvent.click(screen.getByRole("button", { name: l.back }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
    expect(props.onExpireNow).not.toHaveBeenCalled();
  });

  it("locks renewal and payment controls while renewing a hold", () => {
    const props = setup({
      hold: makeHold({ status: "expired" }),
      renewing: true,
    });
    expect(screen.getByRole("button", { name: l.renewingHold })).toBeDisabled();
    expect(screen.getByRole("button", { name: l.payNow })).toBeDisabled();
    expect(screen.getByRole("button", { name: l.back })).toBeDisabled();
    expect(props.onRenew).not.toHaveBeenCalled();
  });

  it("locks controls and shows Check payment status for transient pending outcomes", () => {
    const onCheckStatus = vi.fn();
    render(
      <PaymentStep
        labels={l}
        hold={makeHold()}
        payment="pending"
        errorMessage={l.errors.paymentGatewayUnavailable}
        renewing={false}
        onPay={vi.fn()}
        onCheckStatus={onCheckStatus}
        onExpireNow={vi.fn()}
        onRenew={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    expect(screen.getByText(l.paymentPendingTitle)).toBeVisible();
    expect(screen.getByText(l.errors.paymentGatewayUnavailable)).toBeVisible();
    expect(screen.getByRole("button", { name: l.back })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: l.expireHoldNow }),
    ).toBeDisabled();
    const checkBtn = screen.getByRole("button", { name: l.checkPaymentStatus });
    expect(checkBtn).toBeEnabled();
    fireEvent.click(checkBtn);
    expect(onCheckStatus).toHaveBeenCalledTimes(1);
  });

  it("disables Pay and hides Renew hold for non-retryable reconciliationPending outcomes", () => {
    render(
      <PaymentStep
        labels={l}
        hold={makeHold()}
        payment="reconciliationPending"
        errorMessage={l.errors.paymentReconciliationPending}
        renewing={false}
        onPay={vi.fn()}
        onExpireNow={vi.fn()}
        onRenew={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    expect(screen.getByText(l.paymentReconciliationTitle)).toBeVisible();
    expect(
      screen.getByText(l.errors.paymentReconciliationPending),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: l.payNow })).toBeDisabled();
    expect(screen.getByRole("button", { name: l.back })).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: l.renewHold }),
    ).not.toBeInTheDocument();
  });

  it("hides simulation outcome controls in production default while keeping the sandbox disclosure banner", () => {
    vi.stubEnv("NEXT_PUBLIC_ENABLE_PAYMENT_SIMULATION", "");
    vi.stubEnv("NODE_ENV", "production");
    const props = setup();
    expect(screen.getByText(l.simulationCheckoutNotice)).toBeVisible();
    expect(
      props.container.querySelector("[data-payment-simulation-controls]"),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: l.expireHoldNow }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: l.payNow }));
    expect(props.onPay).toHaveBeenCalledWith("success", {
      type: "card",
      brand: "visa",
      last4: "4242",
    });
  });
});
