/**
 * Controls whether the booking payment step exposes interactive simulation
 * outcome buttons and forwards `simulateOutcome` to the API.
 * Defaults to false in production (matching masar-back-end) and true in dev/test.
 */
export function isPaymentSimulationEnabled(): boolean {
  const raw =
    process.env.NEXT_PUBLIC_ENABLE_PAYMENT_SIMULATION?.trim().toLowerCase();
  if (raw === "true") {
    return true;
  }
  if (raw === "false") {
    return false;
  }
  return process.env.NODE_ENV !== "production";
}
